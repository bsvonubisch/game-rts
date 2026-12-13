import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { C, Sculpt } from "./clay";
import { roofColors, roofs } from "./roof-colors";
import type { WorkplaceModel } from "./workplaces";

const steel = "#344552",
  concrete = "#a5b1b1",
  white = "#e9e7d5",
  amber = "#f2ae34",
  glass = "#598e9e";
const sides = [-1, 1];
const millRoof = roofs.production;
export const steelVent = () => new Vector3(-2.78, 7.1, -2.36);

function shed(
  s: Sculpt,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  roof = millRoof,
) {
  s.box(concrete, x, h / 2, z, w, h, d);
  for (const a of sides) {
    s.box(glass, x, h - 0.63, z + (a * d) / 2, w - 0.31, 0.7, 0.085);
    s.box(glass, x + (a * w) / 2, h - 0.63, z, 0.085, 0.7, d - 0.24);
    for (const b of sides)
      s.box(
        steel,
        x + a * (w / 2 - 0.06),
        h / 2,
        z + b * (d / 2 - 0.06),
        0.19,
        h,
        0.19,
      );
  }
  s.box(roof[0], x, h + 0.07, z, w + 0.32, 0.19, d + 0.31);
  s.box(roof[1], x, h + 0.2, z, w + 0.19, 0.09, d + 0.19);
  const bay = Math.min(2.4, w - 0.66);
  s.box(steel, x, 0.99, z + d / 2 + 0.065, bay, 1.98, 0.12);
  for (let i = 0; i < 4; i++)
    s.box(
      i === 2 ? glass : white,
      x,
      0.24 + i * 0.42,
      z + d / 2 + 0.15,
      bay - 0.27,
      0.36,
      0.065,
    );
}

