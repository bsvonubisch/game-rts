import { mineHead, treeNursery } from "./modern-industry";
import { roofs } from "./roof-colors";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { C, Sculpt } from "./clay";
import { pitchedRoof } from "./medieval-buildings";
import { tiledRoof } from "./iron-buildings";

export type VisibleAircraft = {
  root: TransformNode;
  hp: number;
  intercept?: boolean;
};
export interface WorkplaceModel {
  track?(
    time: number,
    root: TransformNode,
    aircraft: readonly VisibleAircraft[],
  ): boolean;
  watchState?(): {
    tracking: boolean;
    yaw: number;
    pitch: number;
    burst: boolean;
  };
  model: Mesh;
  parts: Mesh[];
  animate?(time: number): void;
  open?(fraction: number): void;
  update(data: Float32Array, offset: number): void;
}

// Only the three growing crowns or the hoist move. Bake all other details together.
const stations = [-2.25, 0, 2.25];
export function createLodge(scene: Scene, age: number): WorkplaceModel {
  const s = new Sculpt(scene);
  if (age >= 6) treeNursery(s);
  else lodgeCabin(s, age);
  return nurseryBeds(scene, s, age);
}
function lodgeCabin(s: Sculpt, age: number) {
  const center = -1.24;
  s.box(
    age === 0 ? C.leather : age === 1 ? "#c88c5e" : C.wall,
    center,
    1.3,
    -1.38,
    4,
    2.66,
    3.8,
  );
  for (const x of [-3.23, 0.75]) {
    for (const z of [-3.24, 0.49]) s.log(C.wood, [x, 0, z], [x, 2.8, z], 0.165);
  }
  // The starting camera faces the back of a newly placed lodge.
  for (const z of [-3.32, 0.58]) {
    s.log(C.wood, [-3.23, 2.52, z], [0.75, 2.52, z], 0.12);
  }
  for (let i = 0; i < (age === 0 ? 8 : 2); i++)
    s.log(
      i % 2 ? C.wood : C.woodLight,
      [-3.23, 0.16 + 0.29 * i, -3.3],
      [0.75, 0.16 + 0.29 * i, -3.3],
      0.15,
    );
  for (const x of [-2.27, -0.23]) {
    s.box(C.dark, x, 1.52, -3.48, 0.81, 0.94, 0.13);
    s.box(C.woodLight, x, 1.04, -3.55, 1.1, 0.12, 0.32);
    s.box(C.woodLight, x, 1.52, -3.56, 0.078, 0.96, 0.08);
    for (const side of [-1, 1])
      s.box(C.cloth, x + 0.57 * side, 1.52, -3.48, 0.26, 0.93, 0.12);
  }
  for (let i = 0; i < (age === 0 ? 9 : 2); i++)
    s.log(
      i % 2 ? C.wood : C.woodLight,
      [-3.23, 0.16 + 0.29 * i, 0.55],
      [0.75, 0.16 + 0.29 * i, 0.55],
      0.15,
    );
  s.box(C.dark, -1.77, 1.08, 0.75, 1.23, 2.16, 0.14);
  s.log(C.woodLight, [-2.55, 2.18, 0.85], [-1, 2.18, 0.85], 0.13);
  s.box("#375d4a", -0.29, 1.54, 0.75, 0.9, 0.98, 0.12);
  s.log(C.woodLight, [-0.29, 1.09, 0.86], [-0.29, 2, 0.86], 0.047);
  s.box(C.woodLight, -0.29, 1.07, 0.84, 1.1, 0.12, 0.37);
  if (age >= 4)
    pitchedRoof(s, center, 2.69, -1.33, 4.92, 4.72, 1.3, roofs.production);
  else if (age === 3)
    pitchedRoof(s, center, 2.69, -1.33, 4.92, 4.72, 1.56, roofs.production);
  else if (age === 2)
    tiledRoof(s, center, -1.33, 4.92, 4.72, 2.69, 1.46, roofs.production);
  else if (age === 1) {
    s.box(roofs.production[1], center, 2.74, -1.36, 4.65, 0.31, 4.57);
    for (const z of [-3.49, 0.79])
      s.log(roofs.production[2], [-3.5, 2.98, z], [1.02, 2.98, z], 0.18);
    for (let i = 0; i < 7; i++)
      s.log(
        C.woodLight,
        [-3 + i * 0.6, 2.62, 0.45],
        [-3 + i * 0.6, 2.62, 1.12],
        0.11,
      );
    s.box(C.cloth, center, 2.6, 1.12, 4.18, 0.23, 0.15);
  } else {
    for (const side of [-1, 1])
      for (let i = 0; i < 18; i++) {
        const z = -3.53 + i * 0.26;
        s.log(
          roofs.production[i % 3 ? 1 : 2],
          [center, 4.25, z],
          [center + 2.42 * side, 2.47, z],
          0.18,
        );
      }
    s.log(C.wood, [center, 4.31, -3.69], [center, 4.31, 1.1], 0.17);
  }
  // Stack of freshly sawn logs held between stakes, pale end grain facing the yard.
  for (const x of [1.32, 3.74])
    for (const z of [-2.7, 0.1])
      s.log(C.leather, [x, 0, z], [x, 1.58, z], 0.095);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3 - row; i++) {
      const x = 1.77 + 0.74 * i + 0.37 * row,
        y = 0.36 + row * 0.63,
        z = 0.48 + ((i + row) % 3) * 0.14;
      s.log(
        row % 2 ? C.wood : C.leather,
        [x, y, -3 + row * 0.18],
        [x, y, z],
        0.37,
      );
      s.ball("#e8bf80", x, y, z + 0.25, 0.58, 0.57, 0.29);
      s.ball("#c58e57", x, y, z + 0.39, 0.25, 0.25, 0.05);
      s.ball("#e8bf80", x, y, -3.25 + row * 0.18, 0.58, 0.57, 0.29);
      s.ball("#c58e57", x, y, -3.39 + row * 0.18, 0.25, 0.25, 0.05);
    }
}
function nurseryBeds(scene: Scene, s: Sculpt, age: number): WorkplaceModel {
  // The nursery uses a single cloned mesh for each bed.
  const seed = new Sculpt(scene);
  seed.log(C.wood, [0, 0, 0], [0, 2.38, 0], 0.115);
  seed.ball(C.leafDark, 0, 1.79, 0, 1.71, 1.69, 1.66);
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    seed.ball(
      i % 2 ? C.leaf : C.leafDark,
      0.51 * Math.sin(a),
      1.68 + 0.21 * (i % 3),
      0.52 * Math.cos(a),
      0.89,
      1.15,
      0.84,
    );
  }
  seed.ball(C.leafLight, 0.04, 2.44, -0.06, 1.29, 1.22, 1.27);
  const tree = seed.finish("nursery tree");
  const parts = stations.map((x, i) => {
    s.ball("#795038", x, 0.015, 3, 2.02, 0.37, 1.75);
    for (const z of [2.26, 3.74])
      s.log(C.woodLight, [x - 0.86, 0.14, z], [x + 0.86, 0.14, z], 0.088);
    const part = i ? tree.clone("nursery tree " + i) : tree;
    part.position.set(x, 0.12, 3);
    part.rotation.y = i * 2.36;
    part.scaling.setAll(0.5 + 0.18 * i);
    return part;
  });
  return {
    model: s.finish(age >= 6 ? "Tree nursery" : "forester’s lodge"),
    parts,
    update(data, offset) {
      parts.forEach((part, i) => {
        const progress = data[offset + 2 + i * 2];
        part.setEnabled(progress > 0);
        part.scaling.setAll(0.17 + 0.83 * Math.min(1, progress / 0.8));
      });
    },
  };
}

