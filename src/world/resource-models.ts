import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { HALF_MAP } from "./map-size";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { addDistantModel, mergeClay } from "../art/detail";
import { Sculpt, C } from "../art/clay";
import { resources, height } from "./world";

const speciesNames = ["oak", "alder", "pine"];
function tree(scene: Scene, species: number) {
  const s = new Sculpt(scene),
    bark = [C.wood, "#c5b794", "#72523b"][species],
    top = species === 1 ? 4.8 : species === 2 ? 5 : 3.6;
  s.log(bark, [0, 0, 0], [0.12, top, 0.05], species === 0 ? 0.25 : 0.17);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    s.log(
      bark,
      [0, 0.15, 0],
      [Math.sin(a) * 0.58, 0.025, Math.cos(a) * 0.58],
      0.09,
    );
    s.log(
      bark,
      [0, 1.3 + i * 0.3, 0],
      [
        Math.sin(a) * (species === 2 ? 0.55 : 0.85),
        species === 2 ? 1.8 + i * 0.35 : top - 0.2,
        Math.cos(a) * (species === 2 ? 0.55 : 0.85),
      ],
      0.09,
    );
    if (species === 1)
      s.log(
        "#776d58",
        [-0.16, 0.5 + i * 0.61, 0.1],
        [0.12, 0.53 + i * 0.61, 0.14],
        0.025,
      );
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    s.ball(
      i % 2 ? "#7f9844" : "#97aa50",
      0.48 * Math.sin(a),
      0.14,
      0.48 * Math.cos(a),
      0.17,
      0.39,
      0.17,
      2,
    ).rotation.set(0.94, a, 0);
  }
  if (species === 0)
    for (const [x, z] of [
      [0.38, 0.51],
      [0.57, 0.6],
    ]) {
      s.ball("#f4debd", x, 0.11, z, 0.09, 0.24, 0.09, 2);
      s.ball("#b65d36", x, 0.23, z, 0.22, 0.14, 0.22, 2);
    }
  const result = [s.finish(speciesNames[species] + " trunk")];
  for (let k = 0; k < 3; k++) {
    const leaf = new Sculpt(scene),
      cy = (species === 2 ? 2.45 : 2.7) + k * (species === 0 ? 0.72 : 0.95),
      r = (species === 0 ? 1.65 : species === 1 ? 1.15 : 1.55) - k * 0.29;
    const palette =
      species === 0
        ? ["#718b42", "#91a24b", "#abb563"]
        : species === 1
          ? ["#738b4b", "#9aac62", "#b3bc79"]
          : ["#4f7950", "#658b52", "#829958"];
    const ox = species === 0 ? Math.sin(k * 2.4) * 0.35 : 0.08,
      oz = species === 0 ? Math.cos(k * 2.4) * 0.3 : 0;
    if (species === 2) {
      leaf.add(
        MeshBuilder.CreateCylinder(
          "soft conifer tier",
          {
            diameterTop: 0.12,
            diameterBottom: r * 2,
            height: 1.9,
            tessellation: 12,
          },
          scene,
        ),
        palette[0],
        ox,
        cy + 0.3,
        oz,
      );
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        const l = leaf.ball(
          palette[j % 3],
          Math.sin(a) * r * 0.62,
          cy - 0.12,
          Math.cos(a) * r * 0.62,
          r * 0.7,
          0.35,
          0.55,
          2,
        );
        l.rotation.y = -a;
        l.rotation.z = 0.12;
      }
      for (let j = 0; j < 18; j++) {
        const a = j * 2.4,
          t = (j % 6) / 6,
          rr = r * (0.76 - t * 0.56);
        const l = leaf.ball(
          palette[1 + (j % 2)],
          ox + Math.sin(a) * rr,
          cy - 0.35 + t * 1.5,
          oz + Math.cos(a) * rr,
          0.36,
          0.25,
          0.6,
          2,
        );
        l.rotation.set(0.45, a, 0.12);
      }
    } else {
      leaf.ball(
        palette[0],
        ox,
        cy,
        oz,
        r * 1.9,
        species === 0 ? 1.6 : 2,
        r * 1.8,
        10,
      );
      for (let j = 0; j < 38; j++) {
        const a = j * 2.399,
          rr = r * Math.sqrt((j + 0.5) / 38),
          xx = ox + Math.cos(a) * rr,
          zz = oz + Math.sin(a) * rr,
          yy = cy + 0.65 * Math.sqrt(1 - (rr / r) ** 2);
        const l = leaf.ball(
          palette[1 + (j % 2)],
          xx,
          yy,
          zz,
          species === 0 ? 0.48 : 0.35,
          0.22,
          species === 0 ? 0.72 : 0.55,
          2,
        );
        l.rotation.set(0.25 * Math.sin(a), a, 0.18 * Math.cos(a));
      }
      for (let j = 0; j < 14; j++) {
        const a = (j * Math.PI) / 7;
        const l = leaf.ball(
          palette[j % 3],
          ox + Math.sin(a) * r * 0.86,
          cy - 0.25,
          oz + Math.cos(a) * r * 0.86,
          0.4,
          0.24,
          0.68,
          2,
        );
        l.rotation.set(0.75, a, 0);
      }
    }
    result.push(leaf.finish(speciesNames[species] + " crown " + k));
  }
  // Whole-tree harvest stages keep each living tree to one instance/draw batch.
  // Only the active stage renders; all trees of a species share its geometry.
  const stages = [4, 3, 2].map((count, stage) => {
    const parts = result
      .slice(0, count)
      .map((m) => m.clone("tree stage part", null, true)!);
    const mesh = mergeClay(parts, result.slice(0, count));
    mesh.name = speciesNames[species] + " harvest stage " + stage;
    addDistantModel(mesh);
    mesh.setEnabled(false);
    return mesh;
  });
  result.forEach((m) => m.dispose());
  return stages;
}
// Tilted seams, chipped edges and a beveled top are baked into the same
// static mesh. The paired rings straddling a seam share their edge profile.
function stratum(
  s: Sculpt,
  stone: string,
  ore: string,
  x: number,
  z: number,
  r: number,
  h: number,
  seed: number,
  pointed = false,
) {
  const shape = new Mesh("mineral seam", s.scene);
  const data = new VertexData();
  const pos: number[] = [],
    indices: number[] = [],
    uv: number[] = [],
    normals: number[] = [];
  const sides = pointed ? 5 : 7;
  const levels = pointed
    ? [0, 0.12, 0.62, 0.7, 0.76, 1]
    : [0, 0.09, 0.42, 0.49, 0.86, 1];
  const widths = pointed
    ? [0.84, 1, 1, 1, 0.95, 0.09]
    : [0.87, 1, 0.98, 1.01, 0.91, 0.69];
  const fleck = (i: number) => Math.sin(seed * 17 + i * 31.85 + 1);
  for (const [row, y] of levels.entries())
    for (let j = 0; j < sides; j++) {
      const a = (2 * Math.PI * j) / sides + seed,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const wide = r * widths[row] * (1 + 0.12 * fleck(j));
      const tilt =
        row === 2 || row === 3
          ? 0.16 * dz + 0.07 * Math.sin(a * 3 + seed)
          : 0.07 * dx;
      pos.push(wide * dx + y * r * 0.19, h * (y + tilt), wide * dz * 0.83);
      uv.push(0.5 + 0.4 * dx, y);
      if (row) {
        const k = row * sides + j,
          next = row * sides + ((j + 1) % sides);
        indices.push(k - sides, next - sides, k, k, next - sides, next);
      }
    }
  const cap = 5 * sides;
  for (let i = 1; i < sides - 1; i++) indices.push(cap, cap + i, cap + i + 1);
  VertexData.ComputeNormals(pos, indices, normals);
  data.positions = pos;
  data.normals = normals;
  data.uvs = uv;
  data.indices = indices;
  data.applyToMesh(shape);
  s.add(shape, stone, x, -0.05, z);
  const color = Color3.FromHexString(stone),
    vein = Color3.FromHexString(ore);
  // Give each face its own normals and tint. The silhouette stays low-poly.
  shape.convertToFlatShadedMesh();
  const colors: number[] = [];
  for (const [i, index] of indices.entries()) {
    const band = Math.floor(i / (6 * sides));
    const material = band === 2 ? vein : color;
    const value =
      (band === 0 ? 0.65 : band === 4 ? 1.09 : 0.93) +
      0.085 * fleck(Math.floor(i / 6)) +
      (0.04 * index) / cap;
    colors.push(material.r * value, material.g * value, material.b * value, 1);
  }
  shape.setVerticesData(VertexBuffer.ColorKind, colors);
  shape.rotation.y = seed * 1.17;
  return shape;
}

