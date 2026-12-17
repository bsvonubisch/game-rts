import type { Scene } from "@babylonjs/core/scene";
import { ROAD_PALETTE } from "../world/road-style";
import { bridgeTop } from "../world/bridge-profile";
import { C, Sculpt } from "./clay";
import { roofs } from "./roof-colors";

const steel = "#31434f",
  concrete = ROAD_PALETTE.kerb,
  white = ROAD_PALETTE.divider,
  amber = ROAD_PALETTE.edge,
  glass = "#63a3b4";
const sides = [-1, 1];

// The surface is fitted to the banks afterwards. Short deck sections follow
// the same profile the units use, even on the longest diagonal crossings.
export function roadBridge(scene: Scene, span: number) {
  const s = new Sculpt(scene);
  const bays = Math.ceil(span / 1.5),
    step = span / bays;
  const top = (x: number) => bridgeTop(x, 6, span);
  for (let i = 0; i < bays; i++) {
    const x = -span / 2 + (i + 0.5) * step,
      y = top(x);
    const slope = Math.atan2(top(x + step / 2) - top(x - step / 2), step);
    s.box(
      ROAD_PALETTE.asphalt,
      x,
      y - 0.21,
      0,
      step + 0.008,
      0.42,
      4.96,
    ).rotation.z = slope;
    if (i % 2 === 0)
      s.box(white, x, y + 0.012, 0, step * 0.8, 0.02, 0.1).rotation.z = slope;
    for (const d of sides) {
      const z = 2.36 * d;
      s.box(concrete, x, y + 0.08, z, step, 0.76, 0.32).rotation.z = slope;
      s.box(steel, x, y + 0.89, z, step, 0.12, 0.15).rotation.z = slope;
      s.box(steel, x, y + 0.65, z, 0.14, 0.48, 0.14);
      s.box(amber, x, y + 0.015, 2 * d, step, 0.022, 0.09).rotation.z = slope;
    }
  }
  for (const d of sides) {
    const z = d * 2.39;
    for (const end of sides) {
      const x = end * (span / 2 - 1),
        y = top(x);
      s.box(steel, x, y + 1.6, z, 0.17, 3.2, 0.17);
      s.box(steel, x, y + 3.26, z - 0.31 * d, 0.38, 0.16, 0.91);
      s.box("#ffe296", x, y + 3.13, z - 0.51 * d, 0.32, 0.11, 0.44);
    }
    // Paired concrete pylons and fan cables leave the lane and river open.
    for (const sign of sides) {
      const x = sign * span * 0.225,
        y = top(x),
        h = Math.min(6, span * 0.26);
      s.box(concrete, x, y + h / 2 - 0.8, z, 0.56, h + 1.6, 0.52);
      s.box(steel, x, y + h, z, 0.6, 0.33, 0.57);
      s.box(amber, x, y + h + 0.21, z, 0.29, 0.12, 0.29);
      for (const side of sides)
        for (const f of [0.11, 0.205]) {
          const end = x + side * span * f;
          s.log(
            white,
            [x, y + h * (f > 0.15 ? 0.93 : 0.72), z],
            [end, top(end) + 0.42, z],
            0.05,
          );
        }
    }
  }
  return s.finish("Cable bridge");
}

export function securityLine(
  s: Sculpt,
  gate: boolean,
  mask: number,
  arms?: number[],
) {
  if (gate) {
    for (const side of sides) {
      const x = side * 1.72;
      s.box(concrete, x, 1.98, 0, 0.56, 3.96, 2.52);
      s.box(steel, x, 1.31, 0, 0.61, 2.62, 1.92);
      for (const z of [-1.25, 1.25]) {
        s.box(steel, x, 1.63, z, 0.41, 2.61, 0.14);
        for (let i = 0; i < 4; i++)
          s.box(amber, x, 0.71 + i * 0.48, z, 0.34, 0.19, 0.17).rotation.z =
            0.34 * side;
        s.box("#78cc94", x, 3.43, z, 0.4, 0.24, 0.14);
      }
    }
    s.box(s.team, 0, 4.06, 0, 4.07, 0.34, 2.72);
    s.box(glass, 0, 4.54, 0, 3.71, 0.69, 2.24);
    for (const x of [-1.79, -0.67, 0.67, 1.79])
      s.box(steel, x, 4.54, 0, 0.11, 0.76, 2.33);
    s.box(roofs.army[1], 0, 4.99, 0, 4.13, 0.23, 2.66);
    return;
  }
  // Masks are +X, +Z, -X, -Z. A central post supports each occupied arm.
  if (!(mask & 10)) mask |= 5;
  s.box("#909c9c", 0, 1.65, 0, 1.17, 3.3, 1.17);
  s.box(steel, 0, 3.34, 0, 1.27, 0.19, 1.27);
  s.box(s.team, 0, 3.5, 0, 1.16, 0.17, 1.16);
  for (let i = 0; i < 4; i++)
    if (mask & (1 << i)) {
      const arm = (color: string, y: number, h: number, w: number) => {
        const x = i % 2 === 0,
          reach = arms?.[i] ?? 2,
          length = reach - 0.58,
          offset = ((i < 2 ? 1 : -1) * (reach + 0.58)) / 2;
        s.box(
          color,
          x ? offset : 0,
          y,
          x ? 0 : offset,
          x ? length : w,
          h,
          x ? w : length,
        );
      };
      arm(concrete, 1.45, 2.9, 0.8);
      arm("#7e8d90", 0.24, 0.48, 0.98);
      arm(steel, 2.95, 0.19, 0.97);
      arm(s.team, 2.41, 0.33, 0.87);
    }
}

