import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { WorkplaceModel } from "./workplaces";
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
  // A timber-and-iron walking beam works the front of the drill pad.
  s.box(iron, -1.77, 0.16, 2.1, 3.98, 0.28, 1.98);
  for (const z of [1.52, 2.68]) {
    for (const x of [-2.46, -1.1])
      s.log(iron, [x, 0.28, z], [-1.79, 2.48, z], 0.11);
    s.log(enamel, [-2.2, 1.13, z], [-1.38, 1.13, z], 0.065);
  }
  s.log(rust, [-1.79, 2.48, 1.36], [-1.79, 2.48, 2.84], 0.22);
  s.log(pipe, [-3.4, 0.32, 2.1], [-3.4, 1.06, 2.1], 0.2);
  s.log(rust, [-3.4, 0.45, 2.1], [-3.4, 0.55, 2.1], 0.34);
  s.box(iron, -0.55, 0.65, 2.1, 0.98, 0.79, 1.1);
  s.log(pipe, [-0.55, 1.05, 1.38], [-0.55, 1.05, 2.82], 0.18);
  for (const x of [-3.55, -2.62, -1.69, -0.76])
    s.box(hazard, x, 0.19, 3.1, 0.42, 0.18, 0.04).rotation.z = 0.21;
  s.log(iron, [-1.45, 0.5, -1], [2, 0.5, -1], 0.17);
  return s.finish("Petroleum well");
}
export function createDrill(scene: Scene, age: number): WorkplaceModel {
  const s = new Sculpt(scene);
  const beamColor = age === 5 ? rust : hazard;
  s.box(beamColor, -0.05, 0, 0, 3.06, 0.32, 0.57);
  s.box(iron, -0.05, 0.17, 0, 3.13, 0.09, 0.63);
  s.box(beamColor, -1.54, -0.06, 0, 0.4, 1.09, 0.65);
  s.box(iron, -1.75, -0.08, 0, 0.09, 0.87, 0.67);
  for (const side of [-1, 1]) {
    s.box(enamel, -1.54, 0.12, side * 0.334, 0.4, 0.14, 0.038);
    s.ball(enamel, 0, 0, side * 0.77, 0.24, 0.24, 0.12);
  }
  const beam = s.finish("Drill walking beam");
  beam.position.set(-1.79, 2.48, 2.1);
  for (const side of [-1, 1]) {
    s.log(iron, [0, 0, 0.61 * side], [0, 0, 0.7 * side], 0.44);
    s.box(beamColor, -0.19, 0, 0.73 * side, 0.55, 0.73, 0.11);
    s.ball(enamel, 0.38, 0, 0.76 * side, 0.2, 0.2, 0.18);
  }
  const crank = s.finish("Drill flywheels");
  crank.position.set(-0.55, 1.05, 2.1);
  for (const side of [-1, 1]) s.box(pipe, 0, 0, 0.81 * side, 0.094, 1, 0.11);
  const link = s.finish("Connecting arms");
  s.box(enamel, 0, 0, 0, 0.11, 1, 0.11);
  const piston = s.finish("Pump rod");
  const parts = [beam, crank, link, piston];
  // Fixed pivot and circular crank. Fit the arms to the endpoints on
  // every stroke so they never separate, even at the travel limits.
  function animate(time: number) {
    const phase = time * (age === 5 ? 2.45 : 3.1);
    const x = -0.55 + 0.38 * Math.cos(phase),
      y = 1.05 + 0.38 * Math.sin(phase);
    const dx = x + 1.79,
      dy = y - 2.48,
      r = Math.hypot(dx, dy);
    const length = 1.24,
      rod = 1.48;
    const angle =
      Math.atan2(dy, dx) +
      Math.acos(
        Math.max(
          -1,
          Math.min(1, (r * r + length * length - rod * rod) / (2 * r * length)),
        ),
      );
    beam.rotation.z = angle;
    crank.rotation.z = phase;
    const topX = -1.79 + length * Math.cos(angle),
      topY = 2.48 + length * Math.sin(angle);
    link.position.set((x + topX) / 2, (y + topY) / 2, 2.1);
    link.rotation.z = Math.atan2(x - topX, topY - y);
    link.scaling.y = rod;
    const base = 2.48 - 1.6 * Math.sin(angle) - 0.4;
    piston.scaling.y = base - 0.72;
    piston.position.set(-3.4, (base + 0.72) / 2, 2.1);
  }
  animate(0);
  return { model: oilWell(scene), parts, update() {}, animate };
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
