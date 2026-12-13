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
    // Compact two-wheel profile with a space for the separate walking crew.
    s.box(graphite, 0, 0.62, 0, 2.11, 0.38, 0.53);
    s.box(team, 0, 0.89, -0.12, 1.32, 0.42, 1.39);
    for (const side of sides) {
      s.box(graphite, 0.32 * side, 0.49, -0.91, 0.24, 0.31, 1.46).rotation.x =
        -0.35;
      s.box(team, 0.69 * side, 1.29, 0.35, 0.64, 1.16, 0.22).rotation.z =
        side * -0.13;
      s.box(ivory, 0.65 * side, 1.67, 0.47, 0.46, 0.085, 0.05);
    }
    s.box("#627477", 0, 1.21, 0.04, 0.74, 0.54, 0.91);
    s.log(graphite, [0, 1.39, 0.17], [0, 1.64, 1.93], 0.205);
    s.box("#4b6166", 0, 1.65, 1.91, 0.58, 0.52, 0.45);
    s.ball("#202831", 0, 1.65, 2.14, 0.33, 0.33, 0.055);
    return s.finish("Modern field artillery");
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
    s.box("#4a5b63", 0, 1.46, -0.05, 1.81, 0.44, 2.46);
    s.box(team, 0, 1.88, -0.43, 1.66, 0.68, 1.7);
    s.box(graphite, 0, 2.26, -0.47, 1.12, 0.15, 0.86);
    s.log(graphite, [0, 2, 0.12], [0, 2.74, 2.56], 0.285);
    s.box("#51636b", 0, 2.74, 2.58, 0.74, 0.68, 0.56).rotation.x = -0.29;
    s.ball("#202831", 0, 2.83, 2.85, 0.48, 0.48, 0.08).rotation.x = -0.29;
    for (const side of sides)
      s.box(ivory, 0.84 * side, 1.89, -0.34, 0.08, 0.19, 1.17);
    return s.finish("Mobile heavy artillery");
  }
  s.box("#44585a", 0, 1.35, 0, 1.92, 0.49, 2.91);
  s.box(team, 0, 1.67, 0.98, 1.81, 0.31, 1.07).rotation.x = 0.42;
  cab(s, 0, -0.43, 1.66, 1.69, "#405458");
  for (const d of sides) {
    s.box(graphite, d * 0.84, 1.86, -0.42, 0.11, 0.53, 0.12);
    s.box("#617476", d * 0.93, 1.47, -0.36, 0.18, 0.51, 1.79);
    s.box(team, d * 0.95, 1.48, -0.34, 0.19, 0.16, 1.21);
  }
  s.box(graphite, 0, 1.12, 1.53, 1.03, 0.49, 0.11);
  for (let i = -1; i <= 1; i++)
    s.box("#95aaab", 0, 1.12 + i * 0.13, 1.6, 0.89, 0.053, 0.05);
  s.ball(graphite, 0, 2.4, -0.54, 1.11, 0.31, 1.11, 8);
  s.log(graphite, [-0.65, 2.25, -1.16], [-0.65, 2.98, -1.16], 0.035);
  return s.finish("Armored car");
}