export function productionSite(s: Sculpt, k: number) {
  const roof = roofColors(k);
  s.box("#889498", 0, 0.055, 0, 7.6, 0.15, 7.54);
  if (k === 28) {
    // Leave the central lane open for a train arriving from either end.
    for (const side of sides) {
      const z = side * 2.7;
      s.box(concrete, 0, 0.33, z, 7.63, 0.66, 2.1);
      s.box(amber, 0, 0.68, side * 1.72, 7.53, 0.042, 0.12);
      for (const x of [-3.34, 3.34]) {
        s.box(steel, x, 2.18, z, 0.25, 3.38, 0.26);
        s.box(amber, x, 1.23, z, 0.27, 0.39, 0.29);
      }
      s.box(steel, 0, 3.84, z, 7.28, 0.28, 0.37);
      s.box(roof[1], 0, 4.1, z, 7.82, 0.31, 2.32);
      for (const x of [-1.52, 1.52]) {
        s.box(
          x * side > 0 ? "#bb603b" : "#267c80",
          x,
          1.44,
          z,
          2.55,
          1.56,
          1.51,
        );
        for (let i = -2; i <= 2; i++)
          s.box(white, x + i * 0.46, 1.44, z + side * 0.77, 0.055, 1.26, 0.05);
      }
      s.box(steel, side * 3.34, 4.18, 0, 0.36, 0.53, 5.55);
      s.box(white, side * 3.55, 4.16, 0, 0.08, 0.23, 2.07);
      s.box(steel, 0, 0.19, side * 0.61, 7.58, 0.12, 0.17);
    }
    return;
  }
  if (k === 12) {
    shed(s, 0, -1.27, 6.69, 3.97, 4.22, roof);
    // Wide service apron, twin skylights and an overhead travelling crane.
    for (const d of sides) {
      s.box(glass, d * 1.43, 4.29, -1.25, 1.2, 0.18, 3.19);
      s.box(steel, d * 2.99, 1.64, 2.4, 0.41, 3.28, 0.43);
      for (const x of [1.71, 2.43])
        s.box(amber, d * x, 0.15, 2.33, 0.11, 0.06, 2.63);
      s.box(roof[0], d * 2.11, 1.15, 0.91, 1.29, 1.96, 0.21);
      for (let j = 0; j < 4; j++)
        s.box(concrete, d * 2.11, 0.48 + j * 0.39, 1.05, 1.07, 0.31, 0.14);
    }
    s.box(amber, 0, 3.47, 2.4, 6.78, 0.52, 0.62);
    s.box(steel, 1.46, 3.06, 2.4, 0.82, 0.39, 0.77);
    s.log(steel, [1.46, 3, 2.4], [1.46, 1.82, 2.4], 0.063);
    s.box(amber, 1.46, 1.74, 2.4, 0.39, 0.32, 0.38);
  } else if (k === 17) {
    shed(s, -1.39, -1.12, 3.89, 3.29, 4.26);
    for (const z of [-2, 1.06]) {
      s.log(white, [2.15, 0.56, z], [2.15, 3.66, z], 1.22);
      for (const y of [1.25, 3.26]) s.box(steel, 2.15, y, z, 2.49, 0.18, 1.11);
      s.box(amber, 2.15, 2.32, z + 1.17, 0.71, 0.71, 0.11).rotation.z =
        Math.PI / 4;
      s.log(steel, [2.15, 4.64, z], [2.15, 5.08, z], 0.33);
      s.box(roof[1], 2.15, 5.12, z, 1.08, 0.16, 1.08);
    }
    for (let i = 0; i < 3; i++) {
      s.box("#916e48", -2.64 + i * 0.94, 0.55, 2.32, 0.82, 0.81, 1.31);
      s.box(amber, -2.64 + i * 0.94, 0.97, 2.32, 0.19, 0.05, 1.33);
    }
  } else {
    shed(s, 1.21, -0.91, 4.56, 3.62, 5.12);
    const vent = steelVent();
    for (const [x, z, h] of [
      [vent.x, vent.z, vent.y],
      [-2.65, -0.48, 5.46],
    ]) {
      s.box(steel, x, h / 2, z, 1.22, h, 1.24);
      for (const dy of [0.4, 1.31])
        s.box("#c55642", x, h - dy, z, 1.27, 0.45, 1.29);
      s.box(concrete, x, h - 0.12, z, 1.34, 0.24, 1.35);
      s.box(steel, x, h, z, 0.91, 0.05, 0.92);
      s.log(concrete, [x, 2.52, z], [-0.89, 2.52, z], 0.27);
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.53 + j * 0.78;
      s.log("#788892", [-3.23, y, 1.77], [-1.42, y, 1.77], 0.41);
      s.ball(steel, -1.01, y, 1.77, 0.069, 0.51, 0.51);
    }
    for (let i = 0; i < 3; i++)
      s.box("#f19843", 1.24, 0.49 + i * 0.41, 1.97, 1.97, 0.25, 0.23);
  }
}

export function treeNursery(s: Sculpt) {
  shed(s, -1.8, -1.11, 3.35, 2.78, 4.05);
  for (let i = 0; i < 5; i++) {
    const z = -2.69 + i * 0.74;
    s.box("#87c3bf", 1.84, 1.03, z, 3.06, 2.05, 0.72);
    for (const d of sides)
      s.box("#b0dad2", 1.84 + d * 0.765, 2.32, z, 1.65, 0.14, 0.72).rotation.z =
        -d * 0.35;
  }
  for (const x of [0.29, 3.39])
    s.box(millRoof[0], x, 1.95, -1.21, 0.17, 0.23, 3.92);
  s.box(millRoof[1], 1.84, 2.64, -1.21, 0.25, 0.16, 3.91);
  for (let i = 0; i < 3; i++)
    s.box(C.wood, -1.8, 3.1, -2 + i * 0.9, 2.51, 0.13, 0.19);
  for (const x of [0.72, 1.83, 2.94]) {
    s.box(steel, x, 0.21, 0.97, 1, 0.41, 0.76);
    s.ball(C.leafDark, x, 0.66, 0.97, 0.94, 0.87, 0.91, 5);
  }
}

