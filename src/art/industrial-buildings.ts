import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Sculpt } from "./clay";
import { pitchedRoof } from "./medieval-buildings";
import { bastionDeck } from "./gunpowder-buildings";
import { roofColors } from "./roof-colors";
import { powerStation } from "./modern";
import { INDUSTRIAL_BUILDINGS } from "../game/ages";

const iron = "#34434a",
  brass = "#dfaa55",
  cream = "#f4dcaf",
  brick = "#b26046",
  glass = "#89b1b3",
  sides = [-1, 1];
export function industrialFlue(kind: number) {
  if (kind === 0) return new Vector3(1.59, 5.9, -1.15);
  if ([12, 17, 18, 25, 26].includes(kind))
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
  if (k === 31) {
    const marble = "#dfd0b4",
      shade = "#b3a78e";
    s.box(shade, 0, 0.2, 0, 1.8, 0.4, 1.8);
    s.box("#837867", 0, 0.7, 0, 1.24, 0.76, 1.24);
    s.box(brass, 0, 0.7, 0.64, 0.78, 0.37, 0.09);
    s.box(marble, 0, 1.1, 0, 1.49, 0.21, 1.49);
    s.log(marble, [0, 1.16, 0], [0, 2.4, 0], 0.42);
    for (const d of sides) {
      s.log(shade, [d * 0.42, 1.23, 0.14], [d * 0.23, 2.25, 0.26], 0.12);
      s.ball(marble, d * 0.23, 1.29, 0.35, 0.33, 0.22, 0.51);
    }
    s.ball(marble, 0, 2.43, 0, 1.01, 0.87, 0.74);
    s.ball(marble, 0, 3.04, 0, 0.76, 0.86, 0.73, 10);
    s.ball(shade, 0, 3.25, -0.1, 0.86, 0.61, 0.81);
    s.ball(marble, 0, 3.01, 0.36, 0.14, 0.2, 0.18);
    s.log(marble, [-0.33, 2.56, 0], [-0.6, 2.03, 0.25], 0.16);
    s.box(shade, -0.56, 2, 0.34, 0.48, 0.57, 0.18).rotation.z = 0.25;
    s.log(marble, [0.36, 2.6, 0], [0.69, 3.25, 0.19], 0.16);
    s.log(brass, [0.69, 3, 0.19], [0.69, 3.74, 0.19], 0.085);
    s.ball(brass, 0.69, 3.7, 0.19, 0.54, 0.23, 0.54);
    s.ball("#ffc25f", 0.69, 4.01, 0.19, 0.39, 0.7, 0.4, 7).rotation.z = -0.26;
  } else if (k === 30) {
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
// The deck height and clear centre are shared with the garrison positions.
function militarySite(s: Sculpt, fort: boolean) {
  const h = bastionDeck(fort),
    edge = fort ? 3.28 : 2.31;
  const granite = "#746e64",
    sandstone = "#b6a58f",
    red = "#ab402f",
    banner = "#23847b";
  if (fort) {
    for (let i = 0; i < 5; i++) {
      const w = 6.36 - i * 0.19;
      s.box(
        i % 2 ? "#958877" : "#887b6a",
        0,
        ((i + 0.5) * (h - 0.31)) / 5,
        0,
        w,
        (h - 0.31) / 5,
        w,
      );
    }
    for (const a of sides)
      for (const b of sides) {
        const x = a * 2.83,
          z = b * 2.83;
        s.log(granite, [x, 0, z], [x, h + 0.32, z], 1.05);
        for (const y of [0.41, 2.4, h - 0.48, h + 0.35])
          s.log(
            y > h - 1 ? iron : sandstone,
            [x, y - 0.14, z],
            [x, y + 0.14, z],
            1.12,
          );
        for (let i = 0; i < 8; i++) {
          const t = (i * Math.PI) / 4;
          s.box(
            granite,
            x + 0.85 * Math.sin(t),
            h + 0.73,
            z + 0.85 * Math.cos(t),
            0.45,
            0.54,
            0.37,
          ).rotation.y = t;
        }
        s.box("#272a28", x, 3.83, z + b * 1.03, 0.27, 1.08, 0.11);
        s.box("#272a28", x + a * 1.03, 3.83, z, 0.11, 1.08, 0.27);
      }
    for (const side of sides) {
      for (const i of [-1, 0, 1]) {
        s.box(iron, i * 1.16, 3.54, -2.98, 0.66, 0.45, 0.17);
        s.box(iron, side * 2.98, 3.54, i * 1.16, 0.17, 0.45, 0.66);
      }
      s.box(red, side * 1.14, 4.76, -2.96, 0.72, 1.44, 0.18);
      s.box(brass, side * 1.14, 4.75, -3.06, 0.35, 0.35, 0.08).rotation.z =
        Math.PI / 4;
    }
    s.box(granite, 0, 1.98, 3.16, 3.53, 3.97, 0.73);
    s.box("#282424", 0, 1.44, 3.54, 2.31, 2.93, 0.15);
    for (const a of sides) {
      s.box(sandstone, a * 1.29, 1.55, 3.61, 0.32, 3.15, 0.47);
      s.box(red, a * 0.92, 4.59, 3.11, 0.71, 1.61, 0.17);
      s.box(brass, a * 0.92, 4.53, 3.21, 0.34, 0.34, 0.09).rotation.z =
        Math.PI / 4;
    }
    for (let j = -4; j <= 4; j++)
      s.box(iron, j * 0.24, 2.59, 3.67, 0.09, 0.9, 0.15);
    s.box(sandstone, 0, 3.14, 3.61, 3.07, 0.35, 0.53);
    s.box(brass, 0, 3.45, 3.72, 0.57, 0.57, 0.23).rotation.z = Math.PI / 4;
  } else {
    s.box(granite, 0, 0.35, 0, 4.02, 0.7, 4.02);
    s.box(brick, 0, 1.56, 0, 3.42, 1.82, 3.42);
    s.box("#2f2927", 0, 1.41, 1.73, 1.25, 1.86, 0.12);
    for (const a of sides) {
      for (const b of sides) {
        s.box(iron, a * 1.81, h / 2, b * 1.81, 0.29, h, 0.29);
        s.log(
          iron,
          [a * 1.81, 2.39, b * 1.81],
          [-a * 1.81, h - 0.46, b * 1.81],
          0.105,
        );
        s.log(
          iron,
          [b * 1.81, 2.39, a * 1.81],
          [b * 1.81, h - 0.46, -a * 1.81],
          0.105,
        );
      }
      s.box(red, 0, 2.43, a * 1.81, 3.95, 0.37, 0.24);
      s.box(red, a * 1.81, 2.43, 0, 0.24, 0.37, 3.95);
    }
    s.box("#584636", 0, 2.75, 0, 3.18, 0.62, 3.18);
    s.box("#253b39", 0, 3.41, 0, 2.79, 0.84, 2.79);
    s.box("#584636", 0, 4.11, 0, 3.18, 0.64, 3.18);
  }
  s.box(red, 0, h - 0.32, 0, edge * 2 + 0.31, 0.38, edge * 2 + 0.31);
  s.box(sandstone, 0, h - 0.095, 0, edge * 2 + 0.38, 0.19, edge * 2 + 0.38);
  for (const a of sides)
    for (const rot of [false, true]) {
      const w = fort ? 3.92 : 4.82,
        z = a * edge;
      s.box(
        granite,
        rot ? z : 0,
        h + 0.18,
        rot ? 0 : z,
        rot ? 0.31 : w,
        0.36,
        rot ? w : 0.31,
      );
      for (let i = -2; i <= 2; i++) {
        const x = (i * w) / 5;
        s.box(
          fort ? sandstone : red,
          rot ? z : x,
          h + 0.59,
          rot ? x : z,
          rot ? 0.34 : w * 0.12,
          0.51,
          rot ? w * 0.12 : 0.34,
        );
      }
    }
  const x = -edge + 0.5,
    z = -edge + 0.28;
  s.log(iron, [x, h, z], [x, h + 3.18, z], 0.071);
  s.ball(brass, x, h + 3.22, z, 0.26, 0.28, 0.26);
  for (let i = 0; i < 6; i++) {
    const xx = x + 0.21 + i * 0.36,
      zz = z + 0.1 * Math.sin(i * 1.4);
    s.box(banner, xx, h + 2.42, zz, 0.37, 1.18, 0.12);
    s.box(brass, xx, h + 1.97, zz, 0.37, 0.1, 0.15);
  }
  s.box(cream, x + 0.94, h + 2.53, z + 0.17, 0.54, 0.54, 0.11).rotation.z =
    Math.PI / 4;
}
function scoutStable(s: Sculpt) {
  const wood = "#814926";
  s.box(wood, 0, 1.4, -1.62, 6.36, 2.8, 3.3);
  pitchedRoof(s, 0, 2.81, -1.62, 7.08, 4.12, 1.32, roofColors(6));
  for (const a of sides) {
    s.box("#372723", a * 1.53, 1.28, 0.08, 2.27, 2.54, 0.15);
    for (const z of [0.49, 2.1, 3.63])
      s.box(wood, a * 3.23, 0.91, z, 0.22, 1.82, 0.22);
    for (const y of [0.57, 1.39])
      s.box("#c98852", a * 3.23, y, 2, 0.17, 0.16, 3.48);
    for (const y of [0.39, 1.05])
      s.box("#dca545", a * 2.31, y, 2.27, 1.21, 0.67, 1.81);
    for (const z of [1.71, 2.87])
      s.box("#ae713c", a * 2.31, 0.72, z, 1.24, 1.41, 0.11);
  }
  s.ring(brass, 0, 2.89, 0.49, 1.06, 0.19).rotation.x = Math.PI / 2;
}
// Industrial sites share cast iron windows, striped flues and glazed roof lights.
export function industrialBuilding(scene: Scene, k: number) {
  if (k === 32) return powerStation(scene);
  const s = new Sculpt(scene),
    colors = roofColors(k),
    name = INDUSTRIAL_BUILDINGS[k];
  if (k === 19 || k === 21 || k === 30 || k === 31) {
    ornament(s, k);
    return s.finish(name);
  }
  if (k === 16) {
    // An open arcade with three striped stalls, each representing a trade route.
    s.box("#b48b6a", 0, 0.13, 0, 7.23, 0.25, 7.16);
    for (const a of sides)
      for (const b of sides) {
        s.box(iron, a * 1.29, 1.94, b * 1.29, 0.21, 3.8, 0.21);
        s.box(cream, a * 1.29, 0.51, b * 1.29, 0.44, 0.74, 0.44);
      }
    s.box(colors[0], 0, 3.71, 0, 3.68, 0.28, 3.68);
    s.ball(colors[1], 0, 3.93, 0, 3.83, 2.44, 3.83, 12);
    s.ball(brass, 0, 5.32, 0, 0.49, 0.63, 0.49);
    s.box("#8e5039", 0, 0.63, 0, 1.51, 0.85, 1.51);
    for (const side of [-1, 0, 1]) {
      const x = side * 2.59,
        z = side ? 0.93 : -2.57;
      for (const sign of sides)
        s.box(iron, x + sign * 0.94, 1.38, z, 0.14, 2.41, 0.14);
      const shade = side === 0 ? "#bc5c42" : colors[1];
      for (let i = -2; i <= 2; i++) {
        const c = i % 2 ? cream : shade;
        s.box(c, x + i * 0.47, 2.55, z, 0.48, 0.19, 2.15).rotation.x = 0.18;
        s.ball(c, x + i * 0.47, 2.29, z + 1, 0.51, 0.49, 0.26, 6);
      }
      s.box("#89532d", x, 0.68, z + 0.34, 2.07, 0.88, 0.95);
      for (let i = 0; i < 5; i++)
        s.ball(
          [brass, "#bd4a32", "#94b056"][side + 1],
          x + (i - 2) * 0.35,
          1.22,
          z + 0.45,
          0.41,
          0.42,
          0.49,
          7,
        );
    }
    for (const a of sides) lamp(s, a * 2.89, -2.62);
    return s.finish(name);
  }
  if (k === 1) {
    // Broad timber loading shed with working space on both sides.
    s.box(brick, 0, 1.51, 0, 6.42, 3.03, 4.59);
    pitchedRoof(s, 0, 3.06, 0, 7.05, 5.04, 1.17, colors);
    for (const side of sides) {
      const z = side * 2.36;
      s.box(iron, 0, 1.27, z, 2.86, 2.55, 0.18);
      s.box("#73543e", 0, 2.83, z + side * 0.4, 6.51, 0.22, 1.16);
      for (const a of sides) {
        s.box(iron, a * 3.06, 1.49, z + 0.69 * side, 0.19, 2.95, 0.19);
        for (let j = 0; j < (a === side ? 2 : 1); j++) {
          s.box(
            "#a76b3c",
            a * 2.19,
            0.54 + j * 1.06,
            z + 0.69 * side,
            1.26,
            1.05,
            1.22,
          );
          s.box(
            "#d29a61",
            a * 2.19,
            0.54 + j * 1.06,
            z + 1.32 * side,
            1.42,
            0.12,
            0.1,
          ).rotation.z = 0.62;
        }
      }
    }
    s.box(iron, 2.83, 2.71, -0.19, 0.21, 5.48, 0.21);
    s.box(brass, 2.83, 5.41, 0.66, 0.31, 0.29, 5.48);
    s.log(iron, [2.83, 5.41, 3.09], [2.83, 3.54, 3.09], 0.055);
    s.ring(brass, 2.83, 3.46, 3.09, 0.38, 0.081).rotation.x = Math.PI / 2;
    return s.finish(name);
  }
  if (k === 18) {
    // Open casting yard, paired hot furnaces and a tall banded stack.
    s.box("#665b53", 0, 0.21, 0, 6.8, 0.41, 6.4);
    for (const a of sides) {
      const x = a * 1.61;
      s.log(iron, [x, 0.31, 0.05], [x, 2.88, 0.05], 1.29);
      s.log("#985238", [x, 2.7, 0.05], [x, 4.33, 0.05], 0.96);
      for (const y of [1.01, 2.44, 3.8])
        s.ring("#605553", x, y, 0.05, y > 3 ? 1.98 : 2.63, 0.18);
      s.box("#ff7623", x, 1.14, 1.24, 1.38, 0.96, 0.24);
      s.box("#ffd252", x, 0.67, 2.24, 0.75, 0.19, 2.07);
      for (const side of sides)
        s.box(iron, x + side * 0.51, 0.69, 2.24, 0.21, 0.45, 2.17);
      const peak = a === -1 ? 7.8 : 6.11;
      s.log(brick, [a * 2.39, 0, -1.91], [a * 2.39, peak, -1.91], 0.61);
      for (const dy of [0.2, 1.02])
        s.log(
          cream,
          [a * 2.39, peak - dy - 0.21, -1.91],
          [a * 2.39, peak - dy, -1.91],
          0.66,
        );
      s.log(iron, [x, 4.32, 0.05], [a * 2.39, 4.82, -1.91], 0.36);
    }
    s.box(brick, 0, 1.79, -2.14, 3.48, 3.58, 2.1);
    pitchedRoof(s, 0, 3.58, -2.14, 3.87, 2.48, 1, colors);
    return s.finish(name);
  }
  if (k === 5 || k === 13 || k === 6) {
    if (k === 6) scoutStable(s);
    else militarySite(s, k === 13);
    return s.finish(name);
  }
  const home = k === 0 || k === 25,
    civic = k === 4 || k === 15,
    works = [12, 17, 22, 26, 27, 28].includes(k);
  const w = k === 0 ? 4.7 : 6.4,
    d = k === 0 ? 4.28 : k === 2 ? 3.7 : 5.25;
  const h = k === 25 ? 6 : home || civic ? 4.3 : 3.55;
  const z = k === 2 ? -1.49 : 0,
    front = z + d / 2,
    body = civic || k === 9 ? "#dbbe92" : k === 17 ? "#89766a" : brick;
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
  {
    const bays = works ? (k === 22 ? 3 : 2) : 1;
    for (let i = 0; i < bays; i++) {
      const x = ((i - (bays - 1) / 2) * w) / bays;
      pitchedRoof(
        s,
        x,
        h,
        z,
        bays > 1 ? w / bays - 0.025 : w + 0.4,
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
    for (const side of sides) {
      const zz = side * (front + 0.17);
      s.box(colors[0], 0, 2.77, zz, 1.74, 1.75, 0.23);
      s.box(cream, 0, 2.77, zz + side * 0.14, 0.39, 1.37, 0.15);
      s.box(cream, 0, 2.77, zz + side * 0.16, 1.37, 0.39, 0.16);
    }
  } else if (k === 2) {
    for (const a of sides) {
      s.box(iron, a * 3.17, 0.79, 1.8, 0.17, 1.61, 3.61);
      s.log(iron, [a * 3.17, 0, 3.47], [a * 3.17, 4.27, 3.47], 0.09);
      s.box(colors[1], a * 2.64, 3.79, 3.47, 1.04, 0.74, 0.1);
    }
  }
  if (k === 28) {
    s.box("#424649", 0, 0.23, 3.06, 7.36, 0.41, 1.56);
    for (const a of sides) {
      s.box(iron, a * 3.21, 1.46, 3.39, 0.14, 2.93, 0.16);
      lamp(s, a * 3.37, -2.62);
    }
    s.box(colors[0], 0, 2.97, 3.1, 7.47, 0.22, 1.88);
    s.box(cream, 0, 3.41, 3.42, 3.8, 0.72, 0.16);
    for (const a of [-1, 0, 1])
      s.box(iron, a * 0.44, 3.42, 3.55, 0.18, 0.54, 0.08);
    s.box(iron, 0, 3.42, 3.55, 1.96, 0.14, 0.08);
  } else if (k === 22) {
    for (const side of sides) {
      s.ring(brass, side * 2.06, 2.13, front + 0.32, 1.34, 0.19).rotation.x =
        Math.PI / 2;
      for (let j = 0; j < 4; j++)
        s.box(
          iron,
          side * 2.06,
          2.13,
          front + 0.31,
          0.13,
          1.29,
          0.19,
        ).rotation.z = (j * Math.PI) / 4;
      s.box("#5b625e", side * 1.14, 0.55, front + 0.48, 0.24, 1.05, 1.14);
    }
    s.box(brass, 0, 2.78, front + 0.4, 5.87, 0.29, 0.26);
  } else if (k === 24) {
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
