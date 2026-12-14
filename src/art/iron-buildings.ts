import { roofs, roofColors } from "./roof-colors";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { column } from "./building-parts";
import { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { C, Sculpt } from "./clay";

// Local center of the flue, shared by the roof and its smoke emitter.
export const ironHouseChimney = new Vector3(-1.4, 4.34, -1.2);

const stone = "#aaa69b",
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
  colors = roofs.home,
) {
  for (const side of [-1, 1]) {
    const panel = s.box(
      colors[0],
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
          b = (row + 0.99) / 3,
          zz = z - d / 2 + (j * d) / columns;
        s.log(
          j % 3 ? colors[1] : colors[2],
          [x + ((side * w) / 2) * a, y + rise * (1 - a) + 0.11, zz],
          [x + ((side * w) / 2) * b, y + rise * (1 - b) + 0.11, zz],
          0.115,
        );
      }
  }
  s.log(
    colors[2],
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
export function createIronBuilding(
  scene: Scene,
  kind: number,
  connections = 0,
  team?: string,
) {
  const s = new Sculpt(scene, team);
  if (kind === 0) {
    room(s, 0, -0.3, 4.3, 3.8, 2.75, { x: 0.6, width: 1.2 });
    tiledRoof(s, 0, -0.3, 5.2, 4.7, 2.7);
    door(s, 0.6, 1.65);
    s.box(C.dark, -1.2, 1.7, 1.63, 0.65, 0.8, 0.09);
    const { x, y, z } = ironHouseChimney;
    s.box(stone, x, y - 1.24, z, 0.7, 2.2, 0.65);
    s.box("#c5bfb0", x, y - 0.14, z, 0.87, 0.25, 0.83);
    s.box(C.dark, x, y, z, 0.5, 0.04, 0.48);
    for (const x of [-0.3, 1.6]) column(s, x, 2.5, 2.2);
    tiledRoof(s, 0.65, 2, 2.4, 1.25, 2.15, 0.35);
    barrel(s, -1.65, 2.15);
    for (const x of [-2.18, 2.18])
      for (let row = 0; row < 5; row++)
        s.box(
          row % 2 ? stone : "#bdb5a3",
          x,
          0.3 + row * 0.43,
          1.63,
          0.4,
          0.36,
          0.25,
        );
  } else if (kind === 1) {
    // Twin granary ridges and a loading crane distinguish storage from a home.
    room(s, 0, -0.6, 6.1, 5, 3.25, { x: 0, width: 2.3 });
    for (const x of [-1.7, 1.7]) {
      tiledRoof(s, x, -0.6, 3.55, 5.85, 3.2, 0.95, roofColors(kind));
      s.box(C.dark, x, 2.75, 1.94, 0.8, 0.55, 0.09);
    }
    door(s, 0, 1.96, 2.3, 2.35);
    s.box(stone, 0, 0.1, 2.8, 5.8, 0.2, 1.7);
    for (const x of [-2.4, 2.4]) barrel(s, x, 2.8);
    s.log(C.wood, [2.8, 0, 2.9], [2.8, 4.1, 2.9], 0.14);
    s.log(C.wood, [2.8, 3.3, 2.9], [1.7, 4.05, 3.35], 0.09);
    s.log(C.woodLight, [2.8, 4.1, 2.7], [1.45, 4.1, 3.4], 0.12);
    s.log(C.leather, [1.5, 4.05, 3.4], [1.5, 2.35, 3.4], 0.025);
    s.box(C.wood, 1.5, 0.9, 3.2, 0.95, 0.8, 0.75);
    for (const side of [-1, 1])
      for (const z of [-2, -0.5, 1])
        s.box("#646d6a", side * 3.1, 1.8, z, 0.08, 1.8, 0.15);
  } else if (kind === 2) {
    // A fortified barracks court: gate piers, rear hall and one low armory wing.
    room(s, 0, -2.35, 6.2, 1.7, 2.8, { x: 0, width: 1.2 });
    tiledRoof(s, 0, -2.35, 7, 2.6, 2.75, 0.85, roofColors(kind));
    door(s, 0, -1.45);
    room(s, -2.4, 0.15, 1.6, 3.2, 1.85);
    tiledRoof(s, -2.4, 0.15, 2.2, 3.8, 1.8, 0.45, roofColors(kind));
    for (const x of [-2.65, 2.65]) {
      s.box(stone, x, 1.2, 2.7, 1.15, 2.4, 1.05);
      s.box("#c5bfb0", x, 2.43, 2.7, 1.4, 0.22, 1.3);
      s.box(s.team, x, 1.65, 3.24, 0.65, 0.95, 0.06);
      s.ball("#626c6b", x, 1.65, 3.3, 0.35, 0.42, 0.08);
    }
    s.box(stone, 0, 2.65, 2.7, 4.3, 0.4, 0.85);
    s.box("#c5bfb0", 0, 2.9, 2.7, 4.5, 0.18, 1);
    for (const x of [-0.8, 0.8]) {
      s.log(C.wood, [x, 0, 0.3], [x, 1.55, 0.3], 0.1);
      s.ball(C.woodLight, x, 1.4, 0.35, 0.85, 0.85, 0.15);
      s.ball("#697773", x, 1.4, 0.46, 0.35, 0.35, 0.07);
    }
    for (let i = 0; i < 4; i++) {
      const x = 1.6 + i * 0.32;
      s.log(C.wood, [x, 0.4, -0.3], [x, 2.5, -0.3], 0.035);
      s.rock("#737e7b", x, 2.75, -0.3, 0.2, 0.5, 0.1);
    }
    s.log(C.wood, [1.4, 1.1, -0.3], [2.8, 1.1, -0.3], 0.09);
  } else if (kind === 4) {
    // A civic basilica: high central nave, lower aisles, columned stone portico.
    room(s, 0, -0.55, 3.4, 4.8, 4.15, { x: 0, width: 1.7 });
    tiledRoof(s, 0, -0.55, 3.95, 5.4, 4.1, 1.1, roofColors(kind));
    for (const side of [-1, 1]) {
      room(s, side * 2.45, -0.55, 1.5, 4.8, 2.65);
      const roof = s.box(
        roofs.government[0],
        side * 2.6,
        2.96,
        -0.55,
        1.95,
        0.16,
        5.35,
      );
      roof.rotation.z = -side * 0.3;
      for (let j = 0; j < 12; j++) {
        const z = -3.2 + j * 0.48;
        s.log(
          j % 3 ? roofs.government[1] : roofs.government[2],
          [side * 1.65, 3.3, z],
          [side * 3.5, 2.7, z],
          0.085,
        );
      }
      for (const z of [-2.15, -0.55, 1.05]) {
        s.box(C.dark, side * 1.72, 3.48, z, 0.08, 0.72, 0.55);
        s.box(stone, side * 1.77, 3.02, z, 0.18, 0.16, 0.78);
      }
    }
    door(s, 0, 1.9, 1.7, 2.6);
    for (const x of [-2.65, -1.05, 1.05, 2.65]) column(s, x, 3, 2.95);
    tiledRoof(s, 0, 2.75, 6.55, 1.65, 2.95, 1.08, roofColors(kind));
    for (let i = 0; i < 3; i++)
      s.box(stone, 0, 0.08 + i * 0.1, 3.7 - i * 0.2, 6.3 - i * 0.2, 0.16, 0.34);
    s.ball(C.amber, 0, 3.55, 3.59, 0.66, 0.66, 0.12, 10);
  } else if (kind === 5) {
    // Round masonry shaft and open parapet; the four existing guard positions stay clear.
    s.add(
      MeshBuilder.CreateCylinder(
        "stone watchtower shaft",
        { diameter: 3.35, height: 3.85, tessellation: 16 },
        scene,
      ),
      stone,
      0,
      1.925,
      0,
    );
    for (let row = 0; row < 7; row++)
      for (let i = 0; i < 12; i++) {
        const a = ((i + (row % 2) * 0.5) * Math.PI) / 6,
          x = Math.sin(a) * 1.62,
          z = Math.cos(a) * 1.62;
        if (z > 1.3 && Math.abs(x) < 0.68 && row < 4) continue;
        const b = s.box(
          (i + row) % 3 ? "#a29f92" : "#bab5a5",
          x,
          0.28 + row * 0.5,
          z,
          0.8,
          0.43,
          0.22,
        );
        b.rotation.y = a;
      }
    s.add(
      MeshBuilder.CreateCylinder(
        "stone lookout deck",
        { diameter: 4.15, height: 0.22, tessellation: 16 },
        scene,
      ),
      "#c5bfb0",
      0,
      3.92,
      0,
    );
    s.ring(roofs.army[1], 0, 4.43, 0, 3.95, 0.22);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      s.box(
        roofs.army[i % 2],
        Math.sin(a) * 1.96,
        4.2,
        Math.cos(a) * 1.96,
        0.28,
        0.48,
        0.28,
      );
    }
    // Short masonry shoulders fill the joint between a round shaft and flat walls.
    for (let i = 0; i < 4; i++) {
      if (!(connections & (1 << i))) continue;
      const x = Math.cos((i * Math.PI) / 2) * 1.71,
        z = Math.sin((i * Math.PI) / 2) * 1.71;
      for (let j = 0; j < 5; j++)
        s.box(
          j % 2 ? stone : "#b7ac95",
          x,
          0.24 + 0.48 * j,
          z,
          i % 2 ? 1.46 : 0.82,
          0.47,
          i % 2 ? 0.82 : 1.46,
        );
      s.box(
        "#a59c8b",
        x,
        2.4,
        z,
        i % 2 ? 1.62 : 0.84,
        0.2,
        i % 2 ? 0.84 : 1.62,
      );
    }
    const entrance = [1, 3, 0, 2].find((i) => !(connections & (1 << i)));
    if (entrance === 1) door(s, 0, 1.68, 0.95, 1.8);
    else if (entrance !== undefined) {
      const a = (entrance * Math.PI) / 2;
      s.box(
        C.dark,
        Math.cos(a) * 1.77,
        0.86,
        Math.sin(a) * 1.77,
        entrance % 2 ? 0.95 : 0.14,
        1.72,
        entrance % 2 ? 0.14 : 0.95,
      );
    }
    for (const side of [-1, 1]) {
      s.box(C.dark, side * 1.68, 2.85, 0, 0.07, 0.8, 0.18);
      s.box(s.team, side * 1.4, 2.25, 1.07, 0.42, 0.9, 0.08).rotation.y =
        side * 0.8;
    }
  }
  return s.finish(
    [
      "Iron masonry home",
      "Iron twin-roof granary",
      "Iron fortified barracks",
      "",
      "Iron columned civic hall",
      "Iron round stone watchtower",
    ][kind],
  );
}
