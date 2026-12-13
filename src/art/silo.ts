import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Sculpt } from "./clay";
import type { WorkplaceModel } from "./workplaces";

const slate = "#334650",
  red = "#b04435",
  ivory = "#f4e3bf",
  brass = "#efab38";
const sides = [-1, 1];
export function disc(
  s: Sculpt,
  color: string,
  y: number,
  d: number,
  height: number,
  z = 0,
  top = d,
) {
  s.add(
    MeshBuilder.CreateCylinder(
      "clay disc",
      { diameterTop: top, diameterBottom: d, height, tessellation: 24 },
      s.scene,
    ),
    color,
    0,
    y,
    z,
  );
}
function shutter(s: Sculpt, side: number) {
  const x = side * 0.945;
  s.box("#812b28", x, 1.15, 0, 1.87, 0.27, 3.8);
  s.box(red, x, 1.32, 0, 1.8, 0.13, 3.68);
  for (const z of [-1.64, 1.64]) s.box(slate, x, 1.4, z, 1.78, 0.13, 0.18);
  for (const z of [-0.82, 0, 0.82]) {
    s.box(ivory, side * 0.64, 1.41, z, 1.24, 0.06, 0.28).rotation.y =
      side * 0.44;
    s.box(brass, side * 1.63, 1.41, z, 0.2, 0.07, 0.53);
  }
}
export function siloBase(s: Sculpt, closed = true) {
  s.box("#999e95", 0, 0.22, 0, 7.77, 0.44, 7.77);
  s.box(slate, 0, 0.54, 0, 7.53, 0.22, 5.51);
  for (const sign of sides) {
    s.box("#6c797b", sign * 2.85, 0.8, 0, 1.72, 0.35, 4.85);
    for (let i = 0; i < 5; i++)
      s.box(slate, sign * 2.89, 0.993, (i - 2) * 0.63, 1.32, 0.05, 0.32);
    for (const z of [-2.19, 2.19])
      s.box(ivory, sign * 2.87, 1.01, z, 1.61, 0.09, 0.13);
    for (const z of [-2.44, 2.44]) {
      s.box(slate, sign * 3.35, 1.28, z, 0.34, 1.44, 0.36);
      s.ball(brass, sign * 3.35, 2.14, z, 0.41, 0.41, 0.41);
    }
    s.box("#d7cdb5", 0, 0.84, sign * 2.14, 4.08, 0.45, 0.42);
    for (let j = -4; j <= 4; j++)
      s.box(
        j % 2 ? slate : brass,
        j * 0.42,
        1.09,
        sign * 2.14,
        0.4,
        0.06,
        0.39,
      );
  }
  disc(s, "#788890", 0.79, 4.29, 0.28);
  disc(s, "#111c26", 0.946, 3.81, 0.05);
  s.ring("#bcb9ab", 0, 0.974, 0, 3.83, 0.14);
  s.ring("#35434a", 0, 0.984, 0, 3.27, 0.09);
  if (closed) for (const d of sides) shutter(s, d);
  // Raised observation room, lit windows and a distinctive striped roof.
  s.box("#c6c7b9", 0, 1.21, -3.04, 4.07, 1.87, 1.41);
  s.box("#376070", 0, 1.86, -3.02, 4.18, 0.72, 1.54);
  for (let i = -2; i <= 2; i++)
    s.box("#80b8c0", i * 0.79, 1.88, -2.23, 0.67, 0.47, 0.06);
  s.box(red, 0, 2.34, -3.02, 4.54, 0.29, 1.78);
  for (const d of sides) s.box(ivory, d * 1.51, 2.51, -3.02, 0.38, 0.06, 1.7);
  for (const d of sides) {
    s.box(slate, d * 2.58, 1.05, 3.07, 1.45, 1.27, 0.86);
    for (let i = 0; i < 4; i++)
      s.box("#788990", d * 2.58, 0.68 + 0.23 * i, 3.53, 1.18, 0.105, 0.1);
  }
}
export function silo(scene: Scene): WorkplaceModel {
  const s = new Sculpt(scene);
  siloBase(s, false);
  const model = s.finish("Recessed ICBM silo");
  const parts = sides.map((d) => {
    shutter(s, d);
    return s.finish("Sliding cover");
  });
  return {
    model,
    parts,
    update() {},
    open(fraction) {
      parts.forEach(
        (part, i) => (part.position.x = sides[i] * 1.87 * fraction),
      );
    },
  };
}

export function clayRocket(scene: Scene) {
  const s = new Sculpt(scene);
  disc(s, ivory, 0, 1.15, 4.35);
  disc(s, red, 2.93, 1.18, 1.53, 0, 0.09);
  disc(s, slate, -2.23, 1.34, 0.42);
  for (const y of [-1.71, 1.65]) disc(s, red, y, 1.18, 0.46);
  for (const y of [-1.23, 1.26]) disc(s, brass, y, 1.17, 0.12);
  for (const d of sides) {
    s.box(red, d * 0.68, -1.7, 0, 0.5, 1.31, 0.14).rotation.z = d * 0.33;
    s.box(red, 0, -1.7, d * 0.68, 0.14, 1.31, 0.5).rotation.x = -d * 0.33;
  }
  return s.finish("Starfall");
}
