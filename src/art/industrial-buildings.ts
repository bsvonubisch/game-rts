import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Sculpt } from "./clay";
import { pitchedRoof } from "./medieval-buildings";
import { bastionDeck } from "./gunpowder-buildings";
import { roofColors } from "./roof-colors";
import { INDUSTRIAL_BUILDINGS } from "../game/ages";

const iron = "#34434a",
  brass = "#dfaa55",
  cream = "#f4dcaf",
  brick = "#b26046",
  glass = "#89b1b3",
  sides = [-1, 1];
export function industrialFlue(kind: number) {
  if (kind === 0) return new Vector3(1.59, 5.9, -1.15);
  if ([12, 17, 18, 22, 25, 26].includes(kind))
    return new Vector3(-2.39, kind === 18 ? 7.8 : 6.4, -1.91);
}
function lamp(s: Sculpt, x: number, z: number) {
  s.box(iron, x, 1.28, z, 0.16, 2.52, 0.16);
  s.box(iron, x, 0.23, z, 0.41, 0.5, 0.41);
  s.box(brass, x, 2.44, z, 0.55, 0.13, 0.55);
  s.box("#ffea93", x, 2.76, z, 0.42, 0.58, 0.42);
  s.ball(iron, x, 3.09, z, 0.77, 0.35, 0.77, 6);
  s.ball(brass, x, 3.32, z, 0.16, 0.22, 0.16, 6);
}
function ornament(s: Sculpt, k: number) {
  if (k === 19) return lamp(s, 0, 0);
  if (k === 20) {
    s.ball("#b7a089", 0, 0.28, 0, 2, 0.61, 2, 12);
    s.ball("#65afbf", 0, 0.48, 0, 1.72, 0.23, 1.72, 12);
    s.box(iron, 0, 0.92, 0, 0.31, 1, 0.31);
    s.ball("#769489", 0, 1.3, 0, 1.2, 0.37, 1.2, 10);
    s.ball(brass, 0, 1.65, 0, 0.42, 0.61, 0.42, 8);
    for (const d of sides)
      s.log(glass, [d * 0.51, 1.32, 0], [d * 0.63, 0.53, 0], 0.05);
  } else {
    for (const d of sides) s.box(iron, d * 0.7, 0.35, 0, 0.13, 0.72, 0.69);
    for (let i = 0; i < 3; i++)
      s.box("#a25d35", 0, 0.63, i * 0.24 - 0.24, 1.96, 0.14, 0.21);
    s.box("#a25d35", 0, 1.01, -0.31, 1.96, 0.56, 0.14);
  }
}
// Industrial sites share cast iron windows, striped flues and glazed roof lights.
export function industrialBuilding(scene: Scene, k: number) {
  const s = new Sculpt(scene),
    colors = roofColors(k),
    name = INDUSTRIAL_BUILDINGS[k];
  if (k >= 19 && k <= 21) {
    ornament(s, k);
    return s.finish(name);
  }
  const guard = k === 5 || k === 13,
    home = k === 0 || k === 25,
    civic = k === 4 || k === 15,
    works = [6, 12, 17, 18, 22, 26, 27, 28].includes(k);
  const w = k === 0 ? 4.7 : k === 5 ? 4.35 : 6.4,
    d = k === 0 ? 4.28 : k === 5 ? 4.35 : k === 2 ? 3.7 : 5.25;
  const h = guard
    ? bastionDeck(k === 13)
    : k === 25
      ? 6
      : home || civic
        ? 4.3
        : 3.55;
  const z = k === 2 ? -1.49 : 0,
    front = z + d / 2,
    body =
      civic || k === 9
        ? "#dbbe92"
        : guard
          ? "#867c70"
          : k === 17
            ? "#89766a"
            : brick;
  s.box(body, 0, h / 2, z, w, h, d);
  for (const y of [0.23, h - 0.25])
    s.box(cream, 0, y, z, w + 0.14, 0.26, d + 0.14);
  for (const a of sides) {
    for (const b of sides)
      s.box(iron, a * w * 0.489, h / 2, z + b * d * 0.486, 0.17, h, 0.17);
    for (let i = -1; i <= 1; i++) {
      const p = z + i * d * 0.29;
      s.box(iron, (a * w) / 2, h * 0.54, p, 0.13, 1.61, 0.91);
      s.box(glass, a * (w / 2 + 0.065), h * 0.54, p, 0.08, 1.39, 0.76);
      s.box(iron, a * (w / 2 + 0.12), h * 0.54, p, 0.05, 0.1, 0.79);
    }
    for (const sign of sides) {
      const x = a * w * 0.337,
        f = z + (sign * d) / 2;
      for (let y = 1.28; y < h - 0.64; y += 1.79) {
        s.box(iron, x, y, f, 0.93, 1.25, 0.18);
        s.box(glass, x, y, f + 0.09 * sign, 0.74, 1.04, 0.08);
        s.box(cream, x, y - 0.66, f, 1.13, 0.14, 0.38);
        s.box(iron, x, y, f + 0.15 * sign, 0.08, 1.17, 0.06);
        s.box(iron, x, y + 0.08, f + 0.15 * sign, 0.76, 0.08, 0.07);
      }
    }
  }
  const door = works || k === 1 ? 2.36 : 1.41;
  s.box(iron, 0, 1.06, front, door, 2.21, 0.2);
  s.box(colors[0], 0, 2.26, front + 0.16, door + 0.38, 0.19, 0.68);
  for (const a of sides)
    s.box(cream, a * (door / 2 + 0.08), 1.05, front, 0.18, 2.15, 0.22);
  if (guard) {
    s.box(colors[0], 0, h - 0.3, z, w + 0.51, 0.45, d + 0.51);
    s.box("#938876", 0, h - 0.065, z, w + 0.55, 0.13, d + 0.55);
    for (const a of sides) {
      s.box(colors[1], 0, h + 0.29, a * (d / 2 + 0.21), w + 0.56, 0.61, 0.22);
      s.box(colors[1], a * (w / 2 + 0.21), h + 0.29, 0, 0.22, 0.61, d + 0.56);
      for (const b of sides)
        s.box(iron, (a * w) / 2, h + 0.48, (b * d) / 2, 0.67, 1, 0.67);
    }
  } else {
    const bays = works ? (k === 22 ? 3 : 2) : 1;
    for (let i = 0; i < bays; i++) {
      const x = ((i - (bays - 1) / 2) * w) / bays;
      pitchedRoof(
        s,
        x,
        h,
        z,
        w / bays + 0.4,
        d + 0.45,
        bays > 1 ? 0.72 : 1.16,
        colors,
      );
      if (works)
        s.box(glass, x + 0.41, h + 0.62, z, 0.59, 0.13, d - 0.36).rotation.z =
          -0.42;
    }
  }
  if (home) {
    for (let y = 2.2; y < h - 1; y += 1.8) {
      s.box(iron, 0, y + 0.61, front, 1.07, 1.42, 0.19);
      s.box(cream, 0, y, front + 0.43, 3.55, 0.18, 0.99);
      s.box(iron, 0, y + 0.69, front + 0.89, 3.52, 0.11, 0.08);
      for (let i = -5; i <= 5; i++)
        s.box(iron, i * 0.34, y + 0.35, front + 0.89, 0.055, 0.7, 0.07);
    }
  } else if (civic) {
    if (k === 4) {
      s.box(brick, 0, 5.39, front - 0.59, 2.04, 3.06, 1.9);
      pitchedRoof(s, 0, 6.93, front - 0.59, 2.47, 2.42, 1.02, colors);
      const f = front + 0.41;
      s.ball(iron, 0, 5.74, f, 1.79, 1.79, 0.24, 16);
      s.ball(cream, 0, 5.74, f + 0.08, 1.58, 1.58, 0.2, 16);
      s.log(iron, [0, 5.74, f + 0.2], [0.44, 6.07, f + 0.2], 0.067);
      s.log(iron, [0, 5.74, f + 0.2], [-0.29, 5.97, f + 0.2], 0.07);
    } else {
      s.ball(colors[2], 0, 5.23, 0, 3.4, 2.97, 3.4, 14);
      s.ball(brass, 0, 6.86, 0, 0.5, 0.64, 0.5);
    }
    for (const a of sides) lamp(s, a * 2.7, 3.28);
  } else if (k === 9) {
    for (const r of [0, Math.PI / 2])
      s.box(cream, 0, 3.71, front + 0.39, 0.41, 1.54, 0.18).rotation.z = r;
  } else if (k === 2) {
    for (const a of sides) {
      s.box(iron, a * 3.17, 0.79, 1.8, 0.17, 1.61, 3.61);
      s.log(iron, [a * 3.17, 0, 3.47], [a * 3.17, 4.27, 3.47], 0.09);
      s.box(colors[1], a * 2.64, 3.79, 3.47, 1.04, 0.74, 0.1);
    }
  } else if (k === 16 || k === 1) {
    for (let i = -4; i <= 4; i++)
      s.box(
        i % 2 ? colors[2] : cream,
        i * 0.61,
        2.69,
        front + 0.52,
        0.61,
        0.17,
        1.24,
      ).rotation.x = 0.29;
    for (const a of sides)
      s.box("#96603d", a * 2, 0.47, 3.23, 0.99, 0.94, 1.01);
  }
  if (k === 24) {
    for (const a of sides) {
      const x = a * 2.35;
      s.log(iron, [x, 0, 2], [x, 7.44, 2], 0.14);
      for (const y of [6.4, 7.15]) {
        s.box(brass, x, y, 2, 1.85, 0.16, 0.17);
        s.log(iron, [x, y, 2], [0, y - 0.49, 2], 0.035);
      }
    }
  } else if (k === 26) {
    s.box(brass, 2.83, 3.41, 2.93, 0.36, 6.81, 0.38);
    s.box(brass, 1.02, 6.56, 2.93, 6.2, 0.37, 0.45);
    s.log(iron, [-1.88, 6.45, 2.93], [-1.88, 2, 2.93], 0.063);
    s.box("#905b3d", -1.88, 1.48, 2.93, 1.24, 1.04, 1.12);
  } else if (k === 27) {
    for (const side of sides)
      for (let i = 0; i < 2; i++)
        s.box(
          i ? "#8b5334" : "#b27a47",
          side * 2.24,
          0.47 + 0.91 * i,
          3.25,
          1.32,
          0.89,
          0.97,
        );
  }
  const flue = industrialFlue(k);
  if (flue) {
    const { x, y, z } = flue,
      r = k === 0 ? 0.57 : 0.94;
    s.box("#954832", x, y / 2, z, r, y, r);
    for (const v of [0.18, 0.86])
      s.box(cream, x, y - v, z, r + 0.09, 0.19, r + 0.09);
    s.box(iron, x, y, z, r * 0.8, 0.08, r * 0.8);
  }
  return s.finish(name);
}
