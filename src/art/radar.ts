import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Sculpt } from "./clay";
import { roofs } from "./roof-colors";
import type { WorkplaceModel } from "./workplaces";

// The entire dish moves as one part. The station shares the existing building
// animation pass, so unfinished or out-of-view sites cost no animation work.
export function radarStation(scene: Scene, age: number): WorkplaceModel {
  const modern = age >= 6,
    s = new Sculpt(scene),
    dish = new Sculpt(scene);
  const dark = "#334653",
    white = "#e6e9dc",
    wall = modern ? "#aac0bf" : "#aa6445",
    accent = modern ? "#62c6cd" : "#ebbb64",
    trim = modern ? "#778c99" : "#744c37";
  s.box("#7d8584", 0, 0.16, 0, 7.48, 0.32, 7.51);
  s.box(wall, 0, 1.52, 0.01, 6.51, 2.52, 5.97);
  s.box(dark, 0, 1.35, 3.04, 1.72, 2.13, 0.12);
  s.box(accent, 0, 2.55, 3.08, 1.79, 0.12, 0.14);
  s.box(roofs.army[0], 0, 2.85, 0, 6.96, 0.28, 6.43);
  s.box(roofs.army[1], 0, 3.03, 0, 6.63, 0.16, 6.1);
  for (const d of [-1, 1]) {
    s.box(trim, d * 3.13, 1.54, 3, 0.24, 2.47, 0.21);
    for (let i = 0; i < 3; i++) {
      s.box(dark, d * (1.35 + 0.58 * i), 1.85, 3.03, 0.52, 0.91, 0.13);
      s.box("#6c9da1", d * (1.35 + 0.58 * i), 1.85, 3.11, 0.42, 0.71, 0.06);
      s.box(dark, d * 3.27, 1.82, i * 1.63 - 1.6, 0.13, 1.19, 1.26);
      s.box("#729ead", d * 3.36, 1.82, i * 1.63 - 1.6, 0.08, 0.93, 1.04);
    }
    if (!modern)
      for (let j = 0; j < 4; j++)
        s.box(trim, d * 2, 0.57 + j * 0.2, 3.02, 2.16, 0.069, 0.08);
  }
  s.log(dark, [0, 3.04, 0], [0, 3.51, 0], 1.39);
  s.log(white, [0, 3.49, 0], [0, 5.58, 0], 0.7);
  for (const y of [3.7, 4.52])
    s.log("#bc4c3b", [0, y, 0], [0, y + 0.28, 0], 0.72);
  const rim = modern ? 2.91 : 2.54;
  const rise = (r: number) => 0.84 * (r / rim) ** 2;
  if (modern) {
    const shape = Array.from(
      { length: 7 },
      (_, i) => new Vector3((i * rim) / 6, rise((i * rim) / 6), 0),
    );
    dish.add(
      MeshBuilder.CreateLathe(
        "Radar bowl",
        { shape, tessellation: 24, sideOrientation: Mesh.DOUBLESIDE },
        scene,
      ),
      white,
      0,
      0,
      0,
    );
  } else {
    for (let i = 1; i < 5; i++) {
      const r = (i * rim) / 5;
      dish.ring("#cad0b9", 0, rise(r), 0, 2 * r, 0.086);
    }
  }
  dish.ring(modern ? "#82a3b2" : accent, 0, 0.84, 0, 2 * rim, 0.16);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const point = (r: number): [number, number, number] => [
      Math.cos(a) * r,
      rise(r) - (modern ? 0.145 : 0),
      Math.sin(a) * r,
    ];
    for (let j = 0; j < 3; j++)
      dish.log(
        modern ? "#8599a5" : dark,
        point((j * rim) / 3),
        point(((j + 1) * rim) / 3),
        0.059,
      );
    if (i % 4 === 0) dish.log(trim, point(rim * 0.82), [0, 2.17, 0], 0.05);
  }
  dish.ball(dark, 0, 0, 0, 1.31, 1.17, 1.31);
  dish.ball(accent, 0, 2.17, 0, 0.61, 0.55, 0.61);
  const sweep = dish.finish("Rotating radar dish");
  sweep.position.y = 5.61;
  sweep.rotation.x = 0.93;
  sweep.rotation.y = 0.55;
  return {
    model: s.finish("Radar station"),
    parts: [sweep],
    update() {},
    animate(time) {
      sweep.rotation.y = time * (modern ? 0.73 : 0.47);
    },
  };
}
