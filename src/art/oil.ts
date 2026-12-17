import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Sculpt } from "./clay";

const iron = "#394953",
  hazard = "#e8aa3b",
  enamel = "#d7d0ac",
  rust = "#ae5335",
  pipe = "#839295";
function derrick(s: Sculpt, x: number, z: number, y: number, h: number) {
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      s.log(
        iron,
        [x + 1.22 * a, y, z + 1.22 * b],
        [x + 0.34 * a, y + h, z + 0.34 * b],
        0.11,
      );
      for (let i = 0; i < 4; i++) {
        const left = 1.22 - 0.22 * i,
          right = left - 0.22;
        const low = y + h * 0.25 * i,
          high = low + h * 0.25;
        s.log(
          i === 3 ? rust : pipe,
          [x + left * a, low, z + left * b],
          [x + right * a, high, z - right * b],
          0.065,
        );
        s.log(
          iron,
          [x + left * a, low, z + left * b],
          [x + left * a, low, z - left * b],
          0.075,
        );
      }
    }
  s.log(iron, [x, y, z], [x, y + h, z], 0.15);
  s.box(hazard, x, y + h, z, 1.35, 0.27, 1.38);
  s.box(rust, x, y + h + 0.32, z, 0.48, 0.42, 0.6);
  s.ball("#fcce79", x, y + h + 0.62, z, 0.25, 0.3, 0.25);
}
export function oilWell(scene: Scene, team?: string) {
  const s = new Sculpt(scene, team);
  s.box(iron, -1.45, 0.14, -1, 3.55, 0.28, 3.7);
  derrick(s, -1.45, -1, 0.29, 5.4);
  for (const x of [1.12, 2.77]) {
    s.log(enamel, [x, 0.79, -2], [x, 2.36, -2], 0.76);
    for (const y of [0.7, 2.2])
      s.log(rust, [x, y, -2], [x, y + 0.12, -2], 0.797);
    s.log(pipe, [x, 2.78, -2], [x, 3.18, -2], 0.19);
    s.log(pipe, [x, 0.56, -1.4], [x, 0.56, 1.3], 0.14);
  }
  s.box(enamel, 1.97, 0.85, 1.84, 3.45, 1.7, 2.42);
  s.box(iron, 1.89, 1, 3.08, 0.98, 1.94, 0.08);
  s.box(s.team, 3, 1.05, 3.1, 0.74, 0.57, 0.1);
  s.box("#536d53", 1.97, 1.97, 1.84, 3.74, 0.35, 2.75).rotation.x = 0.075;
  for (const x of [-3, -2.16, -1.32]) {
    s.log(rust, [x, 0.42, 2.1], [x, 0.98, 2.1], 0.39);
    s.log(hazard, [x, 0.65, 2.1], [x, 0.68, 2.1], 0.4);
  }
  s.log(iron, [-1.45, 0.5, -1], [2, 0.5, -1], 0.17);
  return s.finish("Petroleum well");
}
export function rigDetails(scene: Scene, shell: TransformNode) {
  const rig = new Sculpt(scene);
  rig.box(iron, 0, 0.81, -16, 6.6, 0.47, 6.6);
  rig.box(hazard, 0, 1.08, -16, 6.68, 0.17, 6.68);
  for (const x of [-2.7, 2.7])
    for (const z of [-18.7, -13.3]) {
      rig.log(iron, [x, -2, z], [x, 1, z], 0.48);
      rig.log(rust, [x, 0.1, z], [x, 0.39, z], 0.5);
    }
  derrick(rig, 0, -16, 1.19, 7.3);
  rig.box(enamel, 2.13, 2.02, -17, 1.76, 1.7, 3.58);
  rig.box(rust, 2.13, 2.94, -17, 1.9, 0.25, 3.72);
  for (const z of [-17.8, -16.9, -16])
    rig.box(iron, 3.03, 2.3, z, 0.1, 0.51, 0.55);
  for (const side of [-1, 1]) {
    rig.log(pipe, [side * 0.29, 0.44, -3], [side * 0.29, 0.55, -13], 0.2);
    for (let i = 0; i < 7; i++) {
      rig.log(
        hazard,
        [side * 3.19, 1.16, -19 + i],
        [side * 3.19, 1.74, -19 + i],
        0.05,
      );
    }
    rig.log(hazard, [side * 3.19, 1.74, -19], [side * 3.19, 1.74, -13], 0.06);
  }
  const deck = rig.finish("Offshore oil platform");
  deck.parent = shell;
  const patch = new Sculpt(scene);
  for (let i = 0; i < 11; i++) {
    const x = -1.24 + Math.sin(i * 2.4) * 1.58,
      z = 1.69 + Math.cos(i * 2.4) * 1.6;
    patch.ball(i % 4 ? "#282633" : "#3f384a", x, 0.15, z, 2.25, 0.25, 1.42, 6);
  }
  const leak = patch.finish("Oil spill");
  leak.parent = shell;
  return { deck, leak };
}
