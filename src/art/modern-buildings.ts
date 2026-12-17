import type { Scene } from "@babylonjs/core/scene";
import { buildingLabel } from "../game/buildings";
import { securityLine, streetFurniture } from "./modern-streets";
import { productionSite } from "./modern-industry";
import { powerStation } from "./modern";
import { watchBase, watchArray } from "./air-watch";
import { siloBase } from "./silo";
import { Sculpt } from "./clay";
import { bastionDeck } from "./gunpowder-buildings";
import { roofColors } from "./roof-colors";

const steel = "#354a55",
  glass = "#548697",
  light = "#91cad0",
  concrete = "#b5b7a9",
  ivory = "#ede4c9",
  brick = "#ae6244",
  amber = "#efa833";
const sides = [-1, 1];

// A folded flag with a light hoist stripe, visible from either side.
function standard(s: Sculpt, x: number, y: number, z: number) {
  s.box("#f7eccd", x + 0.14, y, z, 0.23, 1.08, 0.12);
  s.box(s.team, x + 0.73, y, z, 0.98, 1.08, 0.11);
  s.box(s.team, x + 1.63, y - 0.09, z + 0.13, 0.89, 1.08, 0.11).rotation.y =
    -0.31;
}
// All doors face local +Z. Leave the centre of the apron open for traffic.
function block(
  s: Sculpt,
  k: number,
  x: number,
  z: number,
  w: number,
  d: number,
  floors: number,
  wall = ivory,
  entry = true,
) {
  const roof = roofColors(k),
    top = 1.94 * floors + 0.2;
  s.box(concrete, x, 0.14, z, w + 0.14, 0.28, d + 0.14);
  s.box(wall, x, top / 2, z, w, top, d);
  for (let i = 0; i < floors; i++) {
    const y = 1.29 + i * 1.94;
    for (const sign of sides) {
      const edge = z + sign * (d / 2 + 0.03);
      for (let j = 0; j < Math.floor(w); j++) {
        const dx = (j - (Math.floor(w) - 1) / 2) * 0.91;
        if (entry && sign === 1 && i === 0 && Math.abs(dx) < 1.02) continue;
        s.box((j + i) % 3 ? glass : light, x + dx, y, edge, 0.79, 0.96, 0.08);
      }
      for (let j = 0; j < Math.floor(d); j++)
        s.box(
          (j + i) % 3 ? glass : light,
          x + sign * (w / 2 + 0.03),
          y,
          z + (j - (Math.floor(d) - 1) / 2) * 0.91,
          0.08,
          0.96,
          0.8,
        );
    }
    if (i) s.box(s.team, x, i * 1.94 + 0.14, z, w + 0.19, 0.22, d + 0.19);
  }
  s.box(roof[0], x, top + 0.11, z, w + 0.36, 0.22, d + 0.36);
  s.box(roof[1], x, top + 0.26, z, w + 0.16, 0.1, d + 0.16);
  if (!entry) return top + 0.31;
  s.box(steel, x, 1, z + d / 2 + 0.08, 1.3, 1.96, 0.14);
  for (const sign of sides)
    s.box(glass, x + sign * 0.29, 1.17, z + d / 2 + 0.165, 0.515, 1.3, 0.04);
  s.box(s.team, x, 2.01, z + d / 2 + 0.36, 2.16, 0.22, 0.94);
  return top + 0.31;
}
function homes(s: Sculpt, k: number) {
  const large = k === 25,
    w = large ? 6.26 : 4.51,
    d = large ? 4.6 : 3.72,
    n = large ? 3 : 2,
    z = large ? -0.41 : -0.38;
  const top = block(s, k, 0, z, w, d, n, large ? brick : ivory);
  for (let i = 1; i < n; i++) {
    const y = i * 1.94 + 0.21,
      front = z + d / 2;
    s.box(ivory, 0, y, front + 0.42, w, 0.16, 0.81);
    for (let j = -2; j <= 2; j++)
      s.box(steel, j * w * 0.235, y + 0.31, front + 0.81, 0.06, 0.64, 0.06);
    s.box(s.team, 0, y + 0.61, front + 0.81, w, 0.19, 0.14);
    for (const sign of sides) {
      s.box(brick, sign * w * 0.34, y + 0.23, front + 0.55, 0.92, 0.3, 0.38);
      for (const h of [-0.24, 0, 0.24])
        s.ball(
          h ? "#618445" : "#8ca950",
          sign * w * 0.34 + h,
          y + 0.43,
          front + 0.55,
          0.32,
          0.41,
          0.32,
        );
    }
  }
  // Glazed rooftop solar collectors and raised access hatch.
  for (const x of [-1.34, -0.53, 0.28])
    for (const i of [0, 1]) {
      s.box(
        steel,
        x,
        top + 0.15,
        z - 0.64 + i * 1.22,
        0.77,
        0.13,
        1.16,
      ).rotation.x = 0.15;
      s.box(
        "#486783",
        x,
        top + 0.23,
        z - 0.64 + i * 1.22,
        0.69,
        0.06,
        1.07,
      ).rotation.x = 0.15;
    }
  s.box(concrete, 1.38, top + 0.28, z - 0.58, 0.98, 0.56, 1.25);
  s.box(ivory, 1.38, top + 0.6, z - 0.58, 1.07, 0.09, 1.35);
  if (large)
    for (const sign of sides) {
      s.box(concrete, sign * 2.35, 0.2, 3.21, 1.53, 0.4, 0.69);
      s.ball("#678342", sign * 2.35, 0.51, 3.21, 1.41, 0.63, 0.61);
    }
}
function civic(s: Sculpt, k: number) {
  const c = roofColors(k);
  if (k === 4) {
    const top = block(s, k, 0, -1.23, 5.92, 4.23, 3);
    s.box(concrete, 0, 0.13, 2.15, 5.86, 0.26, 2.28);
    for (const x of [-2.26, -1.51, 1.51, 2.26])
      s.log(ivory, [x, 0.28, 2.29], [x, 3.39, 2.29], 0.19);
    s.box(c[1], 0, 3.64, 1.91, 5.44, 0.36, 2.18);
    s.ball(c[0], 0, 3.68, 3.04, 1.43, 1.43, 0.25, 12);
    s.ball(amber, 0, 3.68, 3.18, 1.08, 1.08, 0.14, 10);
    s.log(steel, [0, top, -1], [0, top + 1.86, -1], 0.062);
    standard(s, 0, top + 1.33, -1);
  } else if (k === 15) {
    const top = block(s, k, 0, -0.8, 6, 4.72, 2);
    s.ball("#b7cfd5", -0.89, top, -0.94, 3.78, 3.82, 3.78, 16);
    s.ring(steel, -0.89, top + 0.2, -0.94, 3.76, 0.18);
    // A row of photovoltaic panels alongside the observatory.
    for (const z of [-2.32, -1.27, -0.22, 0.83]) {
      s.box(steel, 1.94, top + 0.23, z, 1.34, 0.14, 0.95).rotation.x = 0.26;
      for (const x of [1.64, 2.24])
        s.box(
          "#477d9a",
          x,
          top + 0.32,
          z + 0.025,
          0.55,
          0.06,
          0.82,
        ).rotation.x = 0.26;
    }
    s.log(steel, [-0.89, top + 1, -0.28], [-0.89, top + 2.01, 0.92], 0.29);
    s.ball(glass, -0.89, top + 2.05, 1, 0.6, 0.51, 0.28);
    for (const sign of sides) {
      s.box(steel, sign * 1.86, 1.25, 2.56, 0.12, 2.5, 0.12);
      s.box(ivory, sign * 1.86, 1.84, 2.56, 0.15, 0.23, 1.36);
    }
    s.box(c[2], 0, 2.57, 2.28, 4.31, 0.2, 2);
  } else if (k === 9) {
    for (const sign of sides)
      block(s, k, 2.38 * sign, -0.32, 1.88, 5.31, 1, ivory, false);
    const top = block(s, k, 0, -0.89, 2.76, 4.55, 2);
    s.box(c[1], 0, 2.46, 2.21, 3.64, 0.25, 1.83);
    for (const sign of sides)
      s.box(steel, sign * 1.09, 1.2, 2.79, 0.11, 2.4, 0.11);
    s.box(c[0], 0, 3.55, 1.52, 1.8, 1.8, 0.21);
    for (const r of [0, Math.PI / 2])
      s.box(ivory, 0, 3.55, 1.66, 1.32, 0.42, 0.13).rotation.z = r;
    s.box(concrete, 0, top + 0.19, -2.16, 1.37, 0.38, 0.87);
  } else if (k === 24) {
    block(s, k, 0, 1, 5.71, 2.88, 1);
    for (const side of sides) {
      s.log(steel, [side * 1.09, 0, -2], [0, 6.52, -2], 0.14);
      for (let i = 1; i < 5; i++) {
        const w = 1.09 - i * 0.16;
        s.log(
          concrete,
          [side * w, i, -2],
          [-side * (w - 0.16), i + 1, -2],
          0.054,
        );
      }
    }
    for (const h of [3.12, 4.36, 5.6]) s.box(steel, 0, h, -2, 2.74, 0.17, 0.22);
    s.ball("#ca593a", 0, 6.68, -2, 0.47, 0.47, 0.47);
    for (const sign of sides)
      s.ball(ivory, sign * 1.18, 4.34, -1.88, 1.09, 1.09, 0.34).rotation.y =
        sign * 0.59;
  } else {
    // Exchange with a glass rotunda and covered entrance.
    const top = block(s, k, 0, -1.17, 5.94, 4.06, 2, "#bca278");
    s.ball(glass, 0, top, -1.16, 4.89, 2.91, 3.77, 14);
    for (let i = -1; i <= 1; i++) {
      const x = i * 1.84;
      if (!i) {
        s.box(c[0], 0, 2.84, 2.13, 1.82, 0.28, 2.57);
        continue;
      }
      s.box(steel, x, 1.36, 1.95, 1.79, 2.72, 2.27);
      s.box(light, x, 1.64, 3.11, 1.58, 1.26, 0.1);
      s.box(amber, x, 1.02, 3.29, 1.71, 0.16, 0.58);
      s.box(c[i + 1], x, 2.84, 2.13, 1.81, 0.28, 2.57);
    }
  }
}
function depot(s: Sculpt, k: number) {
  const roof = roofColors(k),
    factory = k === 22,
    warehouse = k === 27,
    garage = k === 6;
  const w = factory ? 6.74 : 6.14,
    h = factory ? 3.72 : garage ? 2.54 : 3.19;
  const front = factory ? 2.34 : 1.75,
    back = -3.16,
    depth = front - back,
    z = (front + back) / 2;
  s.box(concrete, 0, 0.1, 0, 7.27, 0.2, 7.31);
  s.box(warehouse ? "#8497a4" : ivory, 0, h / 2, z, w, h, depth);
  s.box(roof[0], 0, h + 0.08, z, w + 0.32, 0.16, depth + 0.34);
  s.box(roof[1], 0, h + 0.21, z, w + 0.18, 0.13, depth + 0.15);
  for (const side of sides) {
    for (let i = 0; i < 5; i++) {
      s.box(
        steel,
        side * (w / 2 + 0.03),
        h * 0.48,
        back + 0.55 + i * 0.92,
        0.11,
        h * 0.93,
        0.12,
      );
      s.box(
        glass,
        side * (w / 2 + 0.03),
        h * 0.73,
        back + 0.92 + i * 0.92,
        0.09,
        0.63,
        0.61,
      );
    }
  }
  for (const i of garage ? sides : [0]) {
    const x = i * 1.41,
      dw = garage ? 2.37 : 2.9;
    s.box(steel, x, 1.21, front + 0.04, dw, 2.4, 0.15);
    for (let j = 0; j < 5; j++)
      s.box(
        j === 3 ? glass : concrete,
        x,
        0.55 + j * 0.36,
        front + 0.14,
        dw - 0.3,
        0.32,
        0.11,
      );
    for (const side of sides)
      s.box(
        amber,
        x + side * (dw / 2 - 0.055),
        0.68,
        front + 0.28,
        0.12,
        0.92,
        0.13,
      );
  }
  if (factory) {
    // Vehicle pictogram above the assembly bay.
    s.box(steel, 0, 3.05, front + 0.12, 2.94, 1.02, 0.16);
    s.box(amber, 0, 3.02, front + 0.23, 1.99, 0.29, 0.12);
    s.box(amber, -0.24, 3.26, front + 0.23, 1.09, 0.24, 0.12);
    for (const x of [-0.61, 0.61]) {
      s.ball(steel, x, 2.84, front + 0.31, 0.39, 0.39, 0.12);
      s.ball(ivory, x, 2.84, front + 0.38, 0.21, 0.21, 0.06);
    }
    for (let i = 0; i < 4; i++) {
      const x = -2.49 + i * 1.66;
      s.box(light, x - 0.67, h + 0.65, z, 0.1, 0.79, depth - 0.08);
      s.box(roof[2], x, h + 0.75, z, 1.67, 0.16, depth + 0.03).rotation.z =
        -0.42;
    }
    for (const side of sides) {
      for (let j = 0; j < 3; j++)
        s.box(
          glass,
          side * (1.9 + 0.49 * j),
          2.22,
          front + 0.05,
          0.42,
          1.46,
          0.17,
        );
      s.box(steel, side * 2.35, 0.49, front + 0.53, 1.46, 0.57, 0.97);
    }
  } else if (garage) {
    for (const x of [-2.49, 2.49])
      for (let i = 0; i < 3; i++)
        s.ring(steel, x, 0.32 + i * 0.26, 3, 0.77, 0.24);
    for (const x of [-1.4, 1.4]) s.box(light, x, h + 0.34, z, 1.35, 0.19, 2.92);
    for (const x of [-0.32, 0.32])
      s.box(ivory, x, 0.215, 2.85, 0.13, 0.04, 1.39);
  } else if (warehouse) {
    for (let i = 0; i < 6; i++)
      s.box(roof[2], -2.52 + i, h + 0.31, z, 0.14, 0.12, depth);
    for (const side of sides)
      for (let i = 0; i < (side < 0 ? 2 : 1); i++) {
        s.box(
          i ? amber : side > 0 ? brick : glass,
          side * 2.39,
          0.74 + i * 1.11,
          2.76,
          1.71,
          1.07,
          1.55,
        );
        for (let j = -2; j <= 2; j++)
          s.box(
            steel,
            side * 2.39 + j * 0.32,
            0.74 + i * 1.11,
            3.55,
            0.064,
            0.95,
            0.05,
          );
      }
  } else {
    // Raised dispatch desk, loading canopy and pallets.
    s.box(roof[2], 0, 2.66, 2.55, 5.86, 0.19, 1.82);
    for (const side of sides) {
      s.box(steel, side * 2.71, 1.36, 3.28, 0.13, 2.51, 0.13);
      for (let j = 0; j < 2; j++)
        s.box(
          j ? amber : brick,
          side * 2.01,
          0.54 + j * 0.72,
          2.55,
          0.99,
          0.69,
          0.97,
        );
    }
    block(s, k, 0, -1.69, 3.5, 2.45, 2, ivory, false);
  }
}
function fieldOffice(s: Sculpt, k: number) {
  const barracks = k === 2;
  block(
    s,
    k,
    0,
    -1.79,
    6,
    2.79,
    barracks ? 2 : 1,
    barracks ? "#989680" : ivory,
  );
  if (barracks) {
    for (const sign of sides) {
      for (let i = 0; i < 3; i++)
        s.box(concrete, sign * 1.84, 0.12, 0.53 + i * 0.93, 2.53, 0.24, 0.84);
      s.box(steel, sign * 2.82, 1.14, 2.89, 0.38, 2.28, 0.38);
      s.box(roofColors(k)[1], sign * 2.82, 2.25, 2.89, 0.59, 0.22, 0.59);
      s.box(steel, sign * 1.96, 0.68, 2.86, 1.44, 0.14, 0.15);
    }
    s.log(steel, [-2.81, 0, 0.58], [-2.81, 4.86, 0.58], 0.08);
    standard(s, -2.81, 4.2, 0.58);
  } else {
    for (let i = 0; i < 4; i++)
      s.box(concrete, 1.99, 0.23 + i * 0.41, 1.58, 2.25, 0.36, 2.04);
    for (const sign of sides)
      s.log(
        amber,
        [-2.2, 0, 1.42 + sign * 0.57],
        [-2.2, 4.8, 1.42 + sign * 0.57],
        0.14,
      );
    s.box(amber, 0.19, 4.81, 1.42, 6.32, 0.39, 0.61);
    s.box(steel, -2.16, 4.29, 1.42, 1.76, 0.94, 1.4);
    s.box(glass, -2.16, 4.36, 1.42, 1.81, 0.49, 1.47);
    s.log(steel, [0.65, 4.78, 1.42], [0.65, 2.91, 1.42], 0.053);
    s.ring(amber, 0.65, 2.67, 1.42, 0.52, 0.11).rotation.x = Math.PI / 2;
  }
}
function watch(s: Sculpt, k: number) {
  const fort = k === 13,
    h = bastionDeck(fort),
    edge = fort ? 3.29 : 2.31;
  const c = roofColors(k);
  s.box(concrete, 0, 0.25, 0, 2 * edge, 0.5, 2 * edge);
  s.box(s.team, 0, h - 0.52, 0, edge * 2 + 0.06, 0.38, edge * 2 + 0.06);
  const width = fort ? 5.29 : 2.54;
  s.box("#807e70", 0, h * 0.48, 0, width, h * 0.96, width);
  s.box(steel, 0, 1.21, width / 2 + 0.04, 1.28, 2.42, 0.14);
  for (const sign of sides) {
    for (const z of sides)
      s.box(
        concrete,
        sign * (edge - 0.34),
        (h - 0.31) / 2,
        z * (edge - 0.34),
        0.44,
        h - 0.31,
        0.44,
      );
    if (fort)
      s.box(glass, 0, h - 1, (sign * width) / 2, width - 0.28, 0.6, 0.11);
    if (fort)
      s.box(glass, (sign * width) / 2, h - 1, 0, 0.11, 0.6, width - 0.28);
    if (fort) {
      // A low stepped base and paired corner blocks leave the deck clear.
      for (const depth of sides)
        for (let i = 0; i < 3; i++) {
          const w = 2.06 - 0.22 * i;
          s.box(
            i === 1 ? "#747866" : concrete,
            sign * 2.56,
            0.64 + i * 0.83,
            depth * 2.56,
            w,
            0.83,
            w,
          );
        }
      s.box(c[0], sign * 2.56, 3, 2.56, 1.69, 0.2, 1.64);
      s.box(c[0], sign * 2.56, 3, -2.56, 1.69, 0.2, 1.64);
      s.box(concrete, sign * 1.03, 1.63, 2.88, 0.59, 3.26, 0.66);
      if (sign === 1) s.box(c[1], 0, 3.31, 2.86, 2.98, 0.24, 0.89);
    } else {
      // Open bracing and a glazed upper cabin distinguish the lookout.
      if (sign === 1) s.box(steel, 0, h - 1.11, 0, 4.39, 1.36, 4.39);
      for (const axis of sides) {
        s.log(
          concrete,
          [sign * 1.91, 0.54, axis * 1.92],
          [sign * 1.91, h - 1.75, -axis * 1.92],
          0.084,
        );
        s.box(light, axis * 2.2, h - 1.09, sign * 0.91, 0.06, 0.71, 1.52);
        s.box(light, sign * 0.91, h - 1.09, axis * 2.2, 1.52, 0.71, 0.06);
      }
      if (sign === 1) s.box(c[0], 0, h - 1.83, 0, 4.54, 0.18, 4.54);
    }
    // The four garrison positions and front ramp remain unobstructed.
    for (const y of [0.23, 0.61]) {
      s.box(steel, sign * edge, h + y, 0, 0.095, 0.095, edge * 2);
      s.box(steel, 0, h + y, sign * edge, edge * 2, 0.095, 0.095);
    }
    for (const z of sides)
      s.box(c[0], sign * edge, h + 0.39, z * edge, 0.22, 0.86, 0.22);
  }
  s.box(c[0], 0, h - 0.28, 0, 2 * edge + 0.41, 0.29, 2 * edge + 0.41);
  s.box(c[1], 0, h - 0.07, 0, 2 * edge + 0.26, 0.14, 2 * edge + 0.26);
}
function airport(s: Sculpt) {
  const roof = roofColors(33);
  s.box(concrete, 0, 0.09, 0, 31.88, 0.18, 15.88);
  // One uninterrupted strip. Keep the amber taxi lines and apron off the runway.
  const strip = -5.76;
  s.box("#424e59", 0, 0.19, strip, 31.4, 0.06, 3.34);
  s.box("#849098", 0, 0.19, -2.62, 29.3, 0.04, 1.97);
  s.box(amber, 0, 0.224, -2.62, 27.28, 0.02, 0.087);
  for (const d of sides) {
    s.box("#849098", d * 13.65, 0.19, -3.87, 2, 0.04, 0.58);
    s.box(amber, d * 13.65, 0.225, -3.4, 0.09, 0.02, 1.59);
    s.box(ivory, 0, 0.235, strip + d * 1.48, 31, 0.028, 0.081);
    for (let i = -5; i <= 5; i++)
      s.ball(
        i === 5 || i === -5 ? "#ec6540" : ivory,
        i * 3,
        0.26,
        strip + d * 1.87,
        0.15,
        0.17,
        0.15,
      );
    for (let i = -3; i <= 3; i++)
      s.box(ivory, 14.55 * d, 0.235, strip + i * 0.36, 1.42, 0.027, 0.19);
    for (const j of sides)
      s.box(ivory, 11.44 * d, 0.235, strip + 0.83 * j, 1.58, 0.027, 0.35);
  }
  for (let i = -6; i <= 6; i++)
    s.box(ivory, i * 1.93, 0.235, strip, 0.99, 0.027, 0.119);
  // Two cutaway bays facing the runway. Keep parked units clickable from above.
  s.box(ivory, -10.51, 1.58, 5.08, 8.26, 2.95, 0.23);
  for (const x of [-14.45, -10.51, -6.57]) {
    s.box(ivory, x, 1.56, 3.54, 0.21, 2.82, 3.05);
    s.box(steel, x, 1.54, 2.04, 0.24, 2.86, 0.24);
    s.box(amber, x, 0.8, 1.91, 0.25, 1.17, 0.08);
    s.box(steel, x, 0.46, 0.31, 0.16, 0.52, 3.44);
    s.box(amber, x, 0.74, 0.31, 0.17, 0.07, 3.44);
    for (const z of [2.67, 3.58, 4.49])
      s.box(glass, x, 2.23, z, 0.23, 0.7, 0.73);
  }
  for (const x of [-12.48, -8.54]) {
    s.box("#536976", x, 0.2, 1.72, 3.71, 0.045, 6.52);
    s.box(steel, x, 1.49, 4.91, 3.63, 2.48, 0.14);
    s.box(amber, x, 0.245, -2.05, 0.1, 0.037, 1.19);
    s.box(ivory, x, 2.94, 1.98, 3.82, 0.3, 0.28);
    for (const d of sides) {
      s.box(amber, x + d * 1.71, 0.23, 0.31, 0.07, 0.04, 3.44);
      s.box(roof[1], x + d * 1.01, 3.27, 3.52, 2.14, 0.21, 3.42).rotation.z =
        d * -0.28;
      for (let z = 1.86; z < 5.24; z += 0.84)
        s.box(roof[2], x + d * 1.01, 3.42, z, 2.15, 0.085, 0.098).rotation.z =
          d * -0.28;
    }
    s.log(roof[0], [x, 3.6, 1.78], [x, 3.6, 5.26], 0.12);
  }
  // Glazed terminal with a recessed upper storey and a covered drop-off.
  s.box(ivory, 9.98, 1.41, 3.04, 9.2, 2.54, 5.27);
  s.box(glass, 9.98, 1.7, 3.04, 9.29, 1.23, 5.34);
  s.box(roof[1], 9.98, 2.78, 3.04, 9.76, 0.27, 5.79);
  s.box(glass, 10.26, 3.41, 2.72, 6.36, 1, 3.72);
  s.box(roof[2], 10.26, 4.04, 2.72, 6.85, 0.26, 4.22);
  for (let i = 0; i <= 7; i++) {
    const x = 5.52 + i * 1.27;
    for (const d of sides)
      s.box(ivory, x, 1.57, 3.04 + d * 2.7, 0.118, 2.13, 0.128);
    if (i === 2 || i === 5) s.box(steel, x, 1.2, 7.04, 0.16, 2.05, 0.16);
  }
  s.box(steel, 9.98, 1.19, 5.84, 2.28, 2.01, 0.14);
  s.box(roof[0], 9.98, 2.26, 6.53, 4.67, 0.19, 1.64);
  for (const d of sides)
    s.box(glass, 9.98 + d * 0.51, 1.13, 5.93, 0.91, 1.81, 0.08);
  s.box("#667780", -2, 0.19, 3, 5.13, 0.047, 5.13);
  s.box(amber, -2, 0.224, -1.15, 0.1, 0.02, 2.89);
  // Landing pad matches the launch point in simulation/training.rs.
  s.ring(ivory, -2, 0.252, 3, 4.12, 0.2);
  for (const d of sides)
    s.box(ivory, -2 + d * 0.62, 0.249, 3, 0.26, 0.055, 2.13);
  s.box(ivory, -2, 0.252, 3, 1.26, 0.056, 0.23);
  for (const x of [-3.6, -0.4]) s.box(amber, x, 0.209, 6.42, 0.12, 0.046, 2.34);
  // Red-and-white control tower with a glass lantern and beacon.
  const x = 2.71,
    z = 2.93;
  s.log(ivory, [x, 0.16, z], [x, 5.48, z], 0.91);
  for (const y of [0.64, 3.67, 4.69])
    s.log("#c95642", [x, y, z], [x, y + 0.44, z], 0.94);
  s.box(steel, x, 5.55, z, 3.17, 0.29, 3.12);
  s.box(glass, x, 6.35, z, 2.7, 1.34, 2.63);
  for (const j of sides)
    for (const k of sides)
      s.box(steel, x + j * 1.31, 6.35, z + k * 1.28, 0.15, 1.36, 0.15);
  s.box(roof[1], x, 7.17, z, 3.23, 0.33, 3.14);
  s.log(steel, [x, 7.24, z], [x, 8.2, z], 0.086);
  s.ball(amber, x, 8.26, z, 0.39, 0.39, 0.39);
}

export function modernBuilding(
  scene: Scene,
  k: number,
  connections: number,
  team?: string,
  arms?: number[],
) {
  if (k === 32) return powerStation(scene);
  const s = new Sculpt(scene, team);
  switch (k) {
    case 35:
      siloBase(s);
      break;
    case 36:
      watchBase(s);
      watchArray(s);
      break;
    case 33:
      airport(s);
      break;
    case 0:
    case 25:
      homes(s, k);
      break;
    case 4:
    case 9:
    case 15:
    case 16:
    case 24:
      civic(s, k);
      break;
    case 5:
    case 13:
      watch(s, k);
      break;
    case 2:
    case 26:
      fieldOffice(s, k);
      break;
    case 1:
    case 6:
    case 22:
    case 27:
      depot(s, k);
      break;
    case 10:
    case 11:
      securityLine(s, k === 11, connections, arms);
      break;
    case 19:
    case 20:
    case 21:
    case 30:
    case 31:
      streetFurniture(s, k);
      break;
    case 12:
    case 17:
    case 18:
    case 28:
      productionSite(s, k);
      break;
    default:
      throw new Error("Missing Modern building " + k);
  }
  return s.finish(buildingLabel(k, 6));
}