export function streetFurniture(s: Sculpt, k: number) {
  if (k === 19) {
    s.box(concrete, 0, 0.21, 0, 0.6, 0.42, 0.6);
    s.box(steel, 0, 2.05, 0, 0.15, 3.92, 0.15);
    for (const d of sides) {
      s.box(steel, d * 0.48, 3.9, 0, 1, 0.15, 0.44);
      s.box("#fff0b0", d * 0.63, 3.8, 0, 0.59, 0.11, 0.33);
    }
    s.box("#396686", 0, 4.18, 0, 1.59, 0.09, 0.93).rotation.x = 0.24;
    return;
  }
  if (k === 21) {
    for (const x of [-0.69, 0.69]) {
      s.box(concrete, x, 0.34, 0, 0.24, 0.68, 1.04);
      s.box(steel, x, 0.97, -0.38, 0.14, 0.76, 0.12);
    }
    for (let i = 0; i < 4; i++)
      s.box(C.woodLight, 0, 0.72, 0.39 - i * 0.24, 1.95, 0.15, 0.21);
    for (const y of [1, 1.25]) s.box("#bd8051", 0, y, -0.29, 1.94, 0.2, 0.14);
    return;
  }
  if (k === 30) {
    s.box(steel, 0, 0.19, 0, 1.98, 0.38, 1.98);
    s.box("#489cae", 0, 0.39, 0, 1.86, 0.11, 1.86);
    for (const d of sides) {
      s.box(white, d * 0.95, 0.43, 0, 0.16, 0.22, 2.06);
      s.box(white, 0, 0.43, d * 0.95, 1.74, 0.22, 0.16);
      s.box(concrete, d * 0.49, 0.88, 0, 0.19, 0.93, 1.1);
      s.log("#98dfdc", [d * 0.49, 1.34, 0], [d * 0.12, 0.49, 0], 0.09);
    }
    s.log("#89d5df", [0, 0.4, 0], [0, 1.92, 0], 0.1);
    s.ball("#d5f3e7", 0, 1.99, 0, 0.32, 0.34, 0.32);
    return;
  }
  const torch = k === 31,
    metal = torch ? white : "#57927c";
  s.box(concrete, 0, 0.16, 0, 1.92, 0.32, 1.92);
  s.box(steel, 0, 0.74, 0, 1.11, 1, 1.11);
  s.box(amber, 0, 0.81, 0.56, 0.58, 0.34, 0.04);
  s.box(white, 0, 1.29, 0, 1.4, 0.15, 1.4);
  for (const d of sides)
    s.log(metal, [d * 0.24, 1.43, 0], [d * 0.12, 2.27, 0], 0.17);
  s.ball(metal, 0, 2.52, 0, 0.85, 1.08, 0.61);
  s.ball(metal, 0, 3.35, 0, 0.63, 0.74, 0.62);
  s.log(metal, [-0.32, 2.78, 0], [-0.54, 2.09, 0.2], 0.14);
  if (torch) {
    s.log(metal, [0.34, 2.76, 0], [0.67, 3.59, 0.18], 0.14);
    s.log(steel, [0.67, 3.56, 0.18], [0.67, 4.1, 0.18], 0.09);
    s.ball(amber, 0.67, 4.31, 0.18, 0.47, 0.77, 0.45).rotation.z = 0.2;
  } else {
    s.log(metal, [0.31, 2.77, 0], [0.58, 2.45, 0.31], 0.15);
    s.box(metal, 0.24, 2.51, 0.44, 0.74, 0.7, 0.1).rotation.z = -0.23;
    s.ball(metal, 0, 3.52, 0.04, 0.84, 0.18, 0.89);
  }
}
