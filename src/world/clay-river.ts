import { HALF_MAP, EDGE, MAP_SIZE } from "./map-size";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Sculpt } from "../art/clay";
import { field, fordDistance, fordRows } from "./river";
import { height, riverHalfWidth, riverX } from "./world";

/** Opaque river: depth colors, two scrolling texture layers and instanced banks.
 * No reflections pass, transparency sorting or per-frame geometry rebuilds. */
export function createClayRiver(scene: Scene) {
  if (!field.hasWater)
    return {
      animate(_time: number) {},
      updateBuildings(
        _data: Float32Array,
        _rotations: Float32Array,
        _bridgeSpan: (id: number) => number,
      ) {},
      inspect: () => ({ waterLayers: 0, bankDetails: 0, bankMeshes: 0 }),
    };
  const material = new StandardMaterial("glazed clay river", scene);
  material.diffuseColor = Color3.White();
  material.specularColor = new Color3(0.24, 0.29, 0.26);
  material.specularPower = 80;
  const flow = new DynamicTexture(
    "fine flowing water",
    { width: 256, height: 512 },
    scene,
    true,
  );
  const c = flow.getContext() as CanvasRenderingContext2D;
  c.fillStyle = "#cfdfd8";
  c.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 100; i++) {
    const x = (i * 83) % 256,
      y = (i * 137) % 512;
    c.strokeStyle = i % 4 ? "#649c9b40" : "#ffffff80";
    c.lineWidth = 1.8 + (i % 3) * 0.65;
    c.beginPath();
    c.moveTo(x - 9, y);
    c.bezierCurveTo(x - 3, y - 2, x + 7, y + 3, x + 13 + (i % 7), y + 1);
    c.stroke();
  }
  flow.update(false);
  flow.uScale = MAP_SIZE / 9.3;
  flow.vScale = 3.6;
  material.diffuseTexture = flow;
  const normal = new DynamicTexture("water ripple normals", 256, scene, true),
    nc = normal.getContext() as CanvasRenderingContext2D,
    pixels = nc.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const at = (y * 256 + x) * 4,
        a = (x / 256) * Math.PI * 2,
        b = (y / 256) * Math.PI * 2;
      pixels.data[at] =
        128 + 15 * Math.cos(a * 4 + b * 3) + 8 * Math.cos(a * 9 - b * 5);
      pixels.data[at + 1] = 128 + 19 * Math.sin(b * 8 + a * 2);
      pixels.data[at + 2] = 253;
      pixels.data[at + 3] = 255;
    }
  nc.putImageData(pixels, 0, 0);
  normal.update(false);
  normal.uScale = 32;
  normal.vScale = 7;
  normal.level = 0.32;
  material.bumpTexture = normal;
  for (const layer of [flow, normal])
    layer.wrapU = layer.wrapV = Texture.WRAP_ADDRESSMODE;
  const paths = Array.from({ length: 13 }, () => [] as Vector3[]);
  for (let z = field.min; z <= field.max; z += 0.5)
    for (let j = 0; j < paths.length; j++) {
      const t = j / (paths.length - 1),
        edge = Math.max(
          0.03,
          riverHalfWidth(z) - 0.15 + 0.07 * Math.sin(z * 1.7),
        );
      const p = field.point(
        field.coast && t === 1 ? HALF_MAP : riverX(z) + (t * 2 - 1) * edge,
        z,
      );
      paths[j].push(new Vector3(p.x, -0.12, p.z));
    }
  const water = MeshBuilder.CreateRibbon(
    "flowing clay river",
    { pathArray: paths },
    scene,
  );
  const positions = water.getVerticesData(VertexBuffer.PositionKind)!,
    colors: number[] = [];
  // Project broad water in world space so the swell doesn't stretch
  // with the beach or pinch into long dark lines at the lake tips.
  if (field.kind !== "river") {
    const uv = new Float32Array((positions.length / 3) * 2);
    for (let i = 0; i < positions.length; i += 3) {
      uv[(i / 3) * 2] = (positions[i] + HALF_MAP) / MAP_SIZE;
      uv[(i / 3) * 2 + 1] = (positions[i + 2] + HALF_MAP) / MAP_SIZE;
    }
    water.setVerticesData(VertexBuffer.UVKind, uv);
    flow.uScale = 19;
    flow.vScale = 12;
    normal.uScale = 8;
    normal.vScale = 11;
  }
  const deep = Color3.FromHexString(field.coast ? "#387789" : "#416f79"),
    shallow = Color3.FromHexString("#91afa0");
  for (let i = 0; i < positions.length; i += 3) {
    const z = field.coast ? positions[i] : positions[i + 2];
    const d = field.coast
      ? Math.max(0, 1 + field.distance(positions[i], positions[i + 2]) / 18)
      : Math.min(
          1,
          Math.abs(positions[i] - riverX(z)) /
            Math.max(0.03, riverHalfWidth(z)),
        );
    const shoal = Math.min(
      1,
      Math.max(
        0,
        (5.5 - fordDistance(z) + Math.sin(positions[i] * 1.3) * 0.45) / 2,
      ),
    );
    const color = Color3.Lerp(
      Color3.Lerp(deep, shallow, Math.pow(d, 2.4) * 0.85),
      new Color3(0.65, 0.78, 0.66),
      shoal * 0.92,
    );
    const variation = 0.95 + 0.05 * Math.sin(z * 0.39 + positions[i] * 0.8);
    colors.push(
      color.r * variation,
      color.g * variation,
      color.b * variation,
      1,
    );
  }
  water.setVerticesData(VertexBuffer.ColorKind, colors);
  water.material = material;
  water.isPickable = false;
  water.receiveShadows = true;
  const ripples = new Sculpt(scene);
  const spacing = field.kind === "river" ? 0.65 : 0.27;
  for (let i = 0; i < (MAP_SIZE - 2) / spacing; i++) {
    const along = -EDGE + i * spacing;
    if (along < field.min || along > field.max || riverHalfWidth(along) < 2.5)
      continue;
    const { x, z } = field.point(
      riverX(along) + Math.sin(i * 17) * (riverHalfWidth(along) - 1.9),
      along,
    );
    for (let j = 0; j < 3; j++)
      ripples.log(
        i % 3 ? "#78a19e" : "#a0bcb0",
        [x + j * 0.22, -0.094, z + Math.sin(j) * 0.05],
        [x + (j + 1) * 0.22, -0.094, z + Math.sin(j + 1) * 0.05],
        0.022,
      );
  }
  // A pair of broken gravel lines frames each shallow crossing.
  for (const row of fordRows)
    for (const side of [-1, 1]) {
      const mid = riverX(row),
        width = riverHalfWidth(row);
      for (let i = 0; i < width * 2; i += 0.68) {
        const x = mid - width + i,
          z = row + side * (3.45 + 0.38 * Math.cos(2.2 * i));
        ripples.log(
          Math.sin(i * 18) > 0 ? "#c3b28c" : "#958e76",
          [x, -0.16, z],
          [x + 0.23, -0.15, z + 0.09],
          0.13 + 0.06 * Math.sin(i * 3),
        );
      }
    }
  const highlights = ripples.finish("soft river current highlights");
  highlights.receiveShadows = false;
  // Gravel and reeds occur in patches, leaving broad stretches of exposed silt.
  const templates = [0, 1, 2].map((kind) => {
    const s = new Sculpt(scene);
    if (kind === 0)
      for (let i = 0; i < 6; i++)
        s.rock(
          i % 2 ? "#ada58c" : "#847e6d",
          Math.sin(i * 2.4) * 0.35,
          0.04,
          Math.cos(i * 2.4) * 0.3,
          0.16 + i * 0.028,
          0.12,
          0.19,
          i,
        );
    else
      for (let i = 0; i < 7; i++) {
        const x = Math.sin(i * 2.4) * 0.24,
          z = Math.cos(i * 2.4) * 0.24,
          h = 0.4 + (i % 3) * 0.19;
        s.log(
          i % 2 ? "#758347" : "#9b9d5a",
          [x, 0, z],
          [x + 0.12, h, z + 0.06],
          0.025,
        );
        if (kind === 2 && i % 2 === 0)
          s.log(
            "#796140",
            [x + 0.12, h - 0.12, z + 0.06],
            [x + 0.12, h + 0.08, z + 0.06],
            0.055,
          );
      }
    const m = s.finish(["bank gravel", "river sedges", "clay cattails"][kind]);
    m.setEnabled(false);
    return m;
  });
  let seed = 3819;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  const details: ReturnType<(typeof templates)[number]["createInstance"]>[] =
    [];
  for (let i = 0; i < 470; i++) {
    const z = field.min + 1 + rand() * (field.max - field.min - 2),
      side = field.coast || rand() < 0.5 ? -1 : 1,
      band = rand();
    if (Math.sin(z * 0.38 + side * 2) < -0.35 && band > 0.3) continue;
    if (fordDistance(z) < 4.3) continue;
    const x = riverX(z) + side * (riverHalfWidth(z) + 0.05 + rand() * 0.65),
      kind = band < 0.5 ? 0 : band < 0.8 ? 1 : 2;
    const m = templates[kind].createInstance("riverbank detail");
    const pos = field.point(x, z);
    m.position.set(pos.x, height(pos.x, pos.z), pos.z);
    m.rotation.y = rand() * 6.28;
    m.scaling.setAll(0.7 + rand() * 0.6);
    m.isPickable = false;
    m.freezeWorldMatrix();
    details.push(m);
  }
  return {
    animate(time: number) {
      flow.uOffset = -time * 0.008;
      normal.uOffset = -time * 0.014;
      normal.vOffset = Math.sin(time * 0.09) * 0.04;
      highlights.position.z = Math.sin(time * 0.5) * 0.12;
    },
    updateBuildings(
      data: Float32Array,
      rotations: Float32Array,
      bridgeSpan: (id: number) => number,
    ) {
      for (const m of details) {
        let covered = false;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 0) continue;
          const a = rotations[i / 4] || 0,
            dx = m.position.x - data[i + 1],
            dz = m.position.z - data[i + 2],
            lx = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)),
            lz = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)),
            bridge = data[i] === 3;
          if (
            lx < (bridge ? bridgeSpan(i / 4) / 2 + 0.6 : 5) &&
            lz < (bridge ? 3 : 5)
          ) {
            covered = true;
            break;
          }
        }
        m.setEnabled(!covered);
      }
    },
    inspect: () => ({
      waterLayers: 2,
      bankDetails: details.length,
      bankMeshes: templates.length,
    }),
  };
}
