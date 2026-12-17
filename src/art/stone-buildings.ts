import { roofs } from "./roof-colors";
import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
export function createStoneBuilding(scene: Scene, kind: number, team?: string) {
  const s = new Sculpt(scene, team);
  if (kind === 0) roundhouse(s);
  else granary(s);
  return s.finish(
    kind === 0 ? "Stone wattle roundhouse" : "Stone raised reed granary",
  );
}
function roundhouse(s: Sculpt) {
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
    if (i !== 0)
      s.ball(
        i % 3 ? C.stone : "#ad9275",
        Math.sin(a) * 2.39,
        0.14,
        Math.cos(a) * 2.39,
        0.52,
        0.33,
        0.41,
        4,
      ).rotation.y = a;
  }
  // A pair of small vents under the rear eaves, between the uprights.
  for (const side of [-1, 1]) {
    const yaw = (side * Math.PI * 3) / 16;
    const px = -Math.sin(yaw),
      pz = -Math.cos(yaw);
    s.box(C.dark, px * 2.248, 1.52, pz * 2.248, 0.52, 0.52, 0.065).rotation.y =
      yaw;
    for (const y of [1.32, 1.51, 1.7])
      s.box(C.woodLight, px * 2.3, y, pz * 2.3, 0.58, 0.087, 0.08).rotation.y =
        yaw;
    s.box(s.team, px * 2.324, 1.84, pz * 2.324, 0.65, 0.16, 0.12).rotation.y =
      yaw;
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
      [Math.sin(a) * 0.4, 4.94 + (i % 2) * 0.1, Math.cos(a) * 0.4],
      0.1,
    );
  }
  s.ring(C.leather, 0, 4.84, 0, 0.89, 0.1, 12);

  // A tied reed hood projects past the thatch and leaves room to walk in.
  for (const side of [-1, 1]) {
    const x = side * 0.79;
    s.log(C.wood, [x, 0.06, 2.77], [x, 2.18, 2.77], 0.085);
    s.log(C.woodLight, [x, 2.17, 2.78], [x, 2.5, 2.16], 0.079);
    s.ring(C.strawLight, x, 2.06, 2.77, 0.18, 0.049, 8);
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.176;
    s.log(
      Math.abs(i) === 4 ? s.team : roofs.home[i % 2 ? 1 : 2],
      [x, 2.19, 2.99],
      [x, 2.72, 2.36],
      0.105,
    );
  }
  s.log(C.leather, [-0.93, 2.12, 2.94], [0.93, 2.12, 2.94], 0.066);
  // Gather the thatch below the smoke opening. A second, finer binding
  // separates the crown from the skirt without changing the roof color.
  s.ring(s.team, 0, 4.23, 0, 2.26, 0.14);
  s.ring(C.strawLight, 0, 4.11, 0, 2.54, 0.07);
  s.box("#bd8555", 0, 0.045, 2.87, 1.24, 0.1, 0.96);
  for (const x of [-0.42, 0.42])
    s.box(s.team, x, 0.104, 2.86, 0.095, 0.023, 0.8);
  // Split firewood behind a woven screen, with a cooking pot beside it.
  for (const z of [0.2, 1.48])
    s.log(C.wood, [-2.38, 0.05, z], [-2.38, 1.26, z], 0.085);
  for (let i = 0; i < 5; i++)
    s.log(
      i % 2 ? C.leather : C.woodLight,
      [-2.38, 0.26 + i * 0.193, 0.13],
      [-2.38, 0.26 + i * 0.193, 1.55],
      0.066,
    );
  for (let i = 0; i < 3; i++) {
    const x = -2.56 - (i === 1 ? 0.26 : i === 2 ? 0.11 : 0),
      y = i === 2 ? 0.46 : 0.17;
    s.log(C.wood, [x, y, 0.27], [x, y, 1.42 + 0.08 * i], 0.156);
    s.ball(C.woodLight, x, y, 1.569 + 0.08 * i, 0.23, 0.23, 0.04, 4);
  }
  s.ball("#b35535", 1.56, 0.36, 2.16, 0.83, 0.8, 0.83, 6);
  s.ring(C.leather, 1.56, 0.71, 2.16, 0.51, 0.085, 10);
  s.ball(C.dark, 1.56, 0.73, 2.16, 0.46, 0.05, 0.46, 4);
  s.ring(C.straw, 1.56, 0.48, 2.16, 0.79, 0.06, 10);
}
function granary(s: Sculpt) {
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
      s.ring(C.straw, jamb, y, 2.01, 0.29, 0.05, 8);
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
  // From the settlement side the drying racks identify the granary.
  for (const side of [-1, 1]) {
    const x = side * 1.35;
    s.log(C.leather, [x - 1.11, 2.14, -2.49], [x + 1.11, 2.14, -2.49], 0.076);
    for (const offset of [-0.6, 0, 0.6]) {
      const mid = x + offset;
      for (const d of [-1, 1])
        s.log(
          d < 0 ? C.straw : C.strawLight,
          [mid + d * 0.05, 2.08, -2.55],
          [mid + d * 0.132, 1.25, -2.64],
          0.113,
        );
      s.box(s.team, mid, 1.82, -2.68, 0.434, 0.183, 0.105);
    }
    s.log(
      C.wood,
      [side * 0.22, 0.68, -2.48],
      [side * 2.58, 0.68, -2.48],
      0.094,
    );
  }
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
  // Lash the reed vault at the edges and over the midspan.
  for (const z of [-2.37, -0.06, 2.25])
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 8,
        b = (Math.PI * (i + 1)) / 8;
      s.log(
        z < -0.5 || z > 0.5 ? C.leather : s.team,
        [Math.cos(a) * 3.31, 2.38 + Math.sin(a) * 1.76, z],
        [Math.cos(b) * 3.31, 2.38 + Math.sin(b) * 1.76, z],
        0.07,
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
  // Team-colored woven panels flank a raised grain seal.
  for (const side of [-1, 1]) {
    const x = side * 1.72;
    s.box(s.team, x, 1.79, 2.064, 0.69, 0.97, 0.072);
    s.box(C.strawLight, x, 1.48, 2.11, 0.7, 0.07, 0.048);
    s.box(C.wall, x, 1.89, 2.11, 0.28, 0.28, 0.053).rotation.z = Math.PI / 4;
    s.log(C.leather, [x - 0.41, 2.24, 2.12], [x + 0.41, 2.24, 2.12], 0.06);
  }
  // A small ear of grain above the door identifies the storehouse.
  for (const x of [-0.32, 0.32])
    s.log(C.wood, [x, 3.31, 1.98], [x, 3.31, 2.52], 0.075);
  s.ball(C.leather, 0, 3.04, 2.5, 1.08, 1.08, 0.18);
  s.log(C.strawLight, [0, 2.69, 2.62], [0, 3.38, 2.62], 0.036);
  for (const side of [-1, 1])
    for (const y of [2.83, 3.04])
      s.log(
        C.strawLight,
        [side * 0.04, y, 2.62],
        [side * 0.21, y + 0.16, 2.62],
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
      s.ring(
        i === 2 ? s.team : C.wood,
        x,
        0.75 + i * 0.15,
        2.65,
        i === 0 || i === 4 ? 0.76 : 0.91,
        i === 2 ? 0.09 : 0.048,
        12,
      );
    s.ring(C.leather, x, 1.5, 2.65, 0.55, 0.09, 12);
    s.ball(C.dark, x, 1.5, 2.65, 0.5, 0.04, 0.5, 6);
    if (x > 0)
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI) / 3,
          radius = i === 6 ? 0 : 0.17;
        s.ball(
          i % 2 ? C.strawLight : "#f6d692",
          x + Math.cos(a) * radius,
          i === 6 ? 1.63 : 1.55,
          2.65 + Math.sin(a) * radius,
          0.18,
          0.19,
          0.18,
          2,
        );
      }
  }
}
