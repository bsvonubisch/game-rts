import { roofs } from "./roof-colors";
import { batteredWall } from "./building-parts";
import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const TOWER_SCALE = 0.75;
export function createDefenseTower(scene: Scene, age: number, team?: string) {
  const s = new Sculpt(scene, team);
  if (age) {
    // A solid tapered adobe shaft contrasts with the open Stone timber lookout.
    batteredWall(s, "#bf8658", 0, 0, 4.9, 4.9, 5.15);
    for (const side of [-1, 1])
      for (const x of [-2.1, 2.1])
        batteredWall(s, "#dfbd82", x, side * 2.15, 0.65, 0.65, 4.5);
    s.box(C.dark, 0, 1.3, 2.47, 1.15, 2.35, 0.08);
    for (const side of [-1, 1]) {
      s.box(C.dark, side * 2.1, 3.8, 0, 0.08, 0.9, 0.22);
      s.box("#e1a653", side * 2.25, 4.9, 0, 0.3, 0.22, 4.6);
    }
    for (let i = 0; i < 13; i++)
      s.log(
        C.woodLight,
        [-2.65, 5.2, -2.4 + i * 0.4],
        [2.65, 5.2, -2.4 + i * 0.4],
        0.18,
      );
    for (const side of [-1, 1]) {
      s.box("#dfbd82", 0, 5.55, side * 2.5, 5.25, 0.65, 0.24);
      s.box("#dfbd82", side * 2.5, 5.55, 0, 0.24, 0.65, 5.25);
      s.log("#e1a653", [-2.6, 5.9, side * 2.5], [2.6, 5.9, side * 2.5], 0.1);
    }
    for (const x of [-0.65, 0.65])
      for (const z of [-0.7, 0.7])
        s.log(C.wood, [x, 5.25, z], [x, 7.15, z], 0.085);
    for (let i = 0; i < 10; i++)
      s.log(
        roofs.army[i % 3 ? 1 : 2],
        [-1, 7.2, -0.95 + i * 0.21],
        [1, 7.3, -0.95 + i * 0.21],
        0.12,
      );
    s.box(s.team, 0, 3.65, 2.18, 0.72, 1.1, 0.08);
    s.ball("#b47b3d", 0, 4, 2.25, 0.32, 0.32, 0.08);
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
          roofs.army[i % 3 ? 1 : 2],
          [0, 7.95, -1 + i * 0.22],
          [side * 1.1, 7.45, -1 + i * 0.22],
          0.14,
        );
  }
  const mesh = s.finish(age ? "adobe defense tower" : "timber defense tower");
  mesh.scaling.setAll(TOWER_SCALE);
  return mesh;
}
