import { HALF_MAP } from "./map-size";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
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
    const mesh = Mesh.MergeMeshes(parts, true, true)!;
    mesh.name = speciesNames[species] + " harvest stage " + stage;
    mesh.setEnabled(false);
    return mesh;
  });
  result.forEach((m) => m.dispose());
  return stages;
}
function deposit(scene: Scene, kind: string) {
  const s = new Sculpt(scene),
    stone = kind === "rock",
    copper = kind === "bronze",
    sulfur = kind === "sulfur";
  const palette =
    kind === "coal"
      ? ["#1f252b", "#383945", "#50535b"]
      : sulfur
        ? ["#918047", "#746441", "#b5a15e"]
        : stone
          ? ["#96968a", "#b8b4a0", "#a6a394"]
          : copper
            ? ["#8e7257", "#ac8c68", "#795e47"]
            : ["#626b68", "#808780", "#535e5c"];
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4,
      x = Math.sin(a) * 0.55,
      z = Math.cos(a) * 0.43,
      h = 0.9 + (i % 3) * 0.32,
      w = i === 0 ? 1.55 : 1.05;
    s.rock(palette[i % 3], x, h * 0.5, z, w, h, 0.92, i);
    // Thin strata and fractures give a rock face, rather than colored pellets.
    for (let band = 0; band < 2; band++)
      s.rock(
        stone ? "#777d70" : palette[(i + 1) % 3],
        x,
        h * (0.28 + band * 0.26),
        z + 0.07,
        w * 0.93,
        0.055,
        0.9,
        i,
      );
    if (!stone) {
      if (sulfur)
        for (let j = -1; j <= 1; j++) {
          s.rock(
            j ? "#eed33d" : "#fff17a",
            x + j * 0.21,
            h - 0.03,
            z + 0.04 * j,
            0.35,
            0.47 + (j + 1) * 0.15,
            0.42,
            i + j + 2,
          );
        }
      const mineral =
        kind === "coal"
          ? "#222028"
          : sulfur
            ? "#ffe144"
            : copper
              ? i % 2
                ? "#bc9655"
                : "#67988a"
              : i % 2
                ? "#a78059"
                : "#b0b4a4";
      s.log(
        mineral,
        [x - w * 0.25, h * 0.2, z + 0.43],
        [x + w * 0.05, h * 0.6, z + 0.43],
        0.065,
      );
      s.log(
        mineral,
        [x + w * 0.05, h * 0.6, z + 0.43],
        [x + w * 0.3, h * 0.75, z + 0.34],
        0.05,
      );
      s.rock(mineral, x + 0.06, h - 0.04, z, 0.6, 0.1, 0.4, i);
    } else s.rock("#85925c", x - 0.2, 0.09, z + 0.28, 0.5, 0.1, 0.32, i);
  }
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = 0.7 + (i % 4) * 0.13;
    s.rock(
      palette[i % 3],
      Math.sin(a) * r,
      0.045,
      Math.cos(a) * r,
      0.1 + (i % 3) * 0.065,
      0.13,
      0.15,
      i,
    );
  }
  const m = s.finish(kind + " layered outcrop");
  m.setEnabled(false);
  return m;
}

export function createResourceModels(scene: Scene, shadows: ShadowGenerator) {
  const trees = [0, 1, 2].map((species) => tree(scene, species));
  const deposits = Object.fromEntries(
    ["rock", "bronze", "iron", "sulfur", "coal"].map((kind) => [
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
    depositVariants: 9,
    depositBatches: 3,
  };
}