const minerals = {
  rock: {
    stone: ["#8b8b80", "#b8b3a5", "#a39d92"],
    vein: ["#e3dac1", "#767367"],
  },
  bronze: {
    stone: ["#925933", "#955c3f", "#804835"],
    vein: ["#51ab92", "#f7a353"],
  },
  iron: {
    stone: ["#59626a", "#737c85", "#454e59"],
    vein: ["#d08b53", "#c7dce0"],
  },
  sulfur: {
    stone: ["#b19b54", "#867348", "#927948"],
    vein: ["#ffdb32", "#fff387"],
  },
  coal: {
    stone: ["#252537", "#3b3a48", "#282735"],
    vein: ["#62627a", "#151722"],
  },
};
function deposit(scene: Scene, kind: keyof typeof minerals) {
  const s = new Sculpt(scene);
  const { stone, vein } = minerals[kind];
  // Tall iron spines, stepped coal shale, and broad limestone ledges.
  const heights =
    kind === "iron"
      ? [1.93, 1.22, 0.86, 0.48]
      : kind === "coal"
        ? [1.14, 0.94, 0.62, 0.39]
        : [1.45, 0.93, 0.72, 0.46];
  for (const [i, [x, z, width]] of [
    [-0.18, -0.27, 0.79],
    [0.61, 0.19, 0.57],
    [-0.58, 0.44, 0.55],
    [0.06, 0.68, 0.47],
  ].entries()) {
    const h = heights[i];
    stratum(s, stone[i % 3], vein[i % 2], x, z, width, h, i + 1);
    if (kind === "rock") {
      s.rock(
        "#899359",
        x - 0.12,
        h - 0.035,
        z,
        width * 0.69,
        0.085,
        width * 0.6,
        i,
      );
      s.rock(
        "#b2b66e",
        x - 0.22,
        h,
        z + 0.06,
        width * 0.32,
        0.062,
        width * 0.27,
        i + 2,
      );
    } else {
      const crystal = kind === "sulfur";
      const count = crystal ? 5 : 3;
      for (let j = 0; j < count; j++) {
        const a = j * 2.4 + i,
          ore = vein[(i + j) % 2];
        const height = crystal
          ? 0.88 - j * 0.1
          : kind === "coal"
            ? 0.25
            : 0.42 - 0.07 * j;
        const shard = stratum(
          s,
          crystal ? ore : kind === "coal" ? stone[(i + j) % 3] : ore,
          crystal ? "#fff099" : vein[j % 2],
          x + Math.sin(a) * width * 0.41,
          z + Math.cos(a) * width * 0.36,
          width * (crystal ? 0.2 : 0.3),
          height,
          i * 7 + j,
          crystal,
        );
        shard.position.y = h - 0.15;
        shard.rotation.z = 0.36 * Math.cos(a);
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      r = 0.93 + (i % 4) * 0.103;
    const color = i % 5 ? stone[i % 3] : vein[i % 2];
    s.rock(
      color,
      Math.sin(a) * r,
      0.038,
      Math.cos(a) * r,
      0.14 + (i % 4) * 0.067,
      0.11 + (i % 3) * 0.04,
      0.25,
      i,
    );
  }
  const mesh = s.finish(kind + " layered outcrop");
  mesh.setEnabled(false);
  return mesh;
}

export function createResourceModels(scene: Scene, shadows: ShadowGenerator) {
  const trees = [0, 1, 2].map((species) => tree(scene, species));
  const deposits = Object.fromEntries(
    (Object.keys(minerals) as (keyof typeof minerals)[]).map((kind) => [
      kind,
      deposit(scene, kind),
    ]),
  );
  const counts = [0, 0, 0];
  resources.forEach((r, id) => {
    // Groves have a local character with a few mixed trees, not a random color per leaf.
    const species =
      (Math.floor((r.x + HALF_MAP) / 20) +
        Math.floor((r.z + HALF_MAP) / 22) +
        (id % 7 === 0 ? 1 : 0)) %
      3;
    if (r.kind === "tree") counts[species]++;
    const templates = r.kind === "tree" ? trees[species] : [deposits[r.kind]];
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
      m.scaling.setAll(
        r.kind === "tree"
          ? 0.8 + (Math.sin(id * 17) + 1) * 0.16
          : r.radius * 0.85,
      );
      if (r.kind !== "tree") {
        const v = id % 3,
          base = r.radius * 0.85;
        m.scaling.set(
          base * [0.85, 1.05, 1][v],
          base * [1.12, 0.8, 1][v],
          base * [1, 0.85, 1.05][v],
        );
      }
      m.freezeWorldMatrix();
      m.metadata = {
        resourceId: id,
        treeStage: r.kind === "tree" ? k : undefined,
        species: r.kind === "tree" ? speciesNames[species] : undefined,
      };
      m.isPickable = true;
      if (r.kind === "tree") m.setEnabled(k === 0);
      shadows.addShadowCaster(m);
    });
  });
  return {
    treeSpecies: speciesNames,
    treeCounts: counts,
    depositVariants: Object.keys(deposits).length * 3,
    depositBatches: Object.keys(deposits).length,
  };
}
