import { pitchedRoof } from "./medieval-buildings";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
export const workshopChimney = new Vector3(2.4, 4.17, -2.4);
import { C, Sculpt } from "./clay";
import { tiledRoof } from "./iron-buildings";
import { batteredWall, shade, wheel } from "./building-parts";
export function createStable(scene: Scene, age: number) {
  const s = new Sculpt(scene);
  if (age === 0) {
    // An open corral and small reed lean-to, rather than a permanent masonry stable.
    for (let i = 0; i < 14; i++) {
      const a = 0.45 + (i * (Math.PI * 2 - 0.9)) / 13,
        x = Math.sin(a) * 3.25,
        z = Math.cos(a) * 3.25;
      s.log(C.wood, [x, 0, z], [x, 1.2 + (i % 3) * 0.07, z], 0.12);
      if (i < 13) {
        const b = a + (Math.PI * 2 - 0.9) / 13;
        for (const y of [0.4, 0.95])
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(b) * 3.25, y, Math.cos(b) * 3.25],
            0.075,
          );
      }
    }
    for (const x of [-2.75, 0.4])
      for (const z of [-2.65, 0.1])
        s.log(C.wood, [x, 0, z], [x, x < 0 ? 2.45 : 3, z], 0.15);
    for (let i = 0; i < 15; i++)
      s.log(
        i % 3 ? C.straw : C.strawLight,
        [-3.1, 2.45, -2.95 + i * 0.23],
        [0.75, 3.1, -2.95 + i * 0.23],
        0.15,
      );
    for (const z of [-2.5, -1.3, 0])
      s.log(C.wood, [-2.7, 0.1, z], [-2.7, 2.4, z], 0.09);
    s.box(C.wood, -1, 0.45, -1.5, 2.1, 0.65, 0.6);
    s.ball(C.straw, -1, 0.8, -1.5, 1.85, 0.25, 0.5, 6);
    s.log(C.wood, [1.45, 0, 2.9], [1.45, 2.25, 2.9], 0.12);
    s.box(C.leather, 1.45, 1.85, 3, 0.8, 0.7, 0.08);
  } else if (age === 1) {
    // Two adobe stall wings surround a shaded courtyard for armored horses.
    batteredWall(s, "#c89560", -2.45, -1.15, 1.65, 3.8, 2.9);
    batteredWall(s, "#c89560", 2.45, -1.15, 1.65, 3.8, 2.9);
    s.box("#dfbd82", 0, 1.3, -2.85, 6.1, 2.6, 0.4);
    for (const side of [-1, 1]) {
      s.box("#ead2a3", side * 2.45, 2.9, -1.15, 1.8, 0.22, 3.95);
      s.box(C.dark, side * 1.6, 1.3, -1.15, 0.08, 2, 1.4);
      batteredWall(s, "#dfbd82", side * 2.3, 2.5, 0.9, 1, 2.2);
      s.box(C.wood, side * 2.15, 0.35, 0.9, 1.15, 0.5, 0.65);
      s.ball(C.straw, side * 2.15, 0.63, 0.9, 1, 0.2, 0.5, 6);
    }
    shade(s, 0, -1.4, 3.15, 2.6, 2.85, "#597f6e");
    s.box(C.wood, 2.9, 1.25, 1.8, 0.12, 1.7, 0.8);
    s.ball("#b47b3d", 2.8, 1.8, 1.8, 0.16, 0.9, 0.8, 8);
    s.ball("#bc7049", -2.7, 0.6, 3, 0.65, 1.2, 0.65, 8);
  } else {
    // Wheelwright hall with a side work bay, visible chassis and iron-bound wheels.
    s.box("#aaa69b", -1.25, 1.4, -1.2, 3.9, 2.8, 4.2);
    s.box("#e2d0aa", -1.25, 2, -1.2, 3.8, 1.5, 4.1);
    if (age >= 3)
      pitchedRoof(s, -1.25, 2.85, -1.2, 4.6, 5, 1.42, [
        "#23645f",
        "#367e76",
        "#469185",
      ]);
    else tiledRoof(s, -1.25, -1.2, 4.6, 5, 2.85, 1.15);
    s.box(C.dark, -1.25, 1.2, 0.95, 1.8, 2.3, 0.1);
    for (const z of [-2.7, 0.8]) s.log(C.wood, [3, 0, z], [3, 2.5, z], 0.16);
    if (age >= 3) {
      for (const x of [-3.16, 0.65]) {
        s.box(C.wood, x, 1.42, 0.96, 0.16, 2.85, 0.19);
        s.box(C.wood, x, 1.42, -3.3, 0.16, 2.85, 0.19);
      }
      for (const z of [0.96, -3.3])
        s.box(C.wood, -1.25, 2.74, z, 4.14, 0.2, 0.24);
      for (const z of [-3.16, 0.74])
        s.log(C.wood, [-3.23, 0.32, z], [-3.23, 2.72, -1.2], 0.085);
    }
    const roof = s.box(
      age >= 3 ? "#367e76" : "#bf7049",
      2,
      2.9,
      -1,
      2.2,
      0.16,
      4.6,
    );
    roof.rotation.z = -0.27;
    for (let i = 0; i < 11; i++)
      s.log(
        age >= 3
          ? i % 3
            ? "#367e76"
            : "#469185"
          : i % 3
            ? "#bf7049"
            : "#d88b58",
        [0.85, 3.25, -3.2 + i * 0.45],
        [3.1, 2.65, -3.2 + i * 0.45],
        0.09,
      );
    const { x, y, z } = workshopChimney;
    s.box("#aaa69b", x, y - 2.17, z, 0.85, 4, 0.85);
    s.box("#c5bfb0", x, y - 0.12, z, 1, 0.2, 1);
    s.box(C.dark, x, y, z, 0.55, 0.04, 0.55);
    // Chariot sits beside the clear central exit, with shafts pointing toward the yard.
    s.box(C.wood, 1.65, 1.05, 1.85, 1.4, 0.2, 1.5);
    s.box(C.woodLight, 1.65, 1.5, 1.18, 1.4, 0.75, 0.13);
    for (const side of [-1, 1]) {
      const x = 1.65 + side * 0.85;
      const rim = s.ring("#646d6a", x, 0.75, 1.85, 1.35, 0.12);
      rim.rotation.z = Math.PI / 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        s.log(
          C.woodLight,
          [x, 0.75 - Math.cos(a) * 0.6, 1.85 - Math.sin(a) * 0.6],
          [x, 0.75 + Math.cos(a) * 0.6, 1.85 + Math.sin(a) * 0.6],
          0.045,
        );
      }
      s.log(
        C.wood,
        [1.65 + side * 0.6, 1.05, 2],
        [1.65 + side * 0.45, 0.45, 3.6],
        0.065,
      );
    }
    wheel(s, -2.8, 1.05, 1.5, 0.78);
  }
  return s.finish(
    [
      "Stone horse corral",
      "Bronze cavalry courtyard",
      "Iron wheelwright and chariot workshop",
      "Medieval carriage house",
    ][age],
  );
}
