import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
export function bridgeDeck(x: number) {
  return 0.48 + 0.26 * Math.cos((Math.min(6, Math.abs(x)) * Math.PI) / 12);
}
export function createClayBridge(scene: Scene, age = 0) {
  const s = new Sculpt(scene);
  if (age >= 2) {
    for (let i = 0; i < 16; i++) {
      const x = -5.7 + i * 0.76,
        y = bridgeDeck(x);
      s.box(i % 2 ? "#aaa699" : "#b8b2a1", x, y - 0.08, 0, 0.78, 0.32, 5);
      for (const z of [-2.4, 2.4]) {
        s.rock("#aaa699", x, y + 0.33, z, 0.78, 0.85, 0.45, i);
        s.log(
          "#c5bca8",
          [x - 0.38, y + 0.78, z],
          [x + 0.38, y + 0.78, z],
          0.17,
        );
      }
    }
    for (const x of [-5.2, 5.2])
      for (const z of [-2.2, 2.2])
        s.rock("#969b91", x, -0.02, z, 1.35, 1.1, 0.8, x);
    return s.finish("Iron stone bridge");
  }
  for (let i = 0; i < 27; i++) {
    const x = -5.85 + i * 0.45,
      y = bridgeDeck(x);
    s.log(i % 3 ? C.woodLight : C.wood, [x, y, -2.5], [x, y, 2.5], 0.23);
  }
  for (const z of [-2.57, 2.57]) {
    for (let i = 0; i < 5; i++) {
      const x = -5.6 + i * 2.8,
        y = bridgeDeck(x);
      s.log(C.wood, [x, -0.55, z], [x, y + 1.05, z], 0.13);
      s.ring(age ? "#b47b3d" : C.straw, x, y + 0.8, z, 0.29, 0.05);
      s.ring(C.straw, x, y + 0.68, z, 0.29, 0.05);
    }
    for (let i = 0; i < 20; i++) {
      const x = -5.6 + i * 0.56,
        next = x + 0.56;
      for (const h of [0.48, 0.91])
        s.log(
          C.woodLight,
          [x, bridgeDeck(x) + h, z],
          [next, bridgeDeck(next) + h, z],
          0.065,
        );
    }
    for (let i = 0; i < 12; i++) {
      const x = -5.5 + i;
      s.log(
        C.wood,
        [x, bridgeDeck(x) - 0.27, z],
        [x + 1, bridgeDeck(x + 1) - 0.27, z],
        0.15,
      );
    }
  }
  for (const x of [-5.7, 5.7])
    for (const z of [-2.4, 2.4])
      s.rock(C.stone, x, 0.13, z, 1.1, 0.7, 1.1, x + z);
  return s.finish("clay timber bridge");
}
