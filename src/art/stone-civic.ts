import { roofs } from "./roof-colors";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { Sculpt, C } from "./clay";

export function createStoneCivic(scene: Scene, kind: number, team?: string) {
  const s = new Sculpt(scene, team);
  if (kind === 2) {
    // An open practice ring, not a smaller copy of the storehouse.
    s.ball("#ad9566", 0, 0.035, 0.15, 6.6, 0.12, 6.6, 16);
    for (let i = 0; i < 19; i++) {
      const a = 0.5 + (i * (Math.PI * 2 - 1)) / 18,
        x = Math.sin(a) * 3.25,
        z = Math.cos(a) * 3.25;
      s.log(C.wood, [x, 0.04, z], [x, 1.05 + (i % 3) * 0.07, z], 0.13);
      if (i < 18) {
        const next = a + (Math.PI * 2 - 1) / 18;
        for (const y of [0.4, 0.85])
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(next) * 3.25, y, Math.cos(next) * 3.25],
            0.075,
          );
      }
    }
    for (const x of [-1.4, 0.4]) {
      s.log(C.wood, [x, 0.1, -0.8], [x, 2.05, -0.8], 0.13);
      s.log(C.woodLight, [x - 0.65, 1.4, -0.8], [x + 0.65, 1.4, -0.8], 0.11);
      s.ball(C.straw, x, 1.5, -0.65, 0.85, 1.1, 0.4);
      s.ball(s.team, x, 1.5, -0.42, 0.3, 0.4, 0.06);
      s.ball(C.straw, x, 2.16, -0.77, 0.5, 0.5, 0.43);
    }
    // Low single-slope equipment shelter, with visible stone-tipped spears.
    for (const z of [-2.4, 0.5])
      s.log(C.wood, [-2.25, 0, z], [-2.25, 2, z], 0.12);
    for (let i = 0; i < 12; i++)
      s.log(
        roofs.army[i % 3 ? 1 : 2],
        [-3.1, 1.3, -2.5 + i * 0.28],
        [-1.85, 2.12, -2.5 + i * 0.28],
        0.15,
      );
    for (let i = 0; i < 4; i++) {
      const x = 1.6 + i * 0.3;
      s.log(C.wood, [x, 0.1, -2], [x, 2.4, -2], 0.04);
      s.rock(C.stone, x, 2.56, -2, 0.2, 0.4, 0.12);
    }
    s.log(C.woodLight, [1.4, 1, -1.9], [2.8, 1, -1.9], 0.1);
    for (const x of [-0.9, 0.9])
      s.log(C.wood, [x, 0, 3.2], [x, 1.8, 3.2], 0.14);
    s.log(C.woodLight, [-1.1, 1.8, 3.2], [1.1, 1.8, 3.2], 0.16);
    s.ball(s.team, 0, 1.7, 3.23, 0.7, 0.5, 0.08);
  } else {
    // A circular hide council lodge with a crown of lashed poles and an open front.
    s.ball("#ba9c74", 0, 0.08, 0, 6.6, 0.16, 6.6, 12);
    for (let i = 0; i < 12; i++) {
      const a = 0.5 + (i * (Math.PI * 2 - 1)) / 11,
        x = Math.sin(a) * 2.65,
        z = Math.cos(a) * 2.65;
      s.log(C.wood, [x, 0.1, z], [x, 2.7, z], 0.16);
      if (z < 0)
        for (let y = 0.4; y < 2.1; y += 0.35)
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(a + 0.3) * 2.65, y, Math.cos(a + 0.3) * 2.65],
            0.08,
          );
    }
    const roof = MeshBuilder.CreateCylinder(
      "stitched hide canopy",
      { diameterTop: 0.3, diameterBottom: 6.7, height: 2.55, tessellation: 24 },
      scene,
    );
    s.add(roof, roofs.government[1], 0, 3.85, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        x = Math.sin(a),
        z = Math.cos(a);
      s.log(
        roofs.government[2],
        [x * 0.18, 5.13, z * 0.18],
        [x * 3.35, 2.59, z * 3.35],
        0.04,
      );
      s.log(
        C.wood,
        [x * 0.1, 4.9, z * 0.1],
        [x * 0.45, 5.6 + (i % 2) * 0.12, z * 0.45],
        0.075,
      );
    }
    s.ring(C.leather, 0, 5.3, 0, 0.4, 0.08);
    for (const x of [-1.9, 1.9]) {
      s.rock(C.stone, x, 1.08, 2.8, 0.8, 2.16, 0.65, x + 4);
      s.ball(s.team, x, 1.35, 3.12, 0.25, 0.65, 0.06);
      s.log(C.woodLight, [x, 0.55, -1.5], [x, 0.55, 1], 0.22);
    }
    s.rock(C.stone, 0, 0.5, -1.5, 1.5, 1, 1.1);
    s.log(C.woodLight, [-1.2, 2.75, 2.6], [1.2, 2.75, 2.6], 0.15);
    s.ball(C.stone, 0, 2.65, 2.68, 0.7, 0.7, 0.12, 8);
  }
  return s.finish(
    kind === 2 ? "Stone training ring" : "Stone government pavilion",
  );
}
