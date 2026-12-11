import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const stone = "#aaa69b",
  tile = "#bf7049",
  lightTile = "#d88b58",
  plaster = "#e2d0aa";
// Repeated tiles and masonry are baked into the building mesh, using one clay material.
export function tiledRoof(
  s: Sculpt,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  rise = 1.15,
) {
  for (const side of [-1, 1]) {
    const panel = s.box(
      tile,
      x + (side * w) / 4,
      y + rise / 2,
      z,
      Math.hypot(w / 2, rise),
      0.18,
      d,
    );
    panel.rotation.z = -side * Math.atan2(rise, w / 2);
    const columns = Math.ceil(d / 0.5);
    for (let j = 0; j <= columns; j++)
      for (let row = 0; row < 3; row++) {
        const a = row / 3,
          b = Math.min(1, (row + 1.12) / 3),
          zz = z - d / 2 + (j * d) / columns;
        s.log(
          j % 3 ? tile : lightTile,
          [x + ((side * w) / 2) * a, y + rise * (1 - a) + 0.11, zz],
          [x + ((side * w) / 2) * b, y + rise * (1 - b) + 0.11, zz],
          0.115,
        );
      }
  }
  s.log(
    lightTile,
    [x, y + rise + 0.17, z - d / 2],
    [x, y + rise + 0.17, z + d / 2],
    0.18,
  );
}
function room(
  s: Sculpt,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  opening?: { x: number; width: number },
) {
  s.box(plaster, x, h / 2, z, w, h, d);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < Math.ceil(w / 0.8); i++) {
        const stoneX =
          x -
          w / 2 +
          0.4 +
          (i * (w - 0.8)) / Math.max(1, Math.ceil(w / 0.8) - 1);
        if (
          side === 1 &&
          opening &&
          Math.abs(stoneX - opening.x) < opening.width / 2 + 0.43
        )
          continue;
        s.rock(
          stone,
          x -
            w / 2 +
            0.4 +
            (i * (w - 0.8)) / Math.max(1, Math.ceil(w / 0.8) - 1),
          0.22 + row * 0.35,
          z + (side * d) / 2,
          0.78,
          0.4,
          0.32,
          i,
        );
      }
      for (let i = 0; i < Math.ceil(d / 0.8); i++)
        s.rock(
          stone,
          x + (side * w) / 2,
          0.22 + row * 0.35,
          z -
            d / 2 +
            0.4 +
            (i * (d - 0.8)) / Math.max(1, Math.ceil(d / 0.8) - 1),
          0.32,
          0.4,
          0.78,
          i,
        );
    }
    for (const xx of [-w / 2, w / 2])
      s.log(
        C.wood,
        [x + xx, 0.6, z + (side * d) / 2],
        [x + xx, h, z + (side * d) / 2],
        0.11,
      );
    s.log(
      C.wood,
      [x - w / 2, h, z + (side * d) / 2],
      [x + w / 2, h, z + (side * d) / 2],
      0.12,
    );
  }
}
function door(s: Sculpt, x: number, z: number, w = 1.2, h = 2) {
  s.box(C.dark, x, h / 2 + 0.1, z, w, h, 0.09);
  for (const side of [-1, 1])
    s.log(
      C.wood,
      [x + side * (w / 2 + 0.08), 0.15, z + 0.07],
      [x + side * (w / 2 + 0.08), h + 0.25, z + 0.07],
      0.13,
    );
  s.log(
    C.woodLight,
    [x - w / 2 - 0.18, h + 0.2, z + 0.07],
    [x + w / 2 + 0.18, h + 0.2, z + 0.07],
    0.16,
  );
}
function barrel(s: Sculpt, x: number, z: number) {
  s.ball(C.woodLight, x, 0.5, z, 0.8, 1, 0.8);
  for (const y of [0.2, 0.75]) s.ring("#626c6b", x, y, z, 0.75, 0.065);
}
export function createIronBuilding(scene: Scene, kind: number) {
  const s = new Sculpt(scene);
  if (kind === 0) {
    // Compact domestic cottage: steep tiled gable, chimney and a small porch.
    room(s, 0, -0.3, 4.3, 3.8, 2.75, { x: 0.6, width: 1.2 });
    tiledRoof(s, 0, -0.3, 5.2, 4.7, 2.7);
    door(s, 0.6, 1.65);
    s.box(C.dark, -1.2, 1.7, 1.63, 0.65, 0.8, 0.09);
    s.box(stone, -1.4, 3.1, -1.2, 0.7, 2.2, 0.65);
    s.box("#c5bfb0", -1.4, 4.2, -1.2, 0.87, 0.25, 0.83);
    s.box(C.dark, -1.4, 4.34, -1.2, 0.5, 0.04, 0.48);
    for (const x of [-0.3, 1.6])
      s.log(C.wood, [x, 0.1, 2.5], [x, 2.25, 2.5], 0.1);
    tiledRoof(s, 0.65, 2, 2.4, 1.25, 2.15, 0.35);
    barrel(s, -1.65, 2.15);
  } else if (kind === 1) {
    // Raised, long granary with broad loading doors and side storage bays.
    room(s, 0, -0.6, 6.2, 5, 3.05, { x: 0, width: 2.3 });
    tiledRoof(s, 0, -0.6, 7.1, 5.9, 3);
    door(s, 0, 1.95, 2.3, 2.3);
    s.box(stone, 0, 0.12, 2.8, 5.7, 0.24, 1.8);
    for (const x of [-2.4, 2.4]) {
      barrel(s, x, 2.8);
      s.box(C.wood, x, 0.5, 1.7, 0.8, 0.9, 0.8);
    }
    s.box(C.amber, 0, 2.8, 2, 1.1, 0.35, 0.1);
  } else if (kind === 2) {
    // An L-shaped barracks around a drill court, with iron weapon racks.
    room(s, 0, -2.35, 6.2, 1.7, 2.7, { x: 0, width: 1.2 });
    tiledRoof(s, 0, -2.35, 7, 2.6, 2.65);
    room(s, -2.4, 0.4, 1.6, 3.7, 2.15);
    tiledRoof(s, -2.4, 0.4, 2.2, 4.3, 2.1, 0.65);
    door(s, 0, -1.45);
    for (const x of [-1.6, 0.2]) {
      s.log(C.wood, [x, 0, 0.6], [x, 1.7, 0.6], 0.11);
      s.ball(C.woodLight, x, 1.5, 0.65, 1, 1, 0.14);
      s.ball("#697773", x, 1.5, 0.75, 0.38, 0.38, 0.08);
    }
    for (let i = 0; i < 4; i++) {
      const x = 1.6 + i * 0.37;
      s.log(C.wood, [x, 0.4, 0], [x, 2.5, 0], 0.04);
      s.rock("#737e7b", x, 2.8, 0, 0.22, 0.55, 0.12);
    }
    s.log(C.wood, [1.4, 1.1, 0], [3, 1.1, 0], 0.1);
    s.box(C.cloth, 2, 2.1, -1.45, 0.65, 1.1, 0.1);
  } else if (kind === 4) {
    // Civic landmark: broad tiled hall, entry portico and raised central lantern.
    room(s, 0, -0.65, 6.25, 4.6, 3.25, { x: 0, width: 1.65 });
    tiledRoof(s, 0, -0.65, 7.15, 5.5, 3.2, 1.35);
    s.box(plaster, 0, 4.9, -0.8, 1.85, 1.65, 1.85);
    for (const z of [-1.74, 0.14]) s.box(C.dark, 0, 4.98, z, 0.6, 0.8, 0.08);
    tiledRoof(s, 0, -0.8, 2.45, 2.45, 5.65, 0.75);
    door(s, 0, 1.68, 1.65, 2.5);
    for (const x of [-1.45, 1.45]) {
      s.log(C.wood, [x, 0.25, 3.1], [x, 2.85, 3.1], 0.22);
      s.box(C.amber, x, 2.25, 3.18, 0.55, 0.9, 0.06);
    }
    tiledRoof(s, 0, 2.45, 3.8, 2.25, 2.75, 0.9);
    for (let i = 0; i < 3; i++)
      s.box(
        stone,
        0,
        0.08 + i * 0.12,
        3.6 - i * 0.3,
        3.3 - i * 0.15,
        0.18,
        0.5,
      );
  } else if (kind === 5) {
    // Low stone shaft and open timber lookout; the four firing corners stay clear.
    room(s, 0, 0, 3.65, 3.65, 3.75, { x: 0, width: 0.95 });
    s.box(C.woodLight, 0, 3.9, 0, 4, 0.22, 4);
    door(s, 0, 1.86, 0.95, 1.85);
    for (const side of [-1, 1]) {
      for (const x of [-1.9, 1.9])
        s.log(C.wood, [x, 3.9, side * 1.9], [x, 4.75, side * 1.9], 0.11);
      s.log(C.wood, [-1.9, 4.65, side * 1.9], [1.9, 4.65, side * 1.9], 0.09);
      s.log(C.wood, [side * 1.9, 4.65, -1.9], [side * 1.9, 4.65, 1.9], 0.09);
    }
    for (const x of [-0.65, 0.65])
      for (const z of [-0.7, 0.7])
        s.log(C.wood, [x, 3.9, z], [x, 5.45, z], 0.085);
    tiledRoof(s, 0, 0, 2, 2.1, 5.4, 0.5);
  }
  return s.finish(
    [
      "Iron tiled house",
      "Iron granary storehouse",
      "Iron barracks",
      "",
      "Iron civic hall",
      "Iron stone watchtower",
    ][kind],
  );
}
