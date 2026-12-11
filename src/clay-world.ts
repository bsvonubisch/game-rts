import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { C, Sculpt, clayMaterial } from "./clay";
import { createClayBridge } from "./clay-bridge";
import { height, riverX, resources, isBlocked } from "./world";
import {
  buildingSites,
  localDistance,
  settledGround,
  type BuildingSite,
} from "./building-ground";
import { Roads } from "./roads";
import { roadStyle } from "./road-style";

export function createClayWorld(scene: Scene, shadows: ShadowGenerator) {
  const ground = MeshBuilder.CreateGround(
    "terrain",
    { width: 112, height: 112, subdivisions: 160, updatable: true },
    scene,
  );
  const p = ground.getVerticesData(VertexBuffer.PositionKind)!,
    colors: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      z = p[i + 2];
    p[i + 1] = height(x, z);
    const bank = Math.abs(x - riverX(z));
    // Only the riverbank starts with exposed soil. Roads are painted from live routes below.
    const dirt = bank < 4.2 ? Math.max(0, 1 - Math.abs(bank - 3.3) / 1.1) : 0;
    const n =
      Math.sin(x * 1.17 + z * 0.71) * Math.cos(z * 1.83 - x * 0.32) * 0.025;
    const a = Color3.FromHexString(C.grass),
      b = Color3.FromHexString("#b59b6c");
    colors.push(
      a.r + (b.r - a.r) * dirt + n,
      a.g + (b.g - a.g) * dirt + n,
      a.b + (b.b - a.b) * dirt + n,
      1,
    );
  }
  ground.updateVerticesData(VertexBuffer.PositionKind, p);
  VertexData.ComputeNormals(p, ground.getIndices()!, normals);
  ground.updateVerticesData(VertexBuffer.NormalKind, normals);
  ground.setVerticesData(VertexBuffer.ColorKind, colors, true);
  const earth = clayMaterial(scene).clone("soft mottled meadow")!;
  const grain = new DynamicTexture(
      "meadow stipple",
      { width: 256, height: 256 },
      scene,
      true,
    ),
    ctx = grain.getContext() as CanvasRenderingContext2D,
    data = ctx.createImageData(256, 256);
  let seed = 942;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const v = 218 + (seed >>> 27);
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  grain.update(false);
  grain.uScale = grain.vScale = 28;
  earth.diffuseTexture = grain;
  ground.material = earth;
  ground.receiveShadows = true;
  const outside = MeshBuilder.CreateGround(
    "distant meadow",
    { width: 700, height: 700 },
    scene,
  );
  outside.position.y = -1;
  const distantEarth = earth.clone("distant meadow clay");
  distantEarth.diffuseColor = Color3.FromHexString(C.grass);
  outside.material = distantEarth;
  outside.isPickable = false;
  // Opaque water avoids transparent sorting/overdraw; two ribbons leave the existing ford dry.
  const waterMat = new StandardMaterial("blue clay water", scene);
  waterMat.diffuseColor = Color3.FromHexString("#477e95");
  waterMat.specularColor = new Color3(0.08, 0.1, 0.1);
  const flow = new DynamicTexture(
      "sculpted river ripples",
      { width: 128, height: 256 },
      scene,
      true,
    ),
    fc = flow.getContext() as CanvasRenderingContext2D;
  fc.fillStyle = "#cee5e1";
  fc.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 80; i++) {
    const x = (i * 47) % 128,
      y = (i * 71) % 256;
    fc.strokeStyle = i % 3 ? "#a6ccc9" : "#f1eee0";
    fc.lineWidth = 1.5;
    fc.beginPath();
    fc.ellipse(x, y, 4 + (i % 7), 1.3, 0, 0, Math.PI);
    fc.stroke();
  }
  flow.update(false);
  flow.uScale = 2;
  flow.vScale = 18;
  waterMat.diffuseTexture = flow;
  for (const [lo, hi] of [[-56, 56]]) {
    const paths: Vector3[][] = [[], [], [], []];
    for (let z = lo; z <= hi; z++) {
      for (let j = 0; j < 4; j++)
        paths[j].push(new Vector3(riverX(z) - 3.4 + (j * 6.8) / 3, -0.12, z));
    }
    const water = MeshBuilder.CreateRibbon(
      "flowing clay river",
      { pathArray: paths, sideOrientation: Mesh.DOUBLESIDE },
      scene,
    );
    water.material = waterMat;
    water.isPickable = false;
    water.receiveShadows = true;
  }
  const bankS = new Sculpt(scene);
  const ripples = new Sculpt(scene);
  for (let i = 0; i < 140; i++) {
    const z = -55 + i * 0.79,
      x = riverX(z) + Math.sin(i * 17) * 2.5;
    for (let j = 0; j < 3; j++)
      ripples.log(
        i % 3 ? "#8ebcc2" : "#c3d6c6",
        [x + j * 0.13, -0.085, z + Math.sin(j) * 0.06],
        [x + (j + 1) * 0.13, -0.085, z + Math.sin(j + 1) * 0.06],
        0.018,
      );
  }
  const rippleMesh = ripples.finish("gentle river highlights");
  rippleMesh.receiveShadows = false;
  for (let z = -55; z < 56; z += 1.3) {
    if (z > 8 && z < 18) continue;
    for (const side of [-1, 1]) {
      const x = riverX(z) + side * 3.65,
        y = height(x, z);
      bankS.rock("#a98b63", x, y - 0.16, z, 0.85, 0.66, 1.5, z);
      if (Math.floor(z) % 5 === 0)
        bankS.rock(C.stone, x + side * 0.4, y + 0.1, z, 0.8, 0.55, 0.65, z);
    }
  }
  bankS.finish("rounded exposed clay riverbanks");
  let crossing = createClayBridge(scene);
  crossing.position.set(riverX(13), 0, 13);
  crossing.scaling.z = 1.25;
  shadows.addShadowCaster(crossing);
  // Reuse a trunk and three independent crown clusters across every tree. Harvesting removes crowns.
  const trunk = new Sculpt(scene);
  trunk.log(C.wood, [0, 0, 0], [0.12, 2.7, 0.05], 0.29);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2;
    trunk.log(
      C.wood,
      [0, 0.15, 0],
      [Math.sin(a) * 0.65, 0.03, Math.cos(a) * 0.65],
      0.13,
    );
    trunk.log(
      C.woodLight,
      [0, 1.5, 0],
      [Math.sin(a) * 1, 3.2, Math.cos(a) * 1],
      0.17,
    );
  }
  for (let j = 0; j < 5; j++)
    trunk.log(
      C.leather,
      [Math.sin(j) * 0.27, 0.2, Math.cos(j) * 0.27],
      [Math.sin(j) * 0.26, 1.9, Math.cos(j) * 0.26],
      0.025,
    );
  const treeTemplates = [trunk.finish("clay tree trunk")];
  for (let k = 0; k < 3; k++) {
    const s = new Sculpt(scene),
      cy = 3.1 + k * 0.65,
      r = 1.55 - k * 0.29;
    s.ball(C.leafDark, 0, cy, 0, r * 2, 1.65, r * 2, 10);
    for (let j = 0; j < 30; j++) {
      const a = j * 2.399,
        rr = r * Math.sqrt((j + 0.5) / 30),
        xx = Math.cos(a) * rr,
        zz = Math.sin(a) * rr,
        yy = cy + 0.72 * Math.sqrt(1 - (rr / r) ** 2);
      const leaf = s.ball(
        j % 3 ? C.leaf : C.leafLight,
        xx,
        yy,
        zz,
        0.52,
        0.24,
        0.89,
        6,
      );
      leaf.rotation.set(0.22 * Math.sin(a), a, 0.2 * Math.cos(a));
    }
    for (let j = 0; j < 18; j++) {
      const a = (j * Math.PI) / 9;
      const leaf = s.ball(
        j % 3 ? C.leaf : C.leafLight,
        Math.sin(a) * r,
        cy + 0.1,
        Math.cos(a) * r,
        0.42,
        0.24,
        0.85,
        6,
      );
      leaf.rotation.set(0.65, a, 0);
    }
    treeTemplates.push(s.finish("clay leaf cluster"));
  }
  treeTemplates.forEach((t) => t.setEnabled(false));
  const rockS = new Sculpt(scene);
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4;
    rockS.rock(
      j % 2 ? C.stone : "#b2aaa5",
      Math.sin(a) * 0.7,
      0.52 + (j % 2) * 0.28,
      Math.cos(a) * 0.5,
      1.15,
      1.4 + (j % 2) * 0.5,
      1.25,
      j,
    );
  }
  const stoneTemplate = rockS.finish("clay quarry template");
  stoneTemplate.setEnabled(false);
  const ore = new Sculpt(scene);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    ore.rock(
      i % 2 ? "#795443" : "#98735a",
      Math.sin(a) * 0.75,
      0.65,
      Math.cos(a) * 0.6,
      1.2,
      1.6,
      1.15,
      i,
    );
    ore.rock(
      i % 2 ? "#c78c42" : "#689886",
      Math.sin(a) * 0.7,
      1.42,
      Math.cos(a) * 0.5,
      0.65,
      0.25,
      0.5,
      i,
    );
  }
  const bronzeTemplate = ore.finish("copper bronze mineral seam");
  bronzeTemplate.setEnabled(false);
  const iron = new Sculpt(scene);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    iron.rock(
      i % 2 ? "#596260" : "#737b76",
      Math.sin(a) * 0.75,
      0.65,
      Math.cos(a) * 0.6,
      1.2,
      1.6,
      1.15,
      i,
    );
    iron.rock(
      i % 2 ? "#b3b8ad" : "#a06642",
      Math.sin(a) * 0.7,
      1.42,
      Math.cos(a) * 0.5,
      0.65,
      0.25,
      0.5,
      i,
    );
  }
  const ironTemplate = iron.finish("dark iron mineral seam");
  ironTemplate.setEnabled(false);
  resources.forEach((r, id) => {
    const templates =
      r.kind === "tree"
        ? treeTemplates
        : [
            r.kind === "bronze"
              ? bronzeTemplate
              : r.kind === "iron"
                ? ironTemplate
                : stoneTemplate,
          ];
    templates.forEach((t, k) => {
      const m = t.createInstance(
        r.kind === "tree"
          ? k
            ? "clay crown"
            : "clay trunk"
          : "clay stone deposit",
      );
      m.position.set(r.x, height(r.x, r.z), r.z);
      m.rotation.y = id * 1.71;
      const scale =
        r.kind === "tree"
          ? 0.85 + (Math.sin(id * 17) + 1) * 0.14
          : r.radius * 0.85;
      m.scaling.setAll(scale);
      m.metadata = {
        resourceId: id,
        crown: k > 0 && r.kind === "tree",
        crownIndex: k - 1,
      };
      m.isPickable = true;
      shadows.addShadowCaster(m);
    });
  });
  // Shared instanced leaf tufts: one draw batch instead of hundreds of separate materials.
  const tuft = new Sculpt(scene);
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4,
      m = tuft.ball(
        j % 2 ? C.leafDark : C.leaf,
        Math.sin(a) * 0.18,
        0.27,
        Math.cos(a) * 0.18,
        0.14,
        0.67,
        0.23,
        5,
      );
    m.rotation.z = Math.sin(a) * 0.5;
    m.rotation.x = Math.cos(a) * 0.5;
  }
  const tuftTemplate = tuft.finish("clay grass template");
  tuftTemplate.setEnabled(false);
  const grass: ReturnType<Mesh["createInstance"]>[] = [];
  for (let i = 0; i < 680; i++) {
    const x = Math.sin(i * 127.1) * 54,
      z = Math.sin(i * 311.7) * 54;
    if (isBlocked(x, z)) continue;
    const m = tuftTemplate.createInstance("sculpted grass");
    m.position.set(x, height(x, z), z);
    m.rotation.y = i;
    m.scaling.setAll(0.65 + (i % 5) * 0.11);
    m.isPickable = false;
    m.freezeWorldMatrix();
    grass.push(m);
  }
  let sites: BuildingSite[] = [],
    siteKey = "";
  const roads = new Roads(),
    baseColors = colors.slice();
  let style = roadStyle(0),
    dirtColor = Color3.FromHexString(style.color),
    repaintRoads = true;
  let roadTime = 0,
    paintedVertices = 0;
  return {
    ground,
    roads,
    setAge: (age: number) => {
      const next = roadStyle(age);
      if (next === style) return;
      const position = crossing.position.clone();
      const scale = crossing.scaling.clone();
      shadows.removeShadowCaster(crossing);
      crossing.dispose();
      crossing = createClayBridge(scene, age);
      crossing.position.copyFrom(position);
      crossing.scaling.copyFrom(scale);
      crossing.freezeWorldMatrix();
      shadows.addShadowCaster(crossing);
      style = next;
      dirtColor = Color3.FromHexString(style.color);
      repaintRoads = true;
    },
    inspectRoads: () => ({
      ...roads.stats(),
      style: style.name,
      spread: style.spread,
      paintedVertices,
    }),
    updateTraffic: (units: Float32Array) => roads.track(units),
    groundAt: (x: number, z: number) => settledGround(x, z, sites),
    updateBuildings: (
      data: Float32Array,
      rotations: Float32Array,
      navigation: Uint8Array,
    ) => {
      roads.update(data, rotations, navigation);
      const key =
        Array.from(data, (v, i) => (i % 4 === 3 ? Number(v >= 0) : v)).join(
          ",",
        ) +
        "|" +
        Array.from(rotations).join(",");
      if (key === siteKey) return;
      siteKey = key;
      sites = buildingSites(data, rotations);
      for (let i = 0; i < p.length; i += 3)
        p[i + 1] = settledGround(p[i], p[i + 2], sites);
      ground.updateVerticesData(VertexBuffer.PositionKind, p, true);
      VertexData.ComputeNormals(p, ground.getIndices()!, normals);
      ground.updateVerticesData(VertexBuffer.NormalKind, normals);
      for (const tuft of grass) {
        const { x, z } = tuft.position;
        tuft.setEnabled(
          !sites.some((site) => localDistance(x, z, site) < site.half + 0.8),
        );
        tuft.unfreezeWorldMatrix();
        tuft.position.y = settledGround(x, z, sites);
        tuft.freezeWorldMatrix();
      }
    },
    inspectFoundations: () => ({
      sites: sites.length,
      visibleGrassInside: grass.filter(
        (g) =>
          g.isEnabled() &&
          sites.some(
            (s) => localDistance(g.position.x, g.position.z, s) < s.half + 0.6,
          ),
      ).length,
      maxGroundError: Math.max(
        0,
        ...sites.map((s) => {
          let error = 0;
          for (let i = 0; i < p.length; i += 3)
            if (localDistance(p[i], p[i + 2], s) <= s.half)
              error = Math.max(error, Math.abs(p[i + 1] - s.level));
          return error;
        }),
      ),
    }),
    animate: (time: number) => {
      if (repaintRoads || (time - roadTime > 0.7 && roads.consumeDirty())) {
        repaintRoads = false;
        roadTime = time;
        paintedVertices = 0;
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i],
            z = p[i + 2],
            spread = style.spread;
          let strength = roads.strength(x, z);
          if (spread)
            strength = Math.max(
              strength,
              roads.strength(x + spread, z),
              roads.strength(x - spread, z),
              roads.strength(x, z + spread),
              roads.strength(x, z - spread),
            );
          const at = (i / 3) * 4,
            w = strength * style.opacity;
          if (w > 0.05) paintedVertices++;
          const grain =
            Math.sin(x * 5.7 + z * 2.9) * Math.cos(z * 4.3 - x) * style.grain;
          const joint =
            style.pavers &&
            (x / style.pavers - Math.floor(x / style.pavers) < 0.055 ||
              z / style.pavers - Math.floor(z / style.pavers) < 0.055)
              ? -0.035
              : 0;
          const shade = grain + joint;
          colors[at] =
            baseColors[at] + (dirtColor.r + shade - baseColors[at]) * w;
          colors[at + 1] =
            baseColors[at + 1] + (dirtColor.g + shade - baseColors[at + 1]) * w;
          colors[at + 2] =
            baseColors[at + 2] + (dirtColor.b + shade - baseColors[at + 2]) * w;
        }
        ground.updateVerticesData(VertexBuffer.ColorKind, colors);
      }
      flow.vOffset = -time * 0.018;
      rippleMesh.position.z = Math.sin(time * 0.6) * 0.18;
    },
  };
}
