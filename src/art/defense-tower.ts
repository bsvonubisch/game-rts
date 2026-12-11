import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const TOWER_SCALE = 0.75;
export function createDefenseTower(scene: Scene, age: number) {
  const s = new Sculpt(scene);
  if (age) {
    // Rounded adobe, ochre trim, timber and woven shade match the settlement.
    s.box("#cc9161", 0, 0.18, 0, 5.3, 0.36, 5.3);
    s.box("#dfbd82", 0, 1.15, 0, 4.65, 2, 4.65);
    for (const x of [-2.3, 2.3])
      for (const z of [-2.3, 2.3]) {
        s.log("#dfbd82", [x, 0.25, z], [x, 2.1, z], 0.2);
        s.log(C.wood, [x, 2.05, z], [x, 6.1, z], 0.2);
        for (const y of [2.4, 4.8]) s.ring("#b47b3d", x, y, z, 0.46, 0.07);
      }
    for (const side of [-1, 1]) {
      s.log(
        "#e1a653",
        [-2.45, 2.12, side * 2.35],
        [2.45, 2.12, side * 2.35],
        0.17,
      );
      s.log(
        "#e1a653",
        [side * 2.35, 2.12, -2.45],
        [side * 2.35, 2.12, 2.45],
        0.17,
      );
      s.log(C.wood, [-2.25, 2.25, side * 2.25], [2.25, 5.1, side * 2.25], 0.12);
      for (const y of [5.65, 6.05]) {
        s.log(C.leather, [-2.3, y, side * 2.3], [2.3, y, side * 2.3], 0.075);
        s.log(C.leather, [side * 2.3, y, -2.3], [side * 2.3, y, 2.3], 0.075);
      }
    }
    for (let i = 0; i < 13; i++)
      s.log(
        C.woodLight,
        [-2.6, 5.2, -2.4 + i * 0.4],
        [2.6, 5.2, -2.4 + i * 0.4],
        0.2,
      );
    for (const x of [-0.5, 0.5])
      s.log(C.wood, [x, 0.1, 2.75], [x, 5.3, 2.6], 0.1);
    for (let i = 0; i < 13; i++)
      s.log(
        C.woodLight,
        [-0.5, 0.4 + i * 0.4, 2.72],
        [0.5, 0.4 + i * 0.4, 2.72],
        0.075,
      );
    for (const x of [-0.7, 0.7])
      for (const z of [-0.75, 0.75])
        s.log(C.wood, [x, 5.3, z], [x, 7.3, z], 0.09);
    for (let i = 0; i < 11; i++)
      s.log(
        i % 3 ? C.strawLight : C.straw,
        [-1.05, 7.28, -1 + i * 0.2],
        [1.05, 7.45, -1 + i * 0.2],
        0.12,
      );
    s.box(C.cloth, 0, 1.3, 2.34, 0.7, 1.15, 0.05);
    s.ball("#b47b3d", 0, 1.7, 2.4, 0.3, 0.3, 0.07);
  } else {
    for (const x of [-2.25, 2.25])
      for (const z of [-2.25, 2.25]) {
        s.log(C.wood, [x, 0.15, z], [x, 6.25, z], 0.23);
        s.rock(C.stone, x, 0.18, z, 0.75, 0.45, 0.7);
      }
    for (const side of [-1, 1]) {
      s.log(
        C.woodLight,
        [-2.25, 0.4, side * 2.25],
        [2.25, 5.15, side * 2.25],
        0.14,
      );
      s.log(
        C.woodLight,
        [2.25, 0.4, side * 2.25],
        [-2.25, 5.15, side * 2.25],
        0.14,
      );
      s.log(
        C.woodLight,
        [side * 2.25, 0.4, -2.25],
        [side * 2.25, 5.15, 2.25],
        0.14,
      );
      for (const y of [5.65, 6.1]) {
        s.log(C.wood, [-2.5, y, side * 2.5], [2.5, y, side * 2.5], 0.12);
        s.log(C.wood, [side * 2.5, y, -2.5], [side * 2.5, y, 2.5], 0.12);
      }
    }
    for (let i = 0; i < 13; i++)
      s.log(
        i % 3 ? C.woodLight : C.wood,
        [-2.6, 5.2, -2.4 + i * 0.4],
        [2.6, 5.2, -2.4 + i * 0.4],
        0.2,
      );
    for (const x of [-0.5, 0.5])
      s.log(C.wood, [x, 0.1, 3], [x, 5.3, 2.6], 0.11);
    for (let i = 0; i < 12; i++)
      s.log(
        C.woodLight,
        [-0.5, 0.4 + i * 0.4, 2.98 - i * 0.03],
        [0.5, 0.4 + i * 0.4, 2.98 - i * 0.03],
        0.085,
      );
    // A small central canopy leaves all four corner guards readable from above.
    for (const x of [-0.65, 0.65])
      for (const z of [-0.7, 0.7])
        s.log(C.wood, [x, 5.3, z], [x, 7.5, z], 0.08);
    for (const side of [-1, 1])
      for (let i = 0; i < 10; i++)
        s.log(
          i % 3 ? C.straw : C.strawLight,
          [0, 7.95, -1 + i * 0.22],
          [side * 1.1, 7.45, -1 + i * 0.22],
          0.14,
        );
  }
  const mesh = s.finish(age ? "adobe defense tower" : "timber defense tower");
  mesh.scaling.setAll(TOWER_SCALE);
  return mesh;
}
