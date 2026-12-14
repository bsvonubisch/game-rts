import type { Scene } from "@babylonjs/core/scene";
import { Sculpt } from "./clay";

const graphite = "#323e47",
  glass = "#6596a5",
  lamp = "#ffdf87",
  ivory = "#efe7cc",
  yellow = "#eea532";
const sides = [-1, 1];

function cab(
  s: Sculpt,
  x: number,
  z: number,
  w: number,
  d: number,
  paint: string,
) {
  s.box(glass, x, 1.71, z, w, 0.93, d);
  s.box(paint, x, 2.24, z, w + 0.14, 0.17, d + 0.17);
  for (const side of sides) {
    for (const end of sides)
      s.box(
        graphite,
        x + (side * (w - 0.08)) / 2,
        1.76,
        z + (end * (d - 0.08)) / 2,
        0.106,
        0.98,
        0.11,
      );
    s.box(paint, x + (side * w) / 2, 1.55, z, 0.09, 0.13, d);
  }
}

export function modernVehicle(scene: Scene, kind: number, team: string) {
  const s = new Sculpt(scene);
  if (kind === 11) {
    // The asymmetric cab and bright rear deck read distinctly from the tank.
    s.box(graphite, 0, 0.64, -0.23, 1.96, 0.32, 4);
    s.box(team, 0, 1.03, -0.23, 2, 0.54, 3.98);
    cab(s, 0, 1.07, 1.82, 1.21, team);
    s.box(graphite, 0, 1.05, 1.81, 1.08, 0.46, 0.12);
    s.box(ivory, 0, 0.7, 1.8, 2.1, 0.13, 0.19);
    for (const side of sides) {
      s.box(lamp, side * 0.76, 1.05, 1.79, 0.3, 0.24, 0.15);
      s.box("#d44e32", side * 0.77, 0.94, -2.24, 0.24, 0.2, 0.09);
      s.box(graphite, side * 0.99, 1.2, -1.16, 0.34, 0.16, 2.26);
      s.ball("#d98538", side * 0.66, 2.42, 1.16, 0.19, 0.24, 0.19, 7);
    }
    s.box("#42565b", 0, 1.51, -0.94, 1.87, 0.58, 1.78);
    for (const side of sides) {
      const x = 0.56 * side;
      s.box("#32434b", x, 2.02, -0.98, 1.01, 0.96, 2.62).rotation.x = -0.42;
      s.box(team, x, 2.12, -1.02, 1.06, 0.87, 2.15).rotation.x = -0.42;
      s.box(ivory, x, 2.34, -0.52, 1.09, 0.89, 0.19).rotation.x = -0.42;
      for (const row of [-1, 1])
        for (const col of [-1, 1]) {
          s.ball(
            "#f0643b",
            x + col * 0.23,
            2.59 + row * 0.19,
            0.25 - row * 0.09,
            0.34,
            0.32,
            0.34,
            7,
          );
          s.ball(
            "#142933",
            x + col * 0.23,
            1.48 + row * 0.19,
            -2.19 - row * 0.09,
            0.34,
            0.32,
            0.2,
            7,
          );
        }
    }
    return s.finish("Rocket truck");
  }
  const builder = kind === 14,
    heavy = kind === 16;
  const color = builder ? yellow : team;
  s.box(graphite, 0, 0.61, 0, 1.91, 0.33, 3.14);
  s.box(color, 0, 1.04, 0, 1.92, 0.59, 3.04);
  for (const side of sides) {
    s.box(graphite, side * 0.94, 1.23, 0, 0.45, 0.13, 2.85);
    s.box(lamp, side * 0.68, 0.95, 1.55, 0.29, 0.17, 0.1);
    s.box("#b64a3b", side * 0.71, 0.86, -1.55, 0.26, 0.14, 0.08);
  }
  if (builder) {
    // Offset glazed cab, lift arms and a wide scoop, facing local +Z.
    cab(s, -0.27, -0.46, 1.22, 1.49, yellow);
    s.box(team, -0.27, 2.34, -0.46, 0.55, 0.045, 1.61);
    s.box(graphite, 0.61, 1.51, -0.87, 0.52, 0.56, 1.08);
    s.ball("#f87b32", -0.27, 2.48, -0.77, 0.27, 0.25, 0.27);
    for (const side of sides) {
      s.box(yellow, side * 0.72, 1.42, 0.84, 0.21, 0.23, 1.36).rotation.x =
        0.47;
      s.box(yellow, side * 0.72, 1.11, 1.53, 0.21, 0.22, 1.01).rotation.x =
        0.77;
      s.box(yellow, side * 1.11, 0.73, 1.96, 0.14, 0.76, 0.93);
    }
    s.box(yellow, 0, 0.77, 1.62, 2.29, 0.82, 0.16).rotation.x = -0.24;
    s.box(graphite, 0, 0.31, 2, 2.37, 0.13, 0.95);
    for (let j = -3; j <= 3; j++)
      s.box(yellow, j * 0.33, 0.3, 2.48, 0.21, 0.11, 0.25);
    return s.finish("Wheel loader");
  }
  if (heavy) {
    // Low tracked hull and a broad, rounded silhouette, distinct from field artillery.
    s.box("#536469", 0, 1.3, 0, 2.38, 0.29, 3.28);
    s.box(team, 0, 1.34, 1.39, 2.21, 0.26, 0.68).rotation.x = 0.34;
    for (const side of sides) {
      s.box(graphite, side * 0.95, 0.55, 0, 0.62, 1, 3.22);
      s.box(team, side * 1.17, 1.08, 0, 0.35, 0.29, 3.38);
      s.box(ivory, side * 1.36, 1.08, -0.32, 0.04, 0.18, 0.62);
      s.box(lamp, side * 0.89, 1.19, 1.71, 0.31, 0.16, 0.08);
      for (const end of sides)
        s.box(
          graphite,
          side * 0.95,
          0.68,
          end * 1.58,
          0.61,
          0.56,
          0.47,
        ).rotation.x = end * 0.59;
    }
    s.ball(team, 0, 1.75, -0.24, 2.25, 1.12, 2.38, 12);
    s.log(graphite, [0, 1.85, 0.56], [0, 2.02, 2.64], 0.185);
    s.log("#657574", [0, 1.99, 2.34], [0, 2.03, 2.73], 0.245);
    s.ball("#202831", 0, 2.03, 2.74, 0.34, 0.34, 0.06);
    s.log(graphite, [-0.27, 2.19, -0.37], [-0.27, 2.35, -0.37], 0.44);
    s.ball(team, -0.27, 2.36, -0.37, 0.78, 0.13, 0.78);
    s.box(ivory, 0.46, 2.18, -0.21, 0.25, 0.14, 0.72);
    return s.finish("Tank");
  }
  // High personnel compartment, inset viewports and twin roof hatches.
  s.box("#44585a", 0, 1.6, -0.38, 1.97, 0.91, 2.28);
  s.box(team, 0, 2.09, -0.38, 2.04, 0.2, 2.33);
  s.box(ivory, 0, 2.2, -1.34, 1.84, 0.045, 0.15);
  s.box(team, 0, 1.52, 1.03, 1.91, 0.54, 1.01).rotation.x = 0.37;
  s.box(glass, 0, 1.86, 0.79, 1.76, 0.39, 0.2).rotation.x = 0.32;
  s.box(graphite, 0, 1.84, 0.85, 0.11, 0.44, 0.17).rotation.x = 0.32;
  s.box(graphite, 0, 1.13, 1.53, 1.06, 0.39, 0.13);
  for (const d of sides) {
    s.box(team, d * 0.49, 1.41, -1.54, 0.87, 1.18, 0.12);
    s.box(ivory, d * 0.49, 1.56, -1.61, 0.64, 0.14, 0.04);
    s.box(team, d * 0.99, 1.5, -0.4, 0.15, 0.25, 2.09);
    for (const z of [-1.12, -0.45, 0.22])
      s.box(glass, d * 0.99, 1.83, z, 0.07, 0.22, 0.46);
    s.ball(graphite, 0, 2.19, -0.38 + d * 0.51, 1.14, 0.24, 0.87, 8);
  }
  s.log(graphite, [-0.76, 2.16, -1.26], [-0.76, 2.89, -1.26], 0.037);
  return s.finish("Armored carrier");
}
