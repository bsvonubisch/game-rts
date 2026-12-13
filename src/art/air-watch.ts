import type { Scene } from "@babylonjs/core/scene";
import { Sculpt } from "./clay";
import { disc } from "./silo";
import type { WorkplaceModel } from "./workplaces";

const slate = "#364655",
  steel = "#607782",
  stone = "#c3bfad",
  brick = "#a44938",
  clay = "#c95c42",
  ivory = "#f5e3c4",
  glass = "#427588",
  amber = "#ffb535";
const sides = [-1, 1];

// The red canopy ties the watch station to the rest of the garrison.
export function watchBase(s: Sculpt) {
  s.box("#95968b", 0, 0.17, 0, 7.6, 0.34, 7.6);
  s.box(slate, 0, 0.57, -0.36, 6.65, 0.57, 5.43);
  s.box(stone, 0, 1.26, -0.36, 6.23, 1.14, 5.09);
  s.box(steel, 0, 1.89, -0.36, 6.39, 0.24, 5.27);
  s.box(glass, 0, 2.4, -0.36, 5.64, 0.9, 4.52);
  for (const side of sides) {
    for (let i = -2; i <= 2; i++)
      s.box(slate, i * 1.36, 2.4, -0.36 + side * 2.28, 0.14, 0.97, 0.16);
    for (const z of [-2.46, -1.05, 0.38, 1.77])
      s.box(slate, side * 2.82, 2.4, z, 0.16, 0.97, 0.16);
    s.box(steel, side * 2.24, 1.29, 2.19, 1.01, 0.78, 0.19);
    for (let i = 0; i < 4; i++)
      s.box(slate, side * 2.24, 1.02 + i * 0.17, 2.31, 0.86, 0.085, 0.08);
    s.box(stone, side * 3.23, 1.14, 1.71, 0.66, 1.65, 1.31);
    s.box(brick, side * 3.23, 2.01, 1.71, 0.73, 0.2, 1.36);
    s.ball(amber, side * 3.23, 2.23, 1.95, 0.34, 0.33, 0.34);
    s.box(slate, side * 2.73, 0.56, 3.37, 1.78, 0.5, 0.46);
    for (const i of [-1, 0, 1])
      s.box(
        amber,
        side * 2.73 + i * 0.49,
        0.58,
        3.62,
        0.25,
        0.41,
        0.04,
      ).rotation.z = 0.3;
  }
  s.box(slate, 0, 1.29, 2.28, 1.52, 1.29, 0.23);
  s.box(amber, 0, 1.7, 2.412, 0.94, 0.091, 0.035);
  for (let i = 0; i < 3; i++)
    s.box(stone, 0, 0.4 + i * 0.11, 3.34 - i * 0.34, 2, 0.2 + i * 0.22, 0.37);
  s.box(brick, 0, 2.91, -0.36, 6.66, 0.3, 5.41);
  s.box(clay, 0, 3.09, -0.36, 6.4, 0.12, 5.15);
  for (const d of sides) {
    s.box(ivory, d * 2.52, 3.161, -0.36, 0.32, 0.04, 5.14);
    s.box(steel, d * 2.92, 3.31, -2.36, 0.37, 0.38, 0.82);
  }
  disc(s, slate, 3.33, 3.85, 0.42, -0.36);
  disc(s, steel, 3.58, 3.21, 0.17, -0.36);
  s.ring(amber, 0, 3.681, -0.36, 2.73, 0.089);
}
export function watchArray(s: Sculpt) {
  disc(s, slate, 4.07, 0.84, 0.91);
  s.box(slate, 0, 4.45, 0, 3.67, 0.41, 0.43);
  for (const side of sides) {
    const x = side * 1.3;
    s.box(steel, x, 5.01, 0, 2.41, 1.67, 0.48);
    s.box("#293e52", x, 5.06, 0.26, 2.21, 1.39, 0.09);
    for (let i = -2; i <= 2; i++) {
      s.box("#71919b", x + i * 0.42, 5.04, 0.325, 0.31, 1.17, 0.05);
      s.box(slate, x + i * 0.42, 5.04, -0.27, 0.17, 1.24, 0.07);
    }
    s.box(ivory, x, 5.77, 0.01, 2.42, 0.15, 0.61);
    s.box(clay, x, 4.3, 0.01, 2.42, 0.19, 0.61);
    s.ball(amber, side * 2.36, 5.95, 0, 0.22, 0.3, 0.22);
  }
}
export function airWatch(scene: Scene): WorkplaceModel {
  const s = new Sculpt(scene);
  watchBase(s);
  const model = s.finish("Air watch");
  watchArray(s);
  const array = s.finish("Scanning panels");
  array.position.z = -0.36;
  return {
    model,
    parts: [array],
    update() {},
    animate(time) {
      array.rotation.y = 0.76 * time;
    },
  };
}
