import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
import { tiledRoof } from "./iron-buildings";
export function createStable(scene: Scene, age: number) {
  const s = new Sculpt(scene),
    wall = age === 0 ? C.wood : age === 1 ? "#d7ad75" : "#d6c6a5";
  // Open-front paired stalls, paddock and a horse-head sign distinguish the stable.
  s.box(wall, 0, 1.2, -2.6, 6.2, 2.4, 0.35);
  for (const x of [-3, 0, 3]) s.box(wall, x, 1.2, -1.15, 0.2, 2.4, 3);
  if (age >= 2) tiledRoof(s, 0, -1.25, 7, 4, 2.65, 1);
  else if (age === 1) {
    s.box("#c78c56", 0, 2.6, -1.2, 6.8, 0.32, 3.8);
    for (const x of [-3.3, 3.3])
      s.log("#e8bb73", [x, 2.85, -3.1], [x, 2.85, 0.7], 0.16);
  } else
    for (const side of [-1, 1])
      for (let i = 0; i < 18; i++)
        s.log(
          i % 3 ? C.straw : C.strawLight,
          [0, 3.65, -3.2 + i * 0.23],
          [side * 3.4, 2.55, -3.2 + i * 0.23],
          0.15,
        );
  for (const x of [-3.3, 3.3]) {
    for (const z of [0, 1.6, 3.2])
      s.log(C.wood, [x, 0.05, z], [x, 1.25, z], 0.13);
    for (const y of [0.45, 1])
      s.log(C.woodLight, [x, y, 0], [x, y, 3.2], 0.095);
  }
  for (const x of [-1.6, 1.6]) {
    s.box(C.wood, x, 0.4, 0.3, 1.6, 0.65, 0.55);
    s.ball(C.straw, x, 0.74, 0.3, 1.3, 0.3, 0.4);
  }
  s.log(C.wood, [0, 2.5, 0.7], [0, 3.2, 0.7], 0.08);
  s.box(C.woodLight, 0, 2.7, 0.76, 1.05, 0.7, 0.13);
  s.ball(C.dark, 0, 2.72, 0.86, 0.34, 0.48, 0.06);
  s.ball(C.dark, 0.16, 2.8, 0.86, 0.4, 0.22, 0.06);
  if (age >= 2) {
    // Wheelwright's rack at the rear identifies the chariot workshop.
    for (const x of [-2.8, 2.8]) {
      const wheel = s.ring("#646d6a", x, 1.2, -2.9, 1.65, 0.16);
      wheel.rotation.x = Math.PI / 2;
      for (const a of [0, Math.PI / 3, -Math.PI / 3])
        s.log(
          C.woodLight,
          [x - Math.cos(a) * 0.7, 1.2 - Math.sin(a) * 0.7, -3],
          [x + Math.cos(a) * 0.7, 1.2 + Math.sin(a) * 0.7, -3],
          0.055,
        );
    }
  }
  return s.finish(
    [
      "Stone timber stable",
      "Bronze armored cavalry stable",
      "Iron chariot workshop",
    ][age],
  );
}