// The hoist mount is shared with the shaft animation in workplaces.ts.
export function mineHead(s: Sculpt, coal: boolean) {
  const h = coal ? 5.85 : 4.85;
  for (const d of sides) {
    const x = d * 2.74;
    s.box(steel, x, h / 2, -0.68, 0.54, h, 0.59);
    s.box(amber, x, 1.15, -0.68, 0.6, 0.35, 0.64);
    for (const a of sides)
      s.log(concrete, [x, 0.28, -0.73 + a * 1.68], [x, h - 0.43, -0.68], 0.14);
    s.box(steel, x, 0.35, -0.67, 1.09, 0.7, 3.92);
    if (coal) {
      s.box("#4c5961", x, 1.29, -3.04, 1.74, 2.58, 1.18);
      for (let i = 0; i < 4; i++)
        s.rock(
          "#2d3138",
          x + ((i % 2) - 0.5) * 0.8,
          2.62,
          -3.27 + 0.54 * Math.floor(i / 2),
          1,
          0.86,
          0.84,
          i,
        );
    }
  }
  s.box(coal ? steel : amber, 0, h, -0.69, 6.39, 0.53, 0.9);
  s.box(millRoof[1], 0, h + 0.34, -0.67, 6.61, 0.21, 1.29);
  s.box(steel, 0.71, (h + 4.42) / 2, -0.65, 1.04, h - 4.42, 0.96);
  s.box(amber, 0.71, 4.52, -0.65, 1.17, 0.26, 1);
  if (coal) {
    s.box(amber, -1.49, 4.98, -0.7, 1.75, 1.38, 1.21);
    s.box(glass, -1.49, 5.12, -0.7, 1.82, 0.68, 1.26);
    for (let i = -2; i <= 2; i++)
      s.box("#2b343a", i * 0.56, 0.42, -3.15, 0.46, 0.54, 1);
  } else {
    s.box(white, -1.7, 4.18, -0.69, 1.47, 0.86, 1.24);
    s.box(glass, -1.7, 4.22, -0.69, 1.49, 0.49, 1.29);
  }
}

export function timberMill(scene: Scene): WorkplaceModel {
  const s = new Sculpt(scene);
  shed(s, 0, -1.79, 6.76, 3.42, 3.15);
  for (let i = -2; i <= 2; i++)
    s.box(glass, i * 1.14, 3.75, -1.8, 0.99, 0.19, 2.39);
  for (const x of [-3, 3]) s.box(steel, x, 0.55, 1.93, 0.36, 1.1, 1.48);
  for (const z of [1.22, 2.64]) s.box(amber, 0, 1.08, z, 7.14, 0.28, 0.24);
  for (let i = -6; i <= 6; i++)
    s.log(concrete, [i * 0.54, 1.13, 1.36], [i * 0.54, 1.13, 2.52], 0.13);
  for (const z of [0.86, 3]) {
    s.box(steel, 0.18, 1.56, z, 0.36, 3.12, 0.32);
    s.box(amber, 0.18, 2.62, z, 0.81, 0.62, 0.48);
  }
  s.box(millRoof[1], 0.18, 3.12, 1.93, 1.05, 0.28, 2.62);
  const timber = new Sculpt(scene);
  timber.log(C.wood, [-1.3, 0, 0], [1.3, 0, 0], 0.36);
  for (const d of sides)
    timber.ball("#e8bf80", d * 1.64, 0, 0, 0.11, 0.54, 0.54);
  const log = timber.finish("Timber feed");
  log.position.set(-1.36, 1.61, 1.92);
  const press = new Sculpt(scene);
  press.box(steel, 0, 0, 0, 0.55, 0.44, 1.52);
  press.box(amber, 0, -0.22, 0, 0.39, 0.17, 1.46);
  const head = press.finish("Mill carriage");
  head.position.set(0.18, 2.53, 1.93);
  let speed = 0,
    phase = 0,
    last = 0;
  return {
    model: s.finish("Automated sawmill"),
    parts: [log, head],
    update(data, offset) {
      speed = 0;
      for (let i = 0; i < 3; i++)
        if (data[offset + 1 + 2 * i] >= 0 && data[offset + 2 + 2 * i] > 0)
          speed += 1.15;
    },
    animate(time) {
      phase += Math.max(0, Math.min(0.1, time - last)) * speed;
      last = time;
      log.position.x = -1.38 * Math.cos(phase);
      head.position.y = 2.51 + 0.16 * Math.cos(phase * 2);
    },
  };
}
