import { roofs } from "./roof-colors";
import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { C, Sculpt } from "./clay";
import { GUNPOWDER_BUILDINGS } from "../game/ages";
import { pitchedRoof } from "./medieval-buildings";

const plaster = "#e7bc87",
  pale = "#f8e3b8",
  sandstone = "#c99f77",
  teal = "#216e68",
  gold = "#e9b64d",
  brick = "#b95937",
  ink = "#39373b";

const sides = [-1, 1];
export const bastionDeck = (keep: boolean) => (keep ? 5.8 : 4.85);
export const gunpowderFlue = (kind: number) =>
  kind === 18
    ? new Vector3(1.95, 6.52, -1.83)
    : kind === 0
      ? new Vector3(1.37, 5.9, -1.15)
      : kind === 12
        ? new Vector3(-2, 6.53, -1.65)
        : undefined;

function arch(s: Sculpt, x: number, z: number, r = 0.86, y = 1.48) {
  s.box("#453023", x, y / 2, z, 2 * r, y, 0.16);
  s.ball("#453023", x, y, z, 2 * r, 2 * r, 0.18, 12);
  for (const side of sides)
    s.box(pale, x + side * (r + 0.09), y / 2, z, 0.2, y, 0.28);
  for (let i = 0; i < 9; i++) {
    const a = (Math.PI * (i + 0.5)) / 9;
    s.box(
      i === 4 ? gold : pale,
      x + (r + 0.09) * Math.cos(a),
      y + (r + 0.09) * Math.sin(a),
      z,
      0.23,
      r * 0.37,
      0.3,
    ).rotation.z = a;
  }
}
function windowPair(s: Sculpt, x: number, y: number, z: number, side: number) {
  s.box(ink, x, y, z, 0.61, 0.92, 0.16);
  for (const sign of sides)
    s.box(s.team, x + sign * 0.44, y, z, 0.24, 0.99, 0.14);
  s.box(pale, x, y - 0.5, z, 1.3, 0.12, 0.33);
  s.box(gold, x, y, z + side * 0.09, 0.065, 0.9, 0.03);
  s.box(gold, x, y + 0.11, z + side * 0.09, 0.6, 0.055, 0.03);
}
// Shallow tiled gables, with trim and shutters visible from both camera directions.
function villa(
  s: Sculpt,
  w: number,
  d: number,
  z: number,
  h: number,
  roof = 1.25,
  paint = plaster,
  roofTiles = roofs.army,
) {
  s.box(paint, 0, h / 2, z, w, h, d);
  for (const y of [0.22, h - 0.13])
    s.box(y < 1 ? sandstone : pale, 0, y, z, w + 0.19, 0.33, d + 0.21);
  for (const side of sides) {
    const end = z + (side * d) / 2;
    if (side < 0 && w > 5) {
      for (const x of [-0.78, 0.78]) windowPair(s, x, h - 1.1, end, side);
      s.box(pale, 0, h - 1.76, end, w + 0.08, 0.14, 0.27);
    }
    for (const dir of sides) {
      s.box(pale, dir * (w / 2 - 0.14), h / 2, end, 0.39, h, 0.29);
      windowPair(s, dir * (w / 2 - 0.99), h - 1.1, end, side);
      s.box(
        teal,
        (side * w) / 2,
        h - 1.14,
        z + dir * d * 0.26,
        0.16,
        1.04,
        0.74,
      );
      s.box(
        pale,
        (side * w) / 2,
        h - 1.71,
        z + dir * d * 0.26,
        0.3,
        0.14,
        0.95,
      );
    }
    if (roof > 0)
      for (let j = 0; j < 7; j++)
        s.box(
          paint,
          0,
          h + (roof * (j + 0.49)) / 7,
          end,
          w * (1 - j / 7),
          roof / 7 + 0.025,
          0.12,
        );
  }
  if (roof > 0) pitchedRoof(s, 0, h, z, w + 0.55, d + 0.56, roof, roofTiles);
}
function crate(s: Sculpt, x: number, z: number, y = 0.43) {
  s.box(C.woodLight, x, y, z, 0.85, 0.85, 0.85);
  for (const dx of [-0.26, 0.26]) s.box(C.wood, x + dx, y, z, 0.09, 0.91, 0.9);
  s.box(C.wood, x, y, z + 0.44, 0.084, 0.95, 0.05).rotation.z = 0.62;
}
function drum(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  d: number,
  h: number,
  c: string,
) {
  s.add(
    MeshBuilder.CreateCylinder(
      "clay drum",
      { height: h, diameter: d, tessellation: 16 },
      s.scene,
    ),
    c,
    x,
    y,
    z,
  );
}
function cupola(s: Sculpt, y: number, z: number) {
  drum(s, 0, y + 0.34, z, 3.8, 0.79, pale);
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6;
    s.box(
      teal,
      1.89 * Math.sin(a),
      y + 0.38,
      z + 1.89 * Math.cos(a),
      0.34,
      0.49,
      0.11,
    ).rotation.y = a;
  }
  s.ball(roofs.care[1], 0, y + 0.65, z, 4.27, 3.73, 4.27, 14);
  s.ring(teal, 0, y + 0.75, z, 4.24, 0.19);
  s.ring(gold, 0, y + 0.92, z, 4.22, 0.065);
  drum(s, 0, y + 2.55, z, 0.63, 0.54, pale);
  s.ball(teal, 0, y + 2.82, z, 0.89, 0.51, 0.89);
  s.log(gold, [0, y + 2.97, z], [0, y + 3.46, z], 0.085);
  s.ball(gold, 0, y + 3.43, z, 0.29, 0.29, 0.29);
}
function civic(s: Sculpt, academy: boolean) {
  villa(
    s,
    6.93,
    5.24,
    -0.91,
    4.02,
    academy ? 0 : 1.04,
    plaster,
    roofs.government,
  );
  arch(s, 0, 1.76);
  for (let j = 0; j < 4; j++)
    s.box(
      j % 2 ? pale : sandstone,
      0,
      0.07 + j * 0.12,
      3.34 - j * 0.35,
      4.16 - 0.24 * j,
      0.18,
      0.44,
    );
  for (const x of [-1.76, -1.23, 1.23, 1.76]) {
    drum(s, x, 1.72, 2.34, 0.33, 3.18, pale);
    for (const y of [0.36, 3.06])
      s.box(sandstone, x, y, 2.34, 0.49, 0.24, 0.49);
  }
  s.box(pale, 0, 3.36, 2.16, 4.36, 0.41, 1.4);
  if (academy) {
    s.box(pale, 0, 4.08, -0.91, 7.23, 0.25, 5.59);
    cupola(s, 4.14, -0.91);
    for (const dir of sides)
      for (const x of [-3.24, 3.24]) {
        const z = dir * 2.52 - 0.91;
        drum(s, x, 4.47, z, 0.47, 0.68, pale);
        s.ball(gold, x, 4.89, z, 0.41, 0.42, 0.41);
      }
    s.box(s.team, 0, 3.41, 2.91, 1.8, 1.1, 0.12);
    for (const side of sides)
      s.box(pale, side * 0.34, 3.39, 3, 0.64, 0.65, 0.14).rotation.z =
        side * 0.16;
  } else {
    // Clear the high rear ridge and leave a band of masonry below the eaves.
    const dialY = 6.48,
      eaves = dialY + 1.5,
      base = 3.58;
    s.box(pale, 0, (eaves + base) / 2, 0.54, 2.19, eaves - base, 2.13);
    s.box(sandstone, 0, eaves - 0.18, 0.54, 2.34, 0.16, 2.28);
    for (const side of sides) {
      const z = 0.54 + side * 1.1;
      s.ball(ink, 0, dialY, z, 1.67, 1.67, 0.24, 16);
      s.ball(gold, 0, dialY, z + side * 0.11, 1.45, 1.45, 0.13, 16);
      const face = z + side * 0.2;
      s.log(ink, [0, dialY + 0.49, face], [0, dialY, face], 0.062);
      s.log(ink, [0, dialY, face], [side * 0.35, dialY - 0.14, face], 0.055);
    }
    pitchedRoof(s, 0, eaves, 0.54, 2.6, 2.53, 0.88, roofs.government);
    s.log(gold, [0, eaves + 0.88, 0.5], [0, eaves + 2.39, 0.5], 0.06);
    s.box(s.team, 0.74, eaves + 1.95, 0.5, 1.48, 0.77, 0.1);
    s.box(gold, 0.64, eaves + 1.95, 0.56, 0.42, 0.42, 0.06).rotation.z = 0.785;
  }
}
function bastion(s: Sculpt, keep: boolean) {
  const h = bastionDeck(keep),
    w = keep ? 6.44 : 4.59;
  for (let j = 0; j < 6; j++) {
    const d = w + (5 - j) * 0.129;
    s.box(
      [sandstone, "#d4b28d", "#dec29f"][j % 3],
      0,
      (h * (j + 0.5)) / 6,
      0,
      d,
      h / 6 + 0.01,
      d,
    );
    for (const side of sides)
      for (const dir of sides)
        s.box(
          j % 2 ? pale : sandstone,
          side * d * 0.466,
          (h * (j + 0.5)) / 6,
          dir * d * 0.466,
          0.69,
          h / 6 + 0.02,
          0.69,
        ).rotation.y = Math.PI / 4;
  }
  arch(s, 0, w / 2 + 0.34, 0.68, 1.17);
  s.box(pale, 0, h - 0.13, 0, w + 0.57, 0.26, w + 0.57);
  for (const side of sides) {
    for (const x of [-1, 0, 1]) {
      s.box(
        roofs.army[1],
        x * w * 0.32,
        h + 0.22,
        side * w * 0.5,
        w * 0.21,
        0.48,
        0.41,
      );
      s.box(
        roofs.army[1],
        side * w * 0.5,
        h + 0.22,
        x * w * 0.32,
        0.41,
        0.48,
        w * 0.21,
      );
    }
    s.box(gold, side * w * 0.5, h - 0.46, 0, 0.25, 0.27, w);
    s.box(gold, 0, h - 0.46, side * w * 0.5, w, 0.27, 0.25);
    for (const dir of sides) {
      drum(s, side * w * 0.45, h + 0.11, dir * w * 0.45, 0.93, 0.87, pale);
      drum(s, side * w * 0.45, h + 0.58, dir * w * 0.45, 1.01, 0.14, brick);
    }
  }
  if (keep) {
    s.box(pale, 0, h + 0.94, 0, 1.86, 1.88, 1.86);
    pitchedRoof(s, 0, h + 1.86, 0, 2.36, 2.32, 0.81, roofs.army);
  }
}
function market(s: Sculpt) {
  // Repeat the striped valance on the street-facing back of the market.
  for (let i = -5; i <= 5; i++) {
    const c = i % 2 ? pale : teal;
    s.box(c, i * 0.57, 2.1, -3.69, 0.58, 0.14, 0.57).rotation.x = -0.35;
    s.ball(c, i * 0.57, 1.92, -3.91, 0.58, 0.42, 0.13);
  }
  for (const x of [-2.68, -1.34, 0, 1.34, 2.68])
    s.box(C.wood, x, 0.92, -3.66, 0.15, 1.92, 0.17);
  villa(s, 6.56, 3.77, -1.69, 3.65, 1.06, "#e3ac64", roofs.production);
  arch(s, 0, 0.26);
  for (const end of sides) {
    s.log(C.wood, [end * 3.1, 0, 2.53], [end * 3.1, 2.62, 2.53], 0.105);
    s.ball(gold, end * 3.1, 2.83, 2.53, 0.39, 0.39, 0.39);
    s.box(C.wood, end * 2.15, 0.49, 2.33, 1.86, 0.97, 0.99);
    for (let i = 0; i < 3; i++) {
      const x = end * (1.55 + i * 0.57);
      drum(s, x, 1.08, 2.35, 0.49, 0.37, i % 2 ? C.woodLight : teal);
      s.ball(i % 2 ? gold : brick, x, 1.29, 2.35, 0.45, 0.28, 0.45);
    }
    crate(s, end * 2.69, 0.99);
  }
  for (let i = -5; i <= 5; i++) {
    const c = i % 2 ? pale : teal;
    s.box(c, i * 0.6, 2.93, 1.39, 0.609, 0.17, 2.71).rotation.x = 0.26;
    s.ball(c, i * 0.6, 2.53, 2.69, 0.65, 0.5, 0.18);
  }
  s.log(C.wood, [0, 4.85, -1.66], [0, 6.61, -1.66], 0.078);
  s.box(s.team, 0.83, 6.14, -1.66, 1.67, 0.85, 0.08);
  s.ball(gold, 0.83, 6.14, -1.66, 0.56, 0.56, 0.16);
}
export function gunpowderBuilding(scene: Scene, kind: number, team?: string) {
  const s = new Sculpt(scene, team);
  if (kind === 5 || kind === 13) bastion(s, kind === 13);
  else if (kind === 4 || kind === 15) civic(s, kind === 15);
  else if (kind === 16) market(s);
  else if (kind === 18) {
    villa(s, 6.3, 4, -1.38, 3, 1.16, "#c58456", roofs.production);
    for (const x of [-1.95, 1.95]) {
      const h = x > 0 ? 6.48 : 5.48;
      s.box(brick, x, h / 2, -1.83, 1.08, h, 1.08);
      for (const y of [h - 1.13, h - 0.22])
        s.box("#5c5650", x, y, -1.83, 1.23, 0.25, 1.23);
      s.box(ink, x, h, -1.83, 0.8, 0.06, 0.8);
    }
    arch(s, 0, 0.7, 1.09, 1.2);
    s.box("#bd4b27", 0, 0.72, 0.87, 1.63, 1.41, 0.2);
    s.ball("#f39436", 0, 0.91, 0.9, 1.62, 1.58, 0.22);
    s.box("#ffd680", 0, 0.49, 1.07, 1.37, 0.64, 0.19);
    for (const x of [-0.57, -0.19, 0.19, 0.57])
      s.box(ink, x, 0.93, 1.18, 0.07, 1.76, 0.11);
    for (const x of [-2.4, 2.4]) {
      s.box("#73604c", x, 0.24, 1.75, 1.54, 0.48, 2.12);
      for (let j = 0; j < 6; j++) {
        const z = 1.1 + (j % 3) * 0.65,
          y = 0.64 + Math.floor(j / 3) * 0.32;
        if (x > 0)
          s.box(j % 2 ? "#a8b7c1" : "#7f909f", x, y, z, 1.14, 0.28, 0.49);
        else
          s.rock(
            j % 2 ? "#6d5851" : "#565550",
            x + Math.sin(j) * 0.25,
            y,
            z,
            0.83,
            0.63,
            0.66,
          );
      }
    }
  } else if (kind === 17) {
    villa(s, 6.42, 3.98, -1.37, 3.02, 1.14, "#d7a977", roofs.production);
    arch(s, 0, 0.68);
    // Yellow diamond over the loading bay, raw ore on the left and finished barrels on the right.
    s.box(roofs.production[0], 0, 2.95, 0.88, 2.84, 0.65, 0.19);
    s.box("#ffdc58", 0, 2.96, 1.01, 0.59, 0.59, 0.09).rotation.z = Math.PI / 4;
    for (const x of [-2.5, -1.55]) {
      s.box(C.wood, x, 0.38, 1.85, 0.92, 0.75, 1.44);
      for (const depth of [1.32, 2.38])
        s.box(C.woodLight, x, 0.69, depth, 1, 0.15, 0.14);
      for (let j = 0; j < 7; j++)
        s.rock(
          j % 2 ? "#ffe979" : "#e9b934",
          x + 0.19 * Math.sin(j * 4),
          0.86 + 0.18 * Math.sin(j / 2),
          1.85 + 0.46 * Math.cos(j),
          0.48,
          0.48,
          0.42,
          j,
        );
    }
    for (const x of [1.67, 2.73])
      for (const z of [1.36, 2.46]) {
        drum(s, x, 0.54, z, 0.96, 1.08, C.wood);
        for (const y of [0.23, 0.82]) s.ring(ink, x, y, z, 0.99, 0.09);
      }
    for (const x of [-2.37, 2.37]) {
      s.box(brick, x, 3.41, -2, 0.84, 3.61, 0.83);
      s.box(sandstone, x, 5.21, -2, 1.04, 0.32, 1.03);
      s.box(ink, x, 5.38, -2, 0.65, 0.04, 0.66);
    }
  } else if (kind === 0) {
    villa(s, 4.63, 4.39, -0.25, 4.11, 1.25, plaster, roofs.home);
    arch(s, 0, 1.99, 0.63, 1.32);
    s.box(pale, 0, 2.25, -0.25, 4.82, 0.15, 4.54);
    for (const x of [-1.34, 1.34]) windowPair(s, x, 1.24, -2.46, -1);
    for (const side of sides) {
      const x = side * 1.34;
      s.box(brick, x, 2.52, 2.13, 1.05, 0.24, 0.38);
      for (let j = -1; j < 2; j++)
        s.ball(
          j === 0 ? "#bc4832" : "#5f8847",
          x + j * 0.33,
          2.69,
          2.16,
          0.41,
          0.32,
          0.36,
          5,
        );
    }
  } else if (kind === 1) {
    villa(s, 6.76, 5.28, -0.85, 3.63, 1.32, "#d59d60", roofs.production);
    arch(s, 0, 1.85, 1.25, 1.5);
    for (const side of sides) crate(s, side * 2.36, 2.46);
    for (const x of [-2.54, -1.61, 1.56, 2.49]) crate(s, x, -3.55);
    crate(s, 2.36, 2.46, 1.31);
    crate(s, -1.55, 3.27);
    s.box(s.team, 0, 3.51, 2.28, 4.18, 0.19, 1.44).rotation.x = 0.21;
  } else if (kind === 2) {
    villa(s, 6.79, 3.25, -1.87, 3.16, 1, plaster, roofs.army);
    arch(s, 0, -0.2);
    for (const side of sides) {
      s.box(sandstone, side * 3.35, 0.51, 1.55, 0.29, 1, 3.6);
      s.box(pale, side * 3.35, 1.04, 1.55, 0.41, 0.15, 3.64);
      s.log(C.wood, [side * 2.41, 0, 1.52], [side * 2.41, 1.87, 1.52], 0.13);
      for (let j = 0; j < 3; j++)
        s.ball(
          j % 2 ? pale : brick,
          side * 2.41,
          1.74,
          1.52 + 0.08 * j,
          1.46 - j * 0.49,
          1.46 - j * 0.49,
          0.22,
        );
      s.log(C.wood, [side * 3.36, 0.5, 3.1], [side * 3.36, 3.42, 3.1], 0.072);
      s.box(s.team, side * 2.87, 2.93, 3.1, 1, 0.71, 0.081);
    }
  } else if (kind === 6) {
    villa(s, 6.92, 4.13, -1.24, 2.93, 1.5, "#d4ae84");
    for (const x of [-2.22, 0, 2.22]) arch(s, x, 0.89, 0.85, 1.23);
    for (const side of sides) {
      for (const z of [1.32, 3.36])
        s.log(C.wood, [side * 3.28, 0, z], [side * 3.28, 1.56, z], 0.13);
      for (const y of [0.57, 1.2])
        s.log(
          C.woodLight,
          [side * 3.28, y, 1.32],
          [side * 3.28, y, 3.36],
          0.095,
        );
      s.ring(C.wood, side * 2.24, 1, 1.49, 1.72, 0.2).rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++)
        s.box(C.woodLight, side * 2.24, 1, 1.49, 0.12, 1.73, 0.11).rotation.z =
          (i * Math.PI) / 4;
    }
  } else if (kind === 9) {
    villa(s, 6.51, 5.55, -0.58, 3.32, 1.53, pale, roofs.care);
    arch(s, 0, 2.24);
    for (const side of sides) {
      s.box(s.team, 0, 3.78, -0.58 + side * 3.09, 1.61, 1.51, 0.13);
      for (const a of [0, Math.PI / 2])
        s.box(pale, 0, 3.78, -0.58 + side * 3.19, 0.34, 1.14, 0.11).rotation.z =
          a;
      for (let j = 0; j < 3; j++)
        s.ball(
          "#699452",
          side * (1.69 + j * 0.65),
          0.37,
          2.81,
          0.94,
          0.94,
          0.94,
          6,
        );
    }
  } else if (kind === 12) {
    villa(s, 6.78, 4.62, -1.09, 3.41, 1.07, "#b46c51", roofs.army);
    arch(s, 0, 1.27, 1.14);
    for (const side of sides) {
      drum(s, side * 2.17, 0.73, 1.92, 1.88, 1.52, ink);
      drum(s, side * 2.17, 1.55, 1.92, 2.03, 0.22, "#8f5440");
      drum(s, side * 2.17, 1.69, 1.92, 1.63, 0.15, "#ffad38");
      for (let i = 0; i < 3; i++)
        s.ball(
          i % 2 ? gold : "#ea6129",
          side * 2.17 + (i - 1) * 0.34,
          1.82,
          1.93,
          0.44,
          0.63,
          0.47,
          6,
        );
    }
  }
  const flue = gunpowderFlue(kind);
  if (flue) {
    const { x, y, z } = flue,
      w = kind === 12 ? 1.29 : 0.76;
    s.box(brick, x, y - 1.71, z, w, 3.31, w);
    s.box(pale, x, y - 0.21, z, w + 0.21, 0.33, w + 0.21);
    s.box(ink, x, y - 0.035, z, w * 0.76, 0.09, w * 0.76);
  }
  return s.finish(GUNPOWDER_BUILDINGS[kind]);
}
