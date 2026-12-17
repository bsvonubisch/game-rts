import { roofs } from "./roof-colors";
import type { Scene } from "@babylonjs/core/scene";
import { pitchedRoof } from "./medieval-buildings";
import { C, Sculpt } from "./clay";

const limestone = "#c0b49a",
  lintel = "#938a78",
  slate = "#495f62",
  teal = "#367e72",
  cream = "#f9dda2";
function canopy(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  tile: string,
) {
  for (const side of [-1, 1]) {
    const pitch = 0.48,
      h = w * 0.25;
    s.box(
      tile,
      x + side * w * 0.25,
      y + h * 0.5,
      z,
      w * 0.57,
      0.16,
      d,
    ).rotation.z = -side * pitch;
    const n = Math.ceil(w * 1.6);
    for (let j = side === 1 ? 1 : 0; j <= n; j++) {
      const u = j / n;
      s.log(
        j % 3 === 0 ? "#537c7b" : tile,
        [x + side * u * w * 0.5, y + h * (1 - u) + 0.1, z - d / 2],
        [x + side * u * w * 0.5, y + h * (1 - u) + 0.1, z + d / 2],
        0.085,
      );
    }
    for (const end of [-1, 1])
      s.log(
        C.wood,
        [x, y + h, z + (end * d) / 2],
        [x + (side * w) / 2, y, z + (end * d) / 2],
        0.1,
      );
  }
  s.log(
    C.woodLight,
    [x, y + w * 0.25 + 0.1, z - d * 0.52],
    [x, y + w * 0.25 + 0.1, z + d * 0.52],
    0.13,
  );
}
function herb(s: Sculpt, x: number, z: number) {
  s.ball("#af6743", x, 0.32, z, 0.75, 0.73, 0.75);
  s.ball(C.dark, x, 0.58, z, 0.55, 0.13, 0.55);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    const leaf = s.ball(
      i % 2 ? C.leaf : C.leafDark,
      x + 0.19 * Math.sin(a),
      0.77,
      z + 0.19 * Math.cos(a),
      0.22,
      0.55,
      0.26,
      5,
    );
    leaf.rotation.z = -Math.sin(a) * 0.75;
    leaf.rotation.x = Math.cos(a) * 0.75;
  }
  s.ball(cream, x, 1.08, z, 0.27, 0.25, 0.27);
}
function clinic(s: Sculpt, age: number) {
  const iron = age >= 2;
  const y = iron ? 2.75 : 2.45;
  s.box(iron ? limestone : C.wall, 0, y / 2, -0.95, 6.35, y, 4.4);
  s.box(teal, 0, 0.37, -0.95, 6.47, 0.37, 4.51);
  if (age >= 3) pitchedRoof(s, 0, y, -0.95, 7.1, 5, 1.9, roofs.care);
  else if (iron) canopy(s, 0, y, -0.95, 7.1, 5, roofs.care[1]);
  else {
    s.box(roofs.care[1], 0, y, -0.95, 6.65, 0.31, 4.65);
    for (const side of [-1, 1]) {
      s.box(cream, 3.15 * side, y + 0.22, -0.95, 0.32, 0.5, 4.62);
      s.box(cream, 0, y + 0.22, -0.95 + side * 2.15, 6.4, 0.5, 0.32);
    }
    s.box(teal, 0, y + 0.2, -0.95, 2.3, 0.28, 2.35);
    s.box(cream, 0, y + 0.37, -0.95, 1.75, 0.11, 0.5);
    s.box(cream, 0, y + 0.37, -0.95, 0.5, 0.11, 1.75);
  }
  s.box(C.dark, 0, 1.12, 1.28, 1.52, 2.24, 0.15);
  // The door faces away from the default camera. Repeat the sign at the back.
  s.box(teal, 0, 1.58, -3.2, 1.56, 1.62, 0.16);
  s.box(cream, 0, 1.58, -3.31, 1.18, 0.37, 0.11);
  s.box(cream, 0, 1.58, -3.31, 0.37, 1.18, 0.11);
  for (const side of [-1, 1]) {
    const x = side * 2.15;
    s.box(slate, x, 1.44, -3.18, 1.09, 0.94, 0.12);
    s.box(C.woodLight, x, 0.95, -3.27, 1.35, 0.14, 0.31);
    s.box(C.wood, x, 1.44, -3.27, 0.11, 0.94, 0.08);
    herb(s, x, -3.57);
    s.box(slate, x, 1.44, 1.29, 1.1, 0.94, 0.13);
    s.box(C.woodLight, x, 0.95, 1.42, 1.36, 0.16, 0.34);
    s.log(C.wood, [side * 1.32, 0, 2.98], [side * 1.32, 2.08, 2.98], 0.11);
    for (const z of [1.95, 2.82]) herb(s, x + side * 0.4, z);
    for (const dz of [-1.6, 0])
      s.box(slate, side * 3.2, 1.56, dz, 0.1, 0.76, 0.62);
  }
  for (let i = -3; i <= 3; i++)
    s.box(
      i % 2 ? teal : "#60a796",
      i * 0.44,
      2.36,
      2.15,
      0.45,
      0.16,
      2.15,
    ).rotation.x = 0.24;
  s.box(teal, 0, 2.18, 3.19, 3.18, 0.4, 0.14);
  if (iron) {
    s.box(C.wood, 0, 3.18, 1.6, 1.43, 1.45, 0.22);
    s.box(cream, 0, 3.18, 1.75, 1.04, 0.32, 0.14);
    s.box(cream, 0, 3.18, 1.75, 0.32, 1.04, 0.14);
  }
}
function masonry(s: Sculpt, x: number, w: number, d: number, rows: number) {
  for (let j = 0; j < rows; j++) {
    const count = w < 2 ? 1 : 2 + (j % 2);
    for (let i = 0; i < count; i++) {
      const color = [limestone, "#b5ac99", "#a19989", "#c9bda5"][
        (j * 3 + i) % 4
      ];
      s.box(
        color,
        x + w * ((i + 0.5) / count - 0.5),
        0.24 + j * 0.48,
        0,
        w / count - 0.025,
        0.469,
        d - (j % 2) * 0.04,
      );
    }
  }
  const y = rows * 0.48;
  s.box(lintel, x, y, 0, w, 0.22, d + 0.22);
  for (let j = 0; j < (w < 2 ? 1 : 4); j++) {
    const px = w < 2 ? x : x + ((j - 1.5) * (w - 1)) / 3;
    s.box(limestone, px, y + 0.34, 0, 0.68, 0.59, d);
  }
}
function fort(s: Sculpt, gate: boolean, connections: number, arms?: number[]) {
  if (!gate) {
    if (!(connections & 10)) {
      masonry(s, 0, 4, 1.48, 5);
      return;
    }
    // Corner and T joints own one pier. Each arm ends against the pier
    // instead of running a complete row of battlements through its cap.
    for (let i = 0; i < 4; i++) {
      if (!(connections & (1 << i))) continue;
      const side = i < 2 ? 1 : -1,
        reach = arms?.[i] ?? 2;
      const arm = (
        color: string,
        y: number,
        h: number,
        w: number,
        start: number,
        end: number,
      ) => {
        const offset = (side * (start + end)) / 2,
          length = end - start;
        if (i % 2) s.box(color, 0, y, offset, w, h, length);
        else s.box(color, offset, y, 0, length, h, w);
      };
      for (let j = 0; j < 5; j++)
        arm(
          j % 2 ? limestone : "#a59c8b",
          0.24 + j * 0.48,
          0.469,
          1.48 - (j % 2) * 0.04,
          0.8,
          reach - 0.012,
        );
      arm(lintel, 2.4, 0.22, 1.7, 0.8, reach);
      const count = Math.round((reach - 0.8) / 1.08);
      for (let j = 0; j < count; j++) {
        const span = (reach - 0.8) / count,
          mid = 0.8 + span * (j + 0.5),
          half = Math.min(0.34, span * 0.32);
        arm(limestone, 2.74, 0.59, 1.48, mid - half, mid + half);
      }
    }
    s.box("#a59c8b", 0, 1.32, 0, 1.6, 2.64, 1.6);
    s.box(lintel, 0, 2.68, 0, 1.82, 0.21, 1.82);
    s.box(limestone, 0, 2.99, 0, 1.21, 0.48, 1.21);
    return;
  }
  for (const side of [-1, 1]) {
    masonry(s, side * 1.64, 0.77, 2.5, 8);
    s.box(C.wood, side * 1.26, 1.48, 0, 0.13, 2.96, 2.3);
    for (const face of [-1, 1]) {
      s.box(s.team, side * 1.64, 2.64, face * 1.31, 0.53, 1.32, 0.11);
      s.box(
        cream,
        side * 1.64,
        2.54,
        face * 1.39,
        0.24,
        0.24,
        0.08,
      ).rotation.z = 0.785;
    }
  }
  s.box(C.wood, 0, 3.35, 0, 2.56, 0.5, 2.27);
  s.box(limestone, 0, 3.82, 0, 2.65, 0.48, 2.54);
  for (const x of [-0.57, 0.57]) s.box(limestone, x, 4.24, 0, 0.64, 0.59, 2.45);
}
function workshop(s: Sculpt, medieval: boolean) {
  s.box(lintel, -2.36, 1.44, -0.38, 1.9, 2.88, 5.92);
  s.box(C.wood, -2.36, 1.12, 2.64, 1.05, 2.28, 0.13);
  s.box(C.dark, -2.36, 1.65, 2.75, 0.63, 0.54, 0.12);
  for (const x of [-1.28, 3.18])
    for (const z of [-3, 0, 2.64]) {
      s.box(limestone, x, 0.47, z, 0.62, 0.94, 0.62);
      s.log(C.wood, [x, 0, z], [x, 3.3, z], 0.19);
    }
  for (let i = 0; i < 7; i++)
    s.box(
      i % 2 ? C.wood : C.woodLight,
      0.88,
      0.25 + i * 0.42,
      -3,
      4.66,
      0.4,
      0.22,
    );
  if (medieval) pitchedRoof(s, 0.9, 3.12, -0.25, 5.35, 6.5, 1.67, roofs.army);
  else canopy(s, 0.9, 3.12, -0.25, 5.35, 6.5, roofs.army[1]);
  for (const side of [-1, 1]) {
    s.log(C.wood, [0.94, 1.55, -3.18], [0.94 + side * 2.14, 2.9, -3.18], 0.1);
    s.log(C.wood, [0.94, 1.55, -3.18], [0.94 + side * 2.14, 0.17, -3.18], 0.1);
  }
  s.box(C.dark, -2.36, 1.65, -3.36, 1.06, 0.86, 0.12);
  s.box(C.woodLight, -2.36, 1.16, -3.44, 1.36, 0.15, 0.3);
  for (let j = 0; j < 7; j++)
    s.box("#af5d35", -2.64, 3.14, -3 + j, 2.64, 0.18, 1.04).rotation.z = 0.29;
  s.log(C.woodLight, [-1.42, 3.12, 2.88], [3.3, 3.12, 2.88], 0.18);
  s.log(C.wood, [0.97, 1.62, 2.89], [0.97, 4.36, 2.89], 0.086);
  for (const z of [1.12, -1.32])
    s.log(C.wood, [0.02, 0.16, z], [1.92, 0.16, z], 0.15);
  for (let j = 0; j < 4; j++)
    s.log(
      j % 2 ? C.woodLight : C.wood,
      [0.27 + j * 0.46, 0.5, -2.56],
      [0.27 + j * 0.46, 0.5, 2.26],
      0.21,
    );
  s.box(teal, 0.98, 2.6, 2.94, 1.24, 1.14, 0.11);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    s.log(
      cream,
      [0.98, 2.6, 3.04],
      [0.98 + 0.46 * Math.cos(a), 2.6 + 0.46 * Math.sin(a), 3.04],
      0.046,
    );
    s.log(
      cream,
      [0.98 + 0.46 * Math.cos(a), 2.6 + 0.46 * Math.sin(a), 3.04],
      [
        0.98 + 0.46 * Math.cos(a + 0.785),
        2.6 + 0.46 * Math.sin(a + 0.785),
        3.04,
      ],
      0.063,
    );
  }
}
export function ageBuilding(
  scene: Scene,
  kind: number,
  age: number,
  connections = 0,
  team?: string,
  arms?: number[],
) {
  const s = new Sculpt(scene, team);
  if (kind === 9) clinic(s, age);
  else if (kind === 12) workshop(s, age >= 3);
  else {
    fort(s, kind === 11, connections, arms);
    if (age >= 4 && kind === 11)
      pitchedRoof(s, 0, 4.35, 0, 3.84, 3.17, 0.98, roofs.army);
    else if (age >= 4) {
      s.box("#ddbf90", 0, 3.26, 0, 1.47, 0.22, 1.47);
      s.box("#256965", 0, 3.46, 0, 0.98, 0.17, 0.98);
      s.ball("#d9a647", 0, 3.67, 0, 0.48, 0.48, 0.48, 6);
    } else if (age >= 3 && kind === 11)
      pitchedRoof(s, 0, 4.35, 0, 3.84, 3.17, 0.98, roofs.army);
  }
  return s.finish(
    ["herbal courtyard", "stone wall", "guarded arch", "siege workshop"][
      kind - 9
    ],
  );
}
