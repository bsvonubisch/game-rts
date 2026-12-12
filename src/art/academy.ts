import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
import { batteredWall, column, shade } from "./building-parts";
import { tiledRoof } from "./iron-buildings";
import { pitchedRoof } from "./medieval-buildings";
import { roofs } from "./roof-colors";

const page = "#ffe6b1",
  gold = "#e7ae4b",
  beam = "#714632";
const sides = [-1, 1];

// The open book appears on both facades, including the side facing the
// default camera. Each school fits the same eight-unit site and +Z entrance.
function book(s: Sculpt, y: number, z: number) {
  for (const sign of sides) {
    s.box(beam, sign * 0.42, y, z, 0.86, 0.92, 0.2).rotation.z = sign * 0.18;
    s.box(
      page,
      sign * 0.38,
      y + 0.03,
      z + Math.sign(z) * 0.115,
      0.72,
      0.78,
      0.09,
    ).rotation.z = sign * 0.18;
  }
  s.box(gold, 0, y, z, 0.11, 0.95, 0.36);
}
function windowPair(s: Sculpt, x: number, y: number, z: number) {
  s.box(beam, x, y, z, 0.97, 1.25, 0.16);
  for (const sign of sides)
    s.box(
      "#37555b",
      x + sign * 0.21,
      y,
      z + Math.sign(z) * 0.08,
      0.35,
      1.04,
      0.1,
    );
  s.box(C.woodLight, x, y - 0.64, z, 1.21, 0.13, 0.3);
}
function bronze(s: Sculpt) {
  batteredWall(s, "#cf9054", 0, -1.55, 6.6, 3.8, 2.77);
  s.box(roofs.care[0], 0, 2.8, -1.55, 6.24, 0.28, 3.62);
  for (const sign of sides) {
    s.box(roofs.care[2], 0, 3, -1.55 + sign * 1.73, 6.28, 0.29, 0.23);
    s.box(roofs.care[1], sign * 3.04, 3, -1.55, 0.23, 0.29, 3.55);
    batteredWall(s, "#e1b273", sign * 2.59, 1.49, 1.63, 2.95, 1.83);
    s.box(roofs.care[1], sign * 2.59, 1.86, 1.49, 1.66, 0.21, 2.93);
    for (const z of [-3.34, 0.26]) windowPair(s, sign * 1.97, 1.46, z);
    for (let i = 0; i < 3; i++) {
      const x = sign * (1.71 + 0.32 * i);
      s.log(page, [x, 3.01, -1.96], [x, 3.01, -1.1], 0.125);
    }
  }
  // An outdoor writing court with low benches and a reed awning.
  shade(s, 0, 1.13, 3.42, 2.39, 2.6, roofs.care[1]);
  for (const x of [-1.34, 1.34]) {
    s.box(beam, x, 0.31, 1.64, 0.49, 0.62, 1.67);
    s.box("#e2ac73", x, 0.68, 1.64, 0.62, 0.14, 1.74);
  }
  s.box(C.dark, 0, 1, 0.35, 1.45, 2, 0.14);
  book(s, 1.75, -3.49);
  book(s, 2.47, 2.35);
}
function iron(s: Sculpt) {
  for (let i = 0; i < 3; i++)
    s.box(
      i % 2 ? "#ac9d85" : "#c3b9a1",
      0,
      0.1 + 0.18 * i,
      0,
      7.36 - i * 0.4,
      0.2,
      7.32 - i * 0.42,
    );
  s.box("#e4d7b6", 0, 1.95, -0.72, 5.84, 2.91, 4.52);
  s.box(C.dark, 0, 1.68, 1.64, 1.6, 2.32, 0.18);
  for (const x of [-2.7, -1.12, 1.12, 2.7]) column(s, x, 2.89, 3.24);
  for (const sign of sides) {
    windowPair(s, sign * 1.9, 1.93, -3.02);
    for (const z of [-2.38, -0.8, 0.78])
      s.box(C.dark, sign * 2.94, 1.9, z, 0.09, 1.38, 0.59);
  }
  s.box(page, 0, 3.37, 0, 6.77, 0.36, 6.66);
  for (let i = 0; i < 7; i++)
    s.box("#e4d7b6", 0, 3.58 + 0.19 * i, 0, 6.53 - 0.89 * i, 0.2, 6.54);
  tiledRoof(s, 0, 0, 7.2, 7.03, 3.49, 1.58, roofs.care);
  for (const sign of sides) book(s, 3.91, sign * 3.39);
}
function medieval(s: Sculpt) {
  for (const sign of sides) {
    const x = sign * 1.57;
    s.box("#e1c595", x, 2.12, -0.42, 3.13, 4.23, 5.68);
    for (let i = 0; i < 6; i++)
      s.box("#e1c595", x, 4.33 + 0.26 * i, -0.42, 3.14 - 0.5 * i, 0.28, 5.68);
    pitchedRoof(s, x, 4.21, -0.42, 3.64, 6.17, 1.86, roofs.care);
    for (const z of [-3.28, 2.44]) {
      for (const y of [1.32, 3.32, 4.81]) windowPair(s, x, y, z);
      for (const dx of [-1.48, 1.48])
        s.box(beam, x + dx, 2.15, z, 0.19, 4.3, 0.18);
      for (const y of [0.34, 2.26, 4.16]) s.box(beam, x, y, z, 3.19, 0.2, 0.19);
    }
    for (const z of [-2.87, -0.42, 2.03])
      s.box(beam, sign * 3.13, 2.18, z, 0.19, 4.25, 0.19);
    for (const y of [1.29, 3.3])
      for (const z of [-1.64, 0.81])
        s.box("#395459", sign * 3.14, y, z, 0.15, 1.25, 0.98);
  }
  s.box(beam, 0, 1.32, 2.79, 2.04, 2.65, 0.98);
  s.box(C.dark, 0, 1.1, 3.3, 1.47, 2.2, 0.16);
  pitchedRoof(s, 0, 2.55, 2.93, 2.71, 1.4, 0.94, roofs.care);
  book(s, 2.68, 3.54);
  book(s, 3.28, -3.49);
}
export function createAcademy(scene: Scene, age: number) {
  const s = new Sculpt(scene);
  if (age === 1) bronze(s);
  else if (age === 2) iron(s);
  else medieval(s);
  return s.finish("academy");
}
