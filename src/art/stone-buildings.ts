import { roofs } from "./roof-colors";
import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
export function createStoneBuilding(scene: Scene, kind: number) {
  const s = new Sculpt(scene);
  if (kind === 0) {
    s.ball(C.wall, 0, 1.3, 0, 4.55, 2.7, 4.55, 16);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = Math.sin(a) * 2.18,
        z = Math.cos(a) * 2.18;
      if (Math.abs(x) > 0.65 || z < 0) {
        s.log(C.wood, [x, 0.25, z], [x, 2.55, z], 0.13);
        for (const y of [0.5, 0.79, 1.05]) {
          const b = a + 0.39;
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(b) * 2.18, y, Math.cos(b) * 2.18],
            0.075,
          );
        }
      }
      s.rock(
        C.stone,
        Math.sin(a) * 2.4,
        0.15,
        Math.cos(a) * 2.4,
        0.48,
        0.36,
        0.45,
        i,
      );
    }
    s.box(C.dark, 0, 1.13, 2.22, 1.18, 2.05, 0.14);
    for (const x of [-0.68, 0.68])
      s.log(C.wood, [x, 0.12, 2.29], [x, 2.3, 2.29], 0.17);
    s.log(C.woodLight, [-0.76, 2.28, 2.29], [0.76, 2.28, 2.29], 0.2);
    // Three overlapping rings of rounded thatch bundles; readable scalloped eaves.
    for (let row = 0; row < 3; row++) {
      const rb = 2.72 - row * 0.67,
        rt = rb - 0.9,
        yb = 2.45 + row * 0.64,
        yt = yb + 0.95,
        n = 40 - row * 8;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.45 * (row % 2)) * Math.PI * 2) / n;
        s.log(
          roofs.home[i % 3 ? 1 : 2],
          [Math.sin(a) * rb, yb + 0.035 * Math.sin(i * 3), Math.cos(a) * rb],
          [Math.sin(a) * rt, yt, Math.cos(a) * rt],
          0.16,
        );
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      s.log(
        C.woodLight,
        [Math.sin(a) * 0.23, 4.15, Math.cos(a) * 0.23],
        [Math.sin(a) * 0.3, 4.55 + (i % 2) * 0.1, Math.cos(a) * 0.3],
        0.1,
      );
    }
    s.ring(C.straw, 0, 4.21, 0, 0.68, 0.1);

    // A hide flap and woven windbreak make this a dwelling, not a storage shed.
    s.box(C.leather, 0.95, 1.15, 2.1, 0.38, 1.55, 0.12).rotation.z = -0.1;
    for (let i = 0; i < 5; i++)
      s.log(
        C.woodLight,
        [-2.3, 0.3 + i * 0.2, 0.2],
        [-2.3, 0.3 + i * 0.2, 1.5],
        0.045,
      );
  } else {
    // Raised reed granary: barrel-vault bundles, exposed stilts and an open loading deck.
    for (const x of [-2.7, 0, 2.7])
      for (const z of [-2.3, 1.9]) {
        if (x === 0 && z > 0) continue;
        s.log(C.wood, [x, 0, z], [x, 2.7, z], 0.18);
        s.rock(C.stone, x, 0.12, z, 0.7, 0.25, 0.6);
      }
    for (let i = 0; i < 18; i++)
      s.log(
        C.woodLight,
        [-3, 0.5, -2.5 + i * 0.32],
        [3, 0.5, -2.5 + i * 0.32],
        0.13,
      );
    for (const side of [-1, 1]) {
      for (let i = 0; i < 10; i++)
        s.log(
          i % 2 ? C.woodLight : C.wood,
          [side * 2.85, 0.75 + i * 0.19, -2.4],
          [side * 2.85, 0.75 + i * 0.19, 2],
          0.085,
        );
    }
    // Close the loading end with wattle panels and leave the steps clear.
    for (const side of [-1, 1]) {
      const jamb = side * 0.93;
      s.box(C.wall, side * 1.86, 1.56, 1.9, 1.88, 1.92, 0.19);
      for (const y of [0.74, 1.02, 2.26])
        s.log(C.woodLight, [jamb, y, 2], [side * 2.7, y, 2], 0.07);
      s.log(C.wood, [jamb, 0.6, 2.01], [jamb, 2.5, 2.01], 0.13);
      for (const y of [0.85, 2.17, 2.26])
        s.ring(C.straw, jamb, y, 2.01, 0.29, 0.05);
    }
    s.box(C.dark, 0, 1.52, 1.79, 1.9, 1.9, 0.14);
    s.log(C.leather, [-2.85, 2.45, 2], [2.85, 2.45, 2], 0.14);
    for (let i = 0; i < 10; i++)
      s.log(
        C.woodLight,
        [-2.8, 0.75 + i * 0.19, -2.35],
        [2.8, 0.75 + i * 0.19, -2.35],
        0.085,
      );
    for (let row = 0; row < 17; row++)
      for (let arc = 0; arc < 8; arc++) {
        const a = (Math.PI * arc) / 8,
          b = (Math.PI * (arc + 1)) / 8,
          z = -2.7 + row * 0.33;
        s.log(
          roofs.production[row % 4 ? 1 : 2],
          [Math.cos(a) * 3.15, 2.35 + Math.sin(a) * 1.6, z],
          [Math.cos(b) * 3.15, 2.35 + Math.sin(b) * 1.6, z],
          0.17,
        );
      }
    for (const z of [-2.55, 2.4])
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 8,
          b = (Math.PI * (i + 1)) / 8;
        s.log(
          C.leather,
          [Math.cos(a) * 3.2, 2.4 + Math.sin(a) * 1.6, z],
          [Math.cos(b) * 3.2, 2.4 + Math.sin(b) * 1.6, z],
          0.045,
        );
      }
    // Shorten the timber courses as the barrel vault curves inwards.
    for (const z of [-2.35, 1.9]) {
      for (let i = 0; i < 8; i++) {
        const y = 2.49 + i * 0.19;
        const radius = Math.min(
          2.84,
          3.15 * Math.sqrt(1 - ((y - 2.35) / 1.6) ** 2),
        );
        s.box(i % 2 ? C.woodLight : C.wood, 0, y, z, 2 * radius, 0.2, 0.18);
      }
    }
    // A small ear of grain above the door identifies the storehouse.
    s.ball(C.leather, 0, 3.12, 2, 1.08, 1.08, 0.18);
    s.log(C.strawLight, [0, 2.77, 2.12], [0, 3.46, 2.12], 0.036);
    for (const side of [-1, 1])
      for (const y of [2.91, 3.12])
        s.log(
          C.strawLight,
          [side * 0.04, y, 2.12],
          [side * 0.21, y + 0.16, 2.12],
          0.068,
        );
    for (let i = 0; i < 4; i++)
      s.log(
        C.woodLight,
        [-0.95, 0.12 + i * 0.12, 3.55 - i * 0.22],
        [0.95, 0.12 + i * 0.12, 3.55 - i * 0.22],
        0.13,
      );
    for (const x of [-2.1, 2.1]) {
      s.ball(C.straw, x, 1.05, 2.65, 0.95, 1, 0.85, 6);
      for (let i = 0; i < 5; i++)
        s.ring(C.wood, x, 0.7 + i * 0.16, 2.65, 0.87, 0.045);
      s.ball(C.dark, x, 1.5, 2.65, 0.5, 0.04, 0.5, 6);
    }
  }
  return s.finish(
    kind === 0 ? "Stone wattle roundhouse" : "Stone raised reed granary",
  );
}
