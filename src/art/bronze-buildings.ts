import { roofColors } from "./roof-colors";
import { batteredWall, shade } from "./building-parts";
import { Scene } from "@babylonjs/core/scene";
import { Sculpt, C } from "./clay";
// Every variant stays within the same simulation footprint and keeps its entrance on +Z.
export function createBronzeBuilding(
  scene: Scene,
  kind: number,
  team?: string,
) {
  const s = new Sculpt(scene, team),
    bronze = "#b47b3d",
    adobe = "#dfbd82",
    trim = roofColors(kind)[2];
  // Building roles are legible from silhouette, even at the normal RTS zoom.
  const room = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color = adobe,
  ) => {
    s.box(color, x, h / 2, z, w, h, d);
    for (const xx of [-w / 2, w / 2])
      for (const zz of [-d / 2, d / 2])
        s.log(color, [x + xx, 0.12, z + zz], [x + xx, h, z + zz], 0.16);
    s.box(roofColors(kind)[1], x, h - 0.02, z, w - 0.2, 0.12, d - 0.2);
    for (const zz of [-d / 2, d / 2])
      s.log(
        trim,
        [x - w / 2, h + 0.12, z + zz],
        [x + w / 2, h + 0.12, z + zz],
        0.17,
      );
    for (const xx of [-w / 2, w / 2])
      s.log(
        trim,
        [x + xx, h + 0.12, z - d / 2],
        [x + xx, h + 0.12, z + d / 2],
        0.17,
      );
  };
  const door = (x: number, z: number, w = 1.1, h = 1.85) => {
    s.box(C.dark, x, h / 2, z, w, h, 0.12);
    for (const side of [-1, 1])
      s.log(
        C.wood,
        [x + side * (w / 2 + 0.1), 0.1, z + 0.08],
        [x + side * (w / 2 + 0.1), h + 0.12, z + 0.08],
        0.12,
      );
    s.log(
      C.woodLight,
      [x - w / 2 - 0.2, h + 0.12, z + 0.08],
      [x + w / 2 + 0.2, h + 0.12, z + 0.08],
      0.14,
    );
  };
  const jar = (x: number, z: number, scale = 1, color = "#bc7049") => {
    s.ball(
      color,
      x,
      0.47 * scale,
      z,
      0.72 * scale,
      0.95 * scale,
      0.72 * scale,
      10,
    );
    s.ring(color, x, 0.89 * scale, z, 0.34 * scale, 0.09 * scale);
    s.ball(C.dark, x, 0.89 * scale, z, 0.26 * scale, 0.04, 0.26 * scale);
  };
  if (kind === 0) {
    // Low L-shaped dwelling with a usable-looking open courtyard and pergola.
    room(0, -1.2, 4.4, 1.9, 2.4, "#ead2a3");
    room(-1.45, 0.75, 1.5, 2.1, 2.4, "#ead2a3");
    door(0.65, -0.23);
    s.box("#c98d5c", 0.75, 0.06, 1.1, 2.6, 0.12, 2.4);
    for (const x of [-0.35, 1.95])
      s.log(C.wood, [x, 0.05, 2.35], [x, 2.05, 2.35], 0.11);
    for (let i = 0; i < 8; i++)
      s.log(
        i % 2 ? C.strawLight : C.straw,
        [-0.5 + i * 0.36, 2.4, -0.05],
        [-0.5 + i * 0.36, 2.12, 2.4],
        0.12,
      );
    jar(-1.65, 2.25);
    jar(2.2, -1.15, 0.85);
    for (const x of [-2.25, -1.65])
      s.log(C.wood, [x, 0.1, 2.2], [x, 2.75, 0.95], 0.065);
    for (let i = 0; i < 7; i++)
      s.log(
        C.woodLight,
        [-2.25, 0.25 + i * 0.36, 2.12 - i * 0.17],
        [-1.65, 0.25 + i * 0.36, 2.12 - i * 0.17],
        0.05,
      );
    s.box(s.team, 0.75, 2.48, -1.15, 1.2, 0.13, 0.8);
    batteredWall(s, "#c89560", -1.55, -1.1, 1.3, 1.3, 3.05);
    s.ball("#bc7049", 1.65, 0.5, 1.5, 0.7, 1, 0.7, 8);
    shade(s, 0.8, 1.2, 2.1, 1.7, 2.3, "#c48f55");
  } else if (kind === 1) {
    // Paired round grain silos behind a broad, low loading shed.
    for (const x of [-1.65, 1.65]) {
      s.ball("#bd7950", x, 1.8, -1.3, 2.65, 3.8, 2.65, 12);
      for (const y of [0.5, 1.15, 1.8, 2.45])
        s.ring("#d69b65", x, y, -1.3, 2.45, 0.11);
      s.ball("#e8c081", x, 3.56, -1.3, 2.7, 0.55, 2.7, 12);
      s.box(C.dark, x, 2.7, 0.01, 0.45, 0.6, 0.1);
    }
    room(0, 1.5, 5.9, 2.1, 1.95, "#cc9161");
    door(0, 2.59, 2.2, 1.65);
    for (const x of [-2.7, 2.7])
      s.log(C.wood, [x, 0.1, 3.5], [x, 2.25, 3.5], 0.14);
    for (let i = 0; i < 15; i++)
      s.log(
        C.woodLight,
        [-2.8 + i * 0.4, 2.12, 2.4],
        [-2.8 + i * 0.4, 2.25, 3.55],
        0.15,
      );
    for (const x of [-2.35, 2.35]) {
      jar(x, 3.2, 0.9, C.straw);
      s.box(C.wood, x, 0.32, 2.9, 0.85, 0.64, 0.65);
    }
    s.ball("#e0b867", 0, 2.27, 2.5, 0.9, 0.42, 0.12);
  } else if (kind === 2) {
    // Open drilling yard; one low barracks wing, targets and a tall spear rack.
    room(0, -2.25, 6.1, 1.65, 2.25, "#d3ad73");
    for (const x of [-2.65, 2.65]) {
      batteredWall(s, "#c99562", x, 2.6, 0.95, 1.25, 2.5);
      s.box(roofColors(kind)[1], x, 2.55, 2.6, 1.05, 0.2, 1.35);
      s.ball(bronze, x, 1.75, 3.25, 0.6, 0.7, 0.1, 8);
    }
    shade(s, -2.2, -0.2, 1.6, 2.1, 2.4, roofColors(kind)[0]);
    door(0, -1.39, 1.3, 1.9);
    for (const x of [-2.1, 2.1]) s.box(s.team, x, 1.55, -1.36, 0.6, 1.1, 0.1);
    s.box("#b28e62", 0, 0.055, 0.9, 6.2, 0.11, 4.8);
    for (const x of [-3.35, 3.35]) {
      for (const z of [-3, 0, 3]) s.log(C.wood, [x, 0, z], [x, 1.2, z], 0.13);
      for (const y of [0.4, 0.95])
        s.log(C.woodLight, [x, y, -3], [x, y, 3], 0.09);
    }
    for (const x of [-1.7, 0.1]) {
      s.log(C.wood, [x, 0.1, 0.65], [x, 1.8, 0.65], 0.12);
      s.ball(C.straw, x, 1.65, 0.65, 1.2, 1.25, 0.18, 12);
      s.ball(s.team, x, 1.65, 0.76, 0.55, 0.57, 0.07);
      s.ball(bronze, x, 1.65, 0.81, 0.2, 0.2, 0.05);
    }
    for (let i = 0; i < 4; i++) {
      const x = 1.8 + i * 0.3;
      s.log(C.wood, [x, 0.1, 0.1], [x, 2.9, 0.1], 0.035);
      s.rock(bronze, x, 3.05, 0.1, 0.2, 0.4, 0.12);
    }
    s.log(C.wood, [1.6, 1.3, 0.15], [2.95, 1.3, 0.15], 0.09);
    jar(-2.6, 2.5, 0.85);
  } else if (kind === 4) {
    // Civic landmark: three stepped terraces, twin entrance pillars and a sun seal.
    room(0, 0, 6.6, 5.7, 1.5, "#dfba7d");
    for (const x of [-2.45, 2.45]) {
      batteredWall(s, "#c99562", x, 2.15, 1.45, 1.25, 3.6);
      s.box(roofColors(kind)[1], x, 3.64, 2.15, 1.5, 0.22, 1.35);
      s.box(s.team, x, 2.6, 2.8, 0.5, 1.3, 0.08);
    }

    s.box(roofColors(kind)[0], 0, 3.26, -0.65, 4.93, 0.09, 3.83);
    s.box(roofColors(kind)[1], 0, 4.66, -1.05, 3.05, 0.09, 2.74);
    s.box(adobe, 0, 2.35, -0.65, 4.9, 1.8, 3.8);
    s.box("#e9c994", 0, 3.9, -1.05, 3, 1.5, 2.7);
    for (const z of [-2.4, 0.3])
      s.log(trim, [-1.6, 4.7, z], [1.6, 4.7, z], 0.19);
    for (const x of [-1.6, 1.6])
      s.log(trim, [x, 4.7, -2.4], [x, 4.7, 0.3], 0.19);
    for (const x of [-2.55, 2.55])
      s.log(trim, [x, 3.3, -2.6], [x, 3.3, 1.3], 0.17);
    for (const z of [-2.6, 1.3])
      s.log(trim, [-2.55, 3.3, z], [2.55, 3.3, z], 0.17);
    for (const x of [-1.25, 1.25]) {
      s.log("#e9cd98", [x, 0.1, 2.95], [x, 2.8, 2.95], 0.24);
      s.ring(bronze, x, 2.45, 2.95, 0.5, 0.12);
    }
    s.log(trim, [-1.55, 2.85, 2.95], [1.55, 2.85, 2.95], 0.22);
    door(0, 2.87, 1.7, 2.25);
    for (let i = 0; i < 4; i++)
      s.box(
        "#c7ab82",
        0,
        0.1 + i * 0.11,
        3.65 - i * 0.2,
        2.8 - i * 0.15,
        0.22,
        0.38,
      );
    for (const x of [-1.85, 1.85]) {
      s.box(s.team, x, 2.45, 1.29, 0.62, 1.35, 0.11);
      s.ball(bronze, x, 2.65, 1.36, 0.25, 0.25, 0.06);
    }
    s.ball(bronze, 0, 4, 0.34, 0.92, 0.92, 0.13, 12);
    s.ball(C.strawLight, 0, 4, 0.43, 0.48, 0.48, 0.06);
  }
  return s.finish(
    [
      "Bronze adobe house",
      "Bronze warehouse",
      "Bronze training courtyard",
      "",
      "Bronze government hall",
    ][kind],
  );
}
