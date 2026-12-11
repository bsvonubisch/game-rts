import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { C, Sculpt } from "./clay";
export function batteredWall(
  s: Sculpt,
  color: string,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
) {
  const m = MeshBuilder.CreateCylinder(
    "tapered earthen wall",
    {
      diameterBottom: Math.SQRT2,
      diameterTop: Math.SQRT2 * 0.86,
      height: h,
      tessellation: 4,
    },
    s.scene,
  );
  m.rotation.y = Math.PI / 4;
  // Align the square before non-uniform scaling, so long wings do not shear.
  m.bakeCurrentTransformIntoVertices();
  s.add(m, color, x, h / 2, z);
  m.scaling.x = w;
  m.scaling.z = d;
}
export function column(s: Sculpt, x: number, z: number, h: number) {
  s.log("#c7c0a9", [x, 0.16, z], [x, h, z], 0.18);
  s.box("#aaa69b", x, 0.13, z, 0.6, 0.26, 0.6);
  s.box("#e2d0aa", x, h - 0.04, z, 0.6, 0.22, 0.6);
}
export function wheel(s: Sculpt, x: number, y: number, z: number, r = 0.65) {
  const rim = s.ring("#646d6a", x, y, z, r * 2, 0.11);
  rim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    s.log(
      C.woodLight,
      [x - Math.cos(a) * r, y - Math.sin(a) * r, z],
      [x + Math.cos(a) * r, y + Math.sin(a) * r, z],
      0.045,
    );
  }
  s.ball(C.wood, x, y, z, 0.22, 0.22, 0.18, 4);
}
export function shade(
  s: Sculpt,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  color = C.cloth,
) {
  const panel = s.box(color, x, y, z, w, 0.09, d);
  panel.rotation.x = 0.1;
  for (const side of [-1, 1])
    s.log(
      C.wood,
      [x + (side * w) / 2, 0, z + d / 2],
      [x + (side * w) / 2, y - 0.1, z + d / 2],
      0.085,
    );
  for (let i = 0; i < Math.ceil(w / 0.35); i++)
    s.log(
      "#d9c4a0",
      [x - w / 2 + i * 0.35, y + 0.04, z - d / 2],
      [x - w / 2 + i * 0.35, y - d * 0.1 + 0.04, z + d / 2],
      0.018,
    );
}