export function createMine(
  scene: Scene,
  age = 2,
  coal = false,
): WorkplaceModel {
  const s = new Sculpt(scene);
  // A hollow stone-lined shaft. The bottom sits two world units below grade.
  const count = 20;
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count,
      x = Math.sin(a),
      z = Math.cos(a);
    function segment(
      color: string,
      r: number,
      y: number,
      w: number,
      h: number,
      d: number,
    ) {
      s.box(color, x * r, y, z * r, w, h, d).rotation.y = a;
    }
    segment(
      i % 3 ? "#907452" : "#a38661",
      2.99,
      0.013 - (i % 2) * 0.012,
      1.16,
      0.17,
      1.23,
    );
    segment("#100b0b", 1.98, -1.16, 0.75, 2.53, 0.61);
    segment(i % 2 ? "#33261c" : "#422e21", 1.95, -0.47, 0.66, 0.54, 0.66);
    segment(i % 3 ? "#726458" : "#66594d", 2.03, -0.05, 0.72, 0.44, 0.74);
    segment(
      ["#a99d88", "#948a7b", "#c1ad8e", "#ad9c84"][i % 4],
      2.08,
      0.285,
      0.62,
      0.44 + 0.035 * (i % 3),
      0.98,
    );
  }
  s.add(
    MeshBuilder.CreateCylinder(
      "pit floor",
      { diameter: 4.15, height: 0.14, tessellation: count },
      scene,
    ),
    "#030204",
    0,
    -2.16,
    0,
  );
  // Ladder disappears into shadow on the far wall.
  for (const x of [-0.96, -0.24])
    s.log(C.wood, [x, -2.06, -1.19], [x, 0.84, -1.19], 0.071);
  for (let j = 0; j < 8; j++)
    s.log(
      j < 3 ? C.leather : C.woodLight,
      [-0.96, -1.91 + j * 0.36, -1.15],
      [-0.24, -1.91 + j * 0.36, -1.15],
      0.056,
    );
  if (age >= 6) mineHead(s, coal);
  else classicHoist(s, age, coal);
  return mineLift(scene, s, coal, age >= 6);
}
function classicHoist(s: Sculpt, age: number, coal: boolean) {
  // Offset wooden headframe leaves the shaft visible from overhead.
  for (const x of [-2.77, 2.77]) {
    s.box("#8d8171", x, 0.36, -0.87, 0.9, 0.72, 0.93);
    s.box(age >= 4 ? "#366463" : C.wood, x, 2.58, -0.87, 0.41, 4.49, 0.43);
    if (age >= 4) {
      s.box("#edcd94", x, 4.83, -0.87, 0.79, 0.24, 0.8);
      s.ball("#c6603b", x, 5.08, -0.87, 0.85, 0.66, 0.85, 7);
    }
    s.log(C.leather, [x, 0.28, 1.3], [x, 3.34, -0.87], 0.16);
    s.log(C.leather, [x, 0.16, -2.72], [x, 3.34, -0.87], 0.16);
    s.log(C.woodLight, [x, 3.32, -0.87], [x * 0.62, 4.45, -0.87], 0.15);
    for (const y of [0.85, 3.28, 4.23])
      s.box("#505556", x, y, -0.87, 0.49, 0.15, 0.51);
  }
  s.box(C.woodLight, 0, 4.53, -0.87, 6.65, 0.43, 0.49);
  if (coal) {
    // Steel pit head with two hoist wheels and a dark coal stockpile.
    for (const a of [-1, 1]) {
      const x = a * 1.48;
      s.log("#354346", [a * 2.65, 0.24, -3.04], [x, 7.13, -1.14], 0.21);
      s.log("#354346", [a * 2.65, 0.24, 1.06], [x, 7.13, -1.14], 0.21);
      s.ring("#cd8548", x, 6.42, -0.95, 1.62, 0.2).rotation.z = Math.PI / 2;
      for (let j = 0; j < 4; j++)
        s.box("#5f493e", x, 6.42, -0.95, 0.16, 0.13, 1.6).rotation.x =
          (j * Math.PI) / 4;
      s.log("#323533", [x, 6.42, -0.95], [x, 0.75, 2.36], 0.044);
      for (let i = 0; i < 8; i++)
        s.rock(
          i % 2 ? "#2d303a" : "#22242b",
          a * (2.85 + 0.36 * Math.sin(i)),
          0.31 + 0.17 * (i % 3),
          -2.59 + i * 0.39,
          1.26,
          1.15,
          0.88,
          i,
        );
    }
    s.box(roofs.production[1], 0, 7.46, -1.1, 4.15, 0.32, 2.33);
    s.box("#354346", 0, 6.43, -1.06, 3.65, 0.2, 0.2);
  }
  // A shallow green cover over the hoist keeps the shaft and bins visible.
  for (const side of [-1, 1]) {
    s.box(
      roofs.production[1],
      0,
      4.95,
      -0.87 + side * 0.34,
      6.86,
      0.13,
      0.82,
    ).rotation.x = side * 0.39;
  }
  s.log(roofs.production[2], [-3.43, 5.13, -0.87], [3.43, 5.13, -0.87], 0.085);
  s.log(C.leather, [-3.26, 4.79, -0.87], [3.26, 4.79, -0.87], 0.093);
  for (const x of [0.29, 1.13])
    s.ring("#454947", x, 4.43, -0.86, 0.8, 0.14).rotation.z = Math.PI / 2;
  for (let i = 0; i < 7; i++)
    s.ring("#cf9e5d", 0.37 + i * 0.111, 4.43, -0.87, 0.65, 0.116).rotation.z =
      Math.PI / 2;
  s.log(C.wood, [2.82, 2.57, -0.87], [3.45, 2.57, -0.87], 0.155);
  s.ring("#55463b", 3.44, 2.57, -0.87, 1.81, 0.18).rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const y = 0.86 * Math.cos((i * Math.PI) / 4),
      z = 0.86 * Math.sin((i * Math.PI) / 4);
    s.log(
      C.woodLight,
      [3.44, 2.57 - y, -0.87 - z],
      [3.44, 2.57 + y, -0.87 + z],
      0.065,
    );
  }
}
function mineLift(
  scene: Scene,
  s: Sculpt,
  coal: boolean,
  modern: boolean,
): WorkplaceModel {
  const bins = [-0.91, 0.91, -2.73, 2.73, 3.05].map((x, i) => {
    const bin = new Sculpt(scene);
    const z = i === 4 ? 1.27 : i === 1 ? 3.23 : 2.86;
    bin.box(modern ? "#34515a" : C.leather, x, 0.33, z, 1.51, 0.55, 1.02);
    for (const sign of [-1, 1]) {
      bin.box(
        modern ? "#dfaa44" : C.woodLight,
        x,
        0.61,
        z + sign * 0.47,
        1.57,
        0.14,
        0.14,
      );
      bin.box("#505556", x + sign * 0.54, 0.34, z, 0.111, 0.62, 1.08);
    }
    for (let j = 0; j < 5; j++)
      bin.rock(
        coal || i === 4
          ? "#282633"
          : [C.stone, "#bb7744", "#566365", "#f3d03b"][i],
        x + 0.4 * Math.sin(j * 2.3),
        0.63 + (j % 3) * 0.074,
        z + 0.2 * Math.cos(j * 2.3),
        0.53,
        0.47,
        0.51,
        j,
      );
    if (i === 3 && !coal) {
      for (const dx of [-0.3, 0, 0.32])
        bin.rock(
          "#fff072",
          x + dx,
          1.04,
          z,
          0.39,
          dx === 0 ? 0.97 : 0.64,
          0.45,
          3,
        );
      if (modern) {
        bin.box("#f5d13f", x, 1.34, z + 0.38, 0.63, 0.24, 0.1);
      } else {
        bin.log(C.wood, [x, 0, -0.96], [x, 6.1, -0.96], 0.052);
        bin.box("#f5d13f", x - 0.69, 5.67, -0.96, 1.38, 0.8, 0.079);
        bin.box(
          "#fff097",
          x - 0.73,
          5.67,
          -0.96,
          0.48,
          0.48,
          0.097,
        ).rotation.z = 0.785;
      }
    }
    const mesh = bin.finish(
      ["stone", "bronze", "iron", "sulfur", "coal"][i] + " mine bin",
    );
    mesh.setEnabled(coal ? i < 4 : !i);
    return mesh;
  });
  const lift = new Sculpt(scene);
  lift.add(
    MeshBuilder.CreateCylinder(
      "ore bucket",
      {
        diameterTop: 0.92,
        diameterBottom: 0.68,
        height: 0.78,
        tessellation: 12,
      },
      scene,
    ),
    modern ? "#d79233" : C.wood,
    0,
    0,
    0,
  );
  for (const y of [-0.26, 0.31])
    lift.ring("#484844", 0, y, 0, 0.81 + y * 0.29, 0.09);
  for (const x of [-0.41, 0.41])
    lift.log("#484844", [x, 0.25, 0], [0, 0.86, 0], 0.044);
  lift.rock("#758484", 0.08, 0.4, 0, 0.69, 0.34, 0.62);
  const bucket = lift.finish("ore lift");
  lift.log(modern ? "#344552" : "#d2a464", [0, 0, 0], [0, 1, 0], 0.042);
  const rope = lift.finish("hoist rope");
  function position(y: number) {
    bucket.position.set(0.71, y, -0.65);
    rope.position.set(0.71, y + 0.83, -0.65);
    rope.scaling.y = 4.42 - rope.position.y;
  }
  position(1.38);
  return {
    model: s.finish(modern ? (coal ? "Coal mine" : "Deep mine") : "deep mine"),
    parts: [bucket, rope, ...bins],
    update(data, offset) {
      // Track one active miner. A smooth round trip ends at the idle height.
      const tier = coal ? 4 : data[offset + 9];
      bins.forEach((bin, i) => bin.setEnabled(i < tier));
      const slot = [0, 1, 2, 3].find(
        (i) => data[offset + 1 + 2 * i] >= 0 && data[offset + 2 + 2 * i] > 0,
      );
      const progress = slot === undefined ? 0 : data[offset + 2 + slot * 2];
      position(0.08 + 1.3 * Math.cos(progress * Math.PI * 2));
    },
  };
}
