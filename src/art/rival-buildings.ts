import { buildingShell } from "./clay-buildings";
import { Matrix } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const red = "#ae422b",
  ochre = "#d19a56",
  ivory = "#f8e6b9";
function pennant(s: Sculpt, x: number, y: number, z: number) {
  s.log(C.wood, [x, 0, z], [x, y + 0.18, z], 0.085);
  s.box(red, x + 0.44, y - 0.2, z, 0.86, 0.54, 0.08);
  s.box(ivory, x + 0.4, y - 0.19, z + 0.055, 0.23, 0.23, 0.04).rotation.z =
    Math.PI / 4;
}

// The compact enemy buildings share one baked mesh apiece. Their doors face
// +Z, matching the depot drop-off and training yard exit in the simulation.
export function rivalStandard(scene: Scene) {
  const s = new Sculpt(scene);
  pennant(s, -1.72, 4.25, 1.65);
  return s.finish("rival banner");
}
export function rivalBuilding(scene: Scene, kind: number, age: number) {
  if (age || kind >= 12) {
    // All eastern buildings occupy two navigation cells on each axis.
    const role = kind === 8 ? 1 : [0, 2, 4, 6, 12, 15][kind - 10];
    const mesh = buildingShell(scene, role, role === 15 ? 4 : age);
    const scale = role === 0 ? 0.64 : 0.5;
    mesh.bakeTransformIntoVertices(Matrix.Scaling(scale, scale, scale));
    return mesh;
  }
  const s = new Sculpt(scene);
  if (kind === 10) {
    s.box("#d4ad75", 0, 0.9, 0, 3.15, 1.8, 2.85);
    s.box(C.dark, 0, 0.8, 1.45, 0.94, 1.57, 0.14);
    for (const side of [-1, 1]) {
      for (const z of [-1.4, 1.4])
        s.log(C.wood, [side * 1.52, 0, z], [side * 1.52, 1.95, z], 0.12);
      s.log(
        C.woodLight,
        [side * 0.5, 0, 1.52],
        [side * 0.5, 1.63, 1.52],
        0.095,
      );
      for (let i = 0; i < 11; i++) {
        const z = (i - 5) * 0.34;
        s.log(
          i % 3 ? ochre : "#e7b365",
          [side * 1.83, 1.74, z],
          [0, 2.98, z],
          0.212,
        );
      }
      s.box(red, side * 1.064, 1.19, 1.465, 0.55, 0.88, 0.09);
      s.box(C.dark, side * 0.78, 1.15, -1.44, 0.62, 0.56, 0.09);
      s.box(C.woodLight, side * 0.78, 0.85, -1.5, 0.8, 0.11, 0.18);
      s.box(C.wood, side * 0.78, 1.15, -1.5, 0.07, 0.56, 0.08);
      s.box(ivory, side * 1.064, 1.24, 1.53, 0.22, 0.22, 0.04).rotation.z =
        0.785;
    }
    s.log(C.wood, [0, 3.04, -1.92], [0, 3.04, 1.92], 0.14);
    s.box(red, 0, 1.27, -1.48, 0.58, 1.09, 0.1);
    s.box(ivory, 0, 1.35, -1.55, 0.26, 0.26, 0.04).rotation.z = Math.PI / 4;
    s.log(C.woodLight, [-0.67, 1.64, 1.52], [0.67, 1.64, 1.52], 0.105);
    s.box("#a34c32", 0, 1.48, 1.65, 1.45, 0.14, 0.56).rotation.x = 0.22;
    for (let i = 0; i < 3; i++)
      s.rock("#ada28c", 0, 0.07, 1.55 + i * 0.19, 1.13, 0.14, 0.34, i);
    return s.finish("rival lodge");
  }
  // Open practice court, with a red canopy, twin standards and round targets.
  for (const side of [-1, 1]) {
    for (const z of [-1.62, 0.08])
      s.log(C.wood, [side * 1.58, 0, z], [side * 1.58, 2.72, z], 0.14);
    s.log(
      C.woodLight,
      [side * 1.79, 0.65, -1.6],
      [side * 1.79, 0.65, 1.7],
      0.095,
    );
    s.log(C.wood, [side * 1.79, 0, 1.7], [side * 1.79, 1.12, 1.7], 0.12);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.43;
      s.box(
        i % 2 ? "#963728" : red,
        x,
        2.96,
        -0.8 + side * 0.54,
        0.45,
        0.21,
        1.36,
      ).rotation.x = side * 0.51;
    }
    s.log(C.wood, [side * 0.94, 0, 0.7], [side * 0.94, 1.57, 0.7], 0.094);
    for (let i = 0; i < 3; i++) {
      const d = 1.02 - i * 0.33;
      s.ball(
        [ochre, ivory, red][i],
        side * 0.94,
        1.23,
        0.8 + i * 0.052,
        d,
        d,
        0.17,
        10,
      );
    }
  }
  for (let i = 0; i < 6; i++)
    s.box(
      i % 2 ? C.wood : C.woodLight,
      0,
      0.26 + i * 0.34,
      -1.66,
      3.35,
      0.32,
      0.18,
    );
  for (const x of [-1.52, 1.52])
    s.log(C.wood, [x, 0, -1.77], [x, 2.65, -1.77], 0.14);
  for (const x of [-0.73, 0.73]) {
    s.box(red, x, 1.29, -1.81, 0.76, 1.5, 0.08);
    s.box(ivory, x, 1.47, -1.87, 0.32, 0.32, 0.06).rotation.z = Math.PI / 4;
  }
  s.log(C.wood, [-1.95, 3.34, -0.8], [1.95, 3.34, -0.8], 0.125);
  pennant(s, -1.7, 4.27, -0.8);
  pennant(s, 0.78, 4.27, -0.8);
  return s.finish("rival training yard");
}
