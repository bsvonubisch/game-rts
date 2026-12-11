import { Scene } from "@babylonjs/core/scene";
import { Sculpt, C } from "./clay";

export function createStoneCivic(scene: Scene, kind: number) {
  const s = new Sculpt(scene);
  if (kind === 2) {
    // An open practice ring, not a smaller copy of the storehouse.
    s.ball("#ad9566", 0, 0.035, 0.15, 6.6, 0.12, 6.6, 16);
    for (let i = 0; i < 19; i++) {
      const a = 0.5 + (i * (Math.PI * 2 - 1)) / 18,
        x = Math.sin(a) * 3.25,
        z = Math.cos(a) * 3.25;
      s.log(C.wood, [x, 0.04, z], [x, 1.05 + (i % 3) * 0.07, z], 0.13);
      if (i < 18) {
        const next = a + (Math.PI * 2 - 1) / 18;
        for (const y of [0.4, 0.85])
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(next) * 3.25, y, Math.cos(next) * 3.25],
            0.075,
          );
      }
    }
    for (const x of [-1.4, 0.4]) {
      s.log(C.wood, [x, 0.1, -0.8], [x, 2.05, -0.8], 0.13);
      s.log(C.woodLight, [x - 0.65, 1.4, -0.8], [x + 0.65, 1.4, -0.8], 0.11);
      s.ball(C.straw, x, 1.5, -0.65, 0.85, 1.1, 0.4);
      s.ball(C.cloth, x, 1.5, -0.42, 0.3, 0.4, 0.06);
      s.ball(C.straw, x, 2.16, -0.77, 0.5, 0.5, 0.43);
    }
    // Low single-slope equipment shelter, with visible stone-tipped spears.
    for (const z of [-2.4, 0.5])
      s.log(C.wood, [-2.25, 0, z], [-2.25, 2, z], 0.12);
    for (let i = 0; i < 12; i++)
      s.log(
        i % 3 ? C.straw : C.strawLight,
        [-3.1, 1.3, -2.5 + i * 0.28],
        [-1.85, 2.12, -2.5 + i * 0.28],
        0.15,
      );
    for (let i = 0; i < 4; i++) {
      const x = 1.6 + i * 0.3;
      s.log(C.wood, [x, 0.1, -2], [x, 2.4, -2], 0.04);
      s.rock(C.stone, x, 2.56, -2, 0.2, 0.4, 0.12);
    }
    s.log(C.woodLight, [1.4, 1, -1.9], [2.8, 1, -1.9], 0.1);
    for (const x of [-0.9, 0.9])
      s.log(C.wood, [x, 0, 3.2], [x, 1.8, 3.2], 0.14);
    s.log(C.woodLight, [-1.1, 1.8, 3.2], [1.1, 1.8, 3.2], 0.16);
    s.ball(C.cloth, 0, 1.7, 3.23, 0.7, 0.5, 0.08);
  } else {
    // Tall communal hide pavilion with a stone council seat and standing-stone entrance.
    // Broad brown hide and crossed timber peaks distinguish it from yellow thatched homes.
    s.ball("#ba9c74", 0, 0.12, 0, 6.8, 0.24, 6.1, 16);
    for (const x of [-2.8, 2.8])
      for (const z of [-2.6, 2.4]) s.log(C.wood, [x, 0, z], [x, 2.65, z], 0.21);
    for (const z of [-2.65, 2.45]) {
      s.log(C.wood, [-3.1, 2.3, z], [0.45, 4.55, z], 0.2);
      s.log(C.wood, [3.1, 2.3, z], [-0.45, 4.55, z], 0.2);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 20; i++) {
        const z = -2.9 + i * 0.29;
        s.log(
          i % 4 ? "#b88050" : "#c89762",
          [0, 4.25, z],
          [side * 3.3, 2.32, z],
          0.18,
        );
        if (i % 5 === 0)
          s.log(
            "#e1c097",
            [side * 0.12, 4.25, z],
            [side * 3.35, 2.33, z],
            0.033,
          );
      }
    s.log(C.woodLight, [0, 4.34, -3.15], [0, 4.34, 2.85], 0.17);
    // Visible back wall and meeting benches; the front remains an open pavilion.
    for (let i = 0; i < 11; i++)
      s.log(
        C.wood,
        [-2.6 + i * 0.52, 0.2, -2.45],
        [-2.6 + i * 0.52, 2.5, -2.45],
        0.15,
      );
    for (const x of [-2, 2])
      s.log(C.woodLight, [x, 0.6, -1.8], [x, 0.6, 1.5], 0.26);
    s.rock(C.stone, 0, 0.7, -1.7, 1.9, 1.4, 1.3);
    for (const x of [-1.85, 1.85]) {
      s.rock(C.stone, x, 1.4, 2.8, 0.85, 2.8, 0.8, x + 4);
      s.ball(C.cloth, x, 1.9, 3.15, 0.28, 0.8, 0.07);
    }
    s.ball(C.stone, 0, 3.35, 2.6, 1.2, 1.2, 0.25, 12);
    s.ring(C.straw, 0, 3.35, 2.76, 0.7, 0.08).rotation.x = Math.PI / 2;
  }
  return s.finish(
    kind === 2 ? "Stone training ring" : "Stone government pavilion",
  );
}
