import { islandWater } from "./island-water";
import { sampleBank } from "./shoreline";
import { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Sculpt } from "../art/clay";
import { field, fordRows } from "./river";
import { height, riverHalfWidth, riverX } from "./world";

// Bake small wave trains once. All frequencies wrap at the texture
// boundaries, so the two moving layers never reveal a straight tile seam.
function paintCurrent(c: CanvasRenderingContext2D) {
  const tile = c.createImageData(256, 512);
  for (let y = 0; y < 512; y++) {
    const v = (y * Math.PI) / 256;
    for (let x = 0; x < 256; x++) {
      const u = (x * Math.PI) / 128;
      const swell =
        Math.sin(u * 2 + Math.cos(v * 3)) + 0.6 * Math.sin(v * 4 - u * 3);
      const crest = Math.sin(v * 12 + 1.4 * swell + Math.cos(u * 5 + v));
      const eddy = Math.sin(
        v * 23 + u * 3 + 1.8 * crest + 0.7 * Math.sin(7 * u - v),
      );
      const lum =
        5 * swell +
        5 * crest +
        3 * eddy +
        22 * Math.max(0, eddy + crest - 1.42);
      const i = (y * 256 + x) * 4;
      tile.data[i] = 203 + lum;
      tile.data[i + 1] = 222 + lum;
      tile.data[i + 2] = 218 + lum;
      tile.data[i + 3] = 255;
    }
  }
  c.putImageData(tile, 0, 0);
  let seed = 39129;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  c.lineCap = "round";
  for (let i = 0; i < 82; i++) {
    const x = rand() * 256,
      y = rand() * 512,
      w = 3 + rand() * 15;
    c.lineWidth = 0.7 + rand() * 1.25;
    c.strokeStyle = i % 4 ? "#ffffffa0" : "#456f7d45";
    for (const a of [x, x - 256])
      for (const b of [y, y - 512, y + 512]) {
        c.beginPath();
        c.moveTo(a, b);
        c.quadraticCurveTo(a + w * 0.4, b + 2, a + w, b);
        if (i % 3 === 0) {
          c.moveTo(a + w * 0.4, b + 4);
          c.lineTo(a + w * 0.83, b + 3.5);
        }
        c.stroke();
      }
  }
}

/** Opaque river: depth colors, two scrolling texture layers and instanced banks.
 * No reflections pass, transparency sorting or per-frame geometry rebuilds. */
export function createClayRiver(scene: Scene) {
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
  paintCurrent(c);
  flow.update(false);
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
  normal.level = 0.48;
  material.bumpTexture = normal;
  for (const layer of [flow, normal])
    layer.wrapU = layer.wrapV = Texture.WRAP_ADDRESSMODE;
  const water = islandWater(scene);
  flow.uScale = 22;
  flow.vScale = 14;
  normal.uScale = 11;
  normal.vScale = 14;
  water.material = material;
  water.isPickable = false;
  water.receiveShadows = true;
  const ripples = new Sculpt(scene);
  for (let i = 0; i < 910; i++) {
    const { x, z } = sampleBank(
      field,
      i / 910,
      i % 2 ? 1 : -1,
      -1.7 - (1 + Math.sin(17 * i)) * 5,
    );
    if (field.distance(x, z) > -0.7) continue;
    const crest = ripples.ball(
      i % 4 ? "#82b9b1" : "#d6ecdb",
      x,
      -0.099,
      z,
      0.22 + 0.39 * (1 + Math.sin(i * 37)),
      0.028,
      0.052,
      2,
    );
    crest.rotation.y = Math.sin(i * 43) * 0.22;
    if (i % 5 === 0)
      ripples.ball("#bbdace", x + 0.19, -0.098, z + 0.09, 0.24, 0.022, 0.04, 2);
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
    if (kind === 0) {
      s.rock("#9b9177", 0.17, 0.075, 0.12, 0.62, 0.34, 0.45, 3);
      s.rock("#929a57", 0.11, 0.2, 0.15, 0.35, 0.13, 0.31, 1);
    } else {
      for (let j = 0; j < 10; j++) {
        const a = j * 2.4;
        s.ball(
          j % 3 ? "#778b42" : "#b9ba61",
          Math.sin(a) * 0.23,
          0.17,
          Math.cos(a) * 0.23,
          0.08,
          0.52,
          0.11,
          2,
        ).rotation.set(0.82, a, 0);
      }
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
    const pos = sampleBank(
      field,
      rand(),
      rand() < 0.5 ? -1 : 1,
      0.16 + rand() * 0.65,
    );
    const band = rand();
    if (
      field.distance(pos.x, pos.z) < 0 ||
      (field.fordDistance(pos.z) < 4.3 &&
        field.channelDistance(pos.x, pos.z) < 1)
    )
      continue;
    const kind = band < 0.5 ? 0 : band < 0.8 ? 1 : 2;
    const m = templates[kind].createInstance("riverbank detail");
    m.metadata = { detailDistance: 82 + (i % 16) };
    m.position.set(pos.x, height(pos.x, pos.z), pos.z);
    m.rotation.y = rand() * 6.28;
    m.scaling.setAll(0.7 + rand() * 0.6);
    m.isPickable = false;
    m.freezeWorldMatrix();
    details.push(m);
  }
  return {
    material,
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
