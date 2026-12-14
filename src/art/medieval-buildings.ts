import { Color3 } from "@babylonjs/core/Maths/math.color";
import { roofs, roofColors } from "./roof-colors";
import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { C, Sculpt } from "./clay";
import type { WorkplaceModel } from "./workplaces";

const oak = "#795034",
  plaster = "#efdbab",
  teal = "#267d77",
  gilt = "#f3bd55";
const stones = ["#bca99a", "#cbb8a4", "#b5a69c", "#d6c3a9"];

const sides = [-1, 1];
export const cottageFlue = new Vector3(-1.36, 4.76, -1.13);
function drum(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  bottom: number,
  top: number,
  h: number,
  c: string,
  n = 12,
) {
  return s.add(
    MeshBuilder.CreateCylinder(
      "clay course",
      { diameterBottom: bottom, diameterTop: top, height: h, tessellation: n },
      s.scene,
    ),
    c,
    x,
    y,
    z,
  );
}
function spire(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  d: number,
  h: number,
  colors = roofs.army,
) {
  for (let i = 0; i < 4; i++) {
    const k = i / 4;
    drum(
      s,
      x,
      y + h * (k + 0.125),
      z,
      d * (1 - k) + 0.13,
      d * (0.77 - k),
      h * 0.29,
      colors[i % 3],
    );
  }
  s.ball(gilt, x, y + h + 0.06, z, 0.28, 0.32, 0.28, 5);
}
function pennant(s: Sculpt, x: number, y: number, z: number) {
  s.log(oak, [x, y, z], [x, y + 1.27, z], 0.05);
  s.ball(gilt, x, y + 1.3, z, 0.21, 0.23, 0.21, 5);
  for (let i = 0; i < 5; i++) {
    const t = i * 0.21;
    s.box(
      s.team,
      x + 0.13 + t,
      y + 0.89 + 0.07 * Math.sin(i * 1.6),
      z + 0.08 * Math.sin(i * 1.25),
      0.26,
      0.55 - i * 0.045,
      0.1,
    );
  }
}
function banner(s: Sculpt, x: number, y: number, z: number, side: number) {
  s.box(s.team, x, y, z, 0.88, 1.58, 0.1);
  s.log(oak, [x - 0.56, y + 0.8, z], [x + 0.56, y + 0.8, z], 0.07);
  s.box(gilt, x, y, z + 0.08 * side, 0.36, 0.36, 0.06).rotation.z = Math.PI / 4;
  s.box(gilt, x, y - 0.69, z + 0.07 * side, 0.89, 0.085, 0.07);
}
function windowFrame(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  side: number,
  flowers = false,
) {
  s.box(C.dark, x, y, z, 0.84, 1.02, 0.09);
  s.box(C.woodLight, x, y, z + 0.07 * side, 0.1, 1.08, 0.12);
  s.box(C.woodLight, x, y + 0.08, z + 0.07 * side, 0.91, 0.09, 0.12);
  s.box(oak, x, y - 0.57, z + 0.12 * side, 1.13, 0.19, 0.3);
  if (flowers)
    for (let i = -2; i <= 2; i++) {
      s.ball(
        C.leafDark,
        x + i * 0.2,
        y - 0.43,
        z + 0.21 * side,
        0.34,
        0.25,
        0.29,
        5,
      );
      s.ball(
        i % 2 ? plaster : gilt,
        x + i * 0.2,
        y - 0.32,
        z + 0.33 * side,
        0.15,
        0.15,
        0.15,
        4,
      );
    }
}
function gate(s: Sculpt, z: number, w: number, h: number) {
  s.box(C.dark, 0, h * 0.44, z, w, h * 0.88, 0.12);
  for (let i = 0; i < 6; i++) {
    const a = (i - 2.5) / 6,
      ph = h * (1 - 0.82 * a * a);
    s.box(
      i % 2 ? C.wood : oak,
      a * w,
      ph / 2,
      z + 0.08,
      w / 6 - 0.02,
      ph,
      0.14,
    );
  }
  for (const side of sides)
    s.box(
      oak,
      side * (w * 0.5 + 0.09),
      h * 0.37,
      z + 0.11,
      0.23,
      h * 0.74,
      0.23,
    );
  for (let j = 0; j < 9; j++) {
    const a = ((j - 4) * Math.PI) / 9;
    s.box(
      stones[j % 4],
      (w / 2 + 0.1) * Math.sin(a),
      h * 0.71 + (h * 0.29 + 0.08) * Math.cos(a),
      z + 0.14,
      w * 0.2,
      0.36,
      0.31,
    ).rotation.z = -a;
  }
  for (const y of [0.29, 0.65])
    s.box(C.dark, 0, h * y, z + 0.17, w, 0.116, 0.12);
  s.ball(gilt, w * 0.25, h * 0.48, z + 0.24, 0.15, 0.15, 0.13, 5);
}
// Chunky courses of straw or slate lie on a closed gable. The timber ends
// and window boxes remain visible when the player turns the camera around.
export function pitchedRoof(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  colors = roofs.home,
) {
  const slope = Math.atan2(h, w / 2),
    length = Math.hypot(w / 2, h);
  const n = Math.ceil(d / 0.85),
    courses = Math.ceil(length / 0.75);
  const body = Color3.FromHexString(colors[1]);
  const tiles = colors.map((t) =>
    Color3.Lerp(body, Color3.FromHexString(t), 0.33).toHexString(),
  );
  for (const side of sides) {
    s.box(
      colors[0],
      x + (side * w) / 4,
      y + h / 2,
      z,
      length + 0.15,
      0.26,
      d,
    ).rotation.z = -side * slope;
    // Stagger the joints, trimming the two end tiles to the gable.
    for (let i = 0; i < courses; i++) {
      const u = (i + 0.5) / courses,
        shift = (i % 2) / 2;
      for (let j = 0; j < n + shift; j++) {
        const a = Math.max(0, j - shift),
          b = Math.min(n, j + 1 - shift);
        const tile = s.box(
          tiles[(j + 2 * i + Math.floor(j / 3)) % 3],
          x + side * ((u * w) / 2 + 0.17 * Math.sin(slope)),
          y + h * (1 - u) + 0.17 * Math.cos(slope),
          z + ((a + b) / (2 * n) - 0.5) * d,
          length / courses - 0.017,
          0.24,
          ((b - a) * d) / n - 0.014,
        );
        tile.rotation.z = -side * slope;
      }
    }
    for (const end of sides) {
      const zz = z + (end * d) / 2;
      s.log(oak, [x, y + h + 0.12, zz], [x + (side * w) / 2, y, zz], 0.135);
    }
  }
  s.log(
    C.woodLight,
    [x, y + h + 0.2, z - d * 0.53],
    [x, y + h + 0.2, z + d * 0.53],
    0.18,
  );
}
function timberHall(
  s: Sculpt,
  w: number,
  d: number,
  y: number,
  z: number,
  h: number,
  colors: string[],
) {
  s.box(plaster, 0, y / 2, z, w, y, d);
  s.box(stones[0], 0, 0.28, z, w + 0.14, 0.56, d + 0.12);
  for (const side of sides) {
    const zz = z + (side * d) / 2;
    for (let i = 0; i < 9; i++)
      s.box(
        plaster,
        0,
        y + (h * (i + 0.48)) / 9,
        zz,
        w * (1 - i / 9),
        h / 9 + 0.025,
        0.13,
      );
    for (const x of [-w / 2, -w * 0.22, w * 0.22, w / 2])
      s.box(oak, x, y / 2, zz, 0.165, y, 0.2);
    s.box(oak, 0, y, zz, w + 0.14, 0.24, 0.29);
    s.box(oak, 0, y + h / 2, zz, 0.18, h, 0.26);
    for (const e of sides)
      s.log(oak, [e * w * 0.3, y, zz], [e * w * 0.09, y + h * 0.8, zz], 0.07);
    const x = (side * w) / 2;
    s.box(oak, x, y, z, 0.2, 0.24, d + 0.12);
    s.box(oak, x, y / 2, z, 0.17, y, 0.2);
    for (const e of sides) {
      s.log(oak, [x, 0.42, z + e * d * 0.47], [x, y, z], 0.082);
      s.box(C.dark, x, 1.56, z + e * d * 0.31, 0.11, 0.64, 0.64);
    }
  }
  pitchedRoof(s, 0, y, z, w + 0.55, d + 0.57, h, colors);
}
function village(s: Sculpt, kind: number) {
  const house = kind === 0,
    store = kind === 1,
    y = house ? 2.54 : store ? 3.14 : 3.34,
    d = house ? 4.05 : store ? 5.26 : 4.7;
  const w = house ? 4.68 : 6.23,
    z = house ? -0.06 : -0.42;
  timberHall(s, w, d, y, z, house ? 1.66 : 1.88, roofColors(kind));
  const front = z + d / 2,
    back = z - d / 2;
  gate(s, front, house ? 1.31 : 2.08, house ? 2.04 : 2.53);
  for (const e of sides) {
    windowFrame(s, e * w * 0.355, 1.56, back - 0.08, -1, house);
    windowFrame(s, e * w * 0.355, 1.56, front + 0.08, 1, house);
  }
  windowFrame(s, 0, 1.56, back - 0.08, -1);
  if (house) {
    const { x, y, z } = cottageFlue;
    s.box(stones[0], x, y - 1.09, z, 0.72, 2.1, 0.72);
    for (let i = 0; i < 4; i++)
      s.box(
        stones[i],
        x,
        y - 0.16 - i * 0.37,
        z,
        i ? 0.76 : 0.93,
        0.34,
        i ? 0.76 : 0.93,
      );
    s.box(C.dark, x, y + 0.02, z, 0.48, 0.05, 0.48);
  } else if (store) {
    for (const side of sides)
      for (let i = 0; i < 2; i++) {
        const x = 1.65 * side + i * side * 1.02;
        drum(s, x, 0.57, 3, 0.9, 0.86, 1.14, C.wood);
        for (const h of [0.2, 0.88]) s.ring(C.dark, x, h, 3, 0.89, 0.075);
        s.ball(C.straw, x, 1.12, 3, 0.79, 0.24, 0.8, 6);
      }
  } else {
    for (const side of sides) {
      banner(s, side * 1.01, 2.4, back - 0.19, -1);
      s.log(stones[1], [side * 2, 0, 3.32], [side * 2, 2.64, 3.32], 0.21);
    }
    for (let i = 0; i < 3; i++)
      s.box(stones[i], 0, 0.1 + i * 0.17, 3.51 - i * 0.34, 3.48, 0.2, 0.56);
    s.box(teal, 0, 2.84, 2.76, 4.61, 0.3, 2.22).rotation.x = 0.3;
    drum(s, 0, 5.25, z, 1.83, 1.72, 1.58, stones[1], 8);
    for (const e of sides)
      s.box(C.dark, 0, 5.62, z + 0.83 * e, 0.41, 0.58, 0.08);
    spire(s, 0, 6.01, z, 2.24, 1.41, roofs.government);
    pennant(s, 0, 7.4, z);
  }
}
function battlements(
  s: Sculpt,
  x: number,
  z: number,
  y: number,
  width: number,
) {
  const h = width / 2;
  s.box(stones[2], x, y - 0.13, z, width, 0.26, width);
  const n = Math.round(width / 0.93);
  for (let j = 0; j < n; j++)
    for (const side of sides) {
      const t = ((j + 0.5) / n - 0.5) * width;
      s.box(
        roofs.army[j % 3],
        x + t,
        y + 0.28,
        z + side * (h - 0.17),
        0.52,
        0.62,
        0.34,
      );
      s.box(
        roofs.army[(j + 2) % 3],
        x + side * (h - 0.17),
        y + 0.28,
        z + t,
        0.34,
        0.62,
        0.52,
      );
    }
}
function fortress(s: Sculpt, keep: boolean) {
  const y = keep ? 4.65 : 4.035;
  const w = keep ? 5.9 : 4.24;
  s.box("#94877e", 0, y / 2, 0, w, y, w);
  for (const side of sides) {
    for (let i = 0; i < 7; i++) {
      const n = i % 2 ? 5 : 4;
      for (let j = 0; j < n; j++) {
        const px = w * ((j + 0.5) / n - 0.5);
        const py = ((i + 0.5) * (y - 0.26)) / 7;
        const c = stones[(j * 3 + i) % 4];
        s.box(
          c,
          px,
          py,
          (side * w) / 2,
          w / n - 0.036,
          (y - 0.26) / 7 - 0.028,
          0.14,
        );
        s.box(
          c,
          (side * w) / 2,
          py,
          px,
          0.14,
          (y - 0.26) / 7 - 0.028,
          w / n - 0.036,
        );
      }
    }
    banner(s, side * (keep ? 1.4 : 1.13), 2.63, -w / 2 - 0.15, -1);
    if (keep) banner(s, side * 1.48, 2.83, w / 2 + 0.15, 1);
  }
  gate(s, w / 2 + 0.13, keep ? 1.98 : 1.32, keep ? 2.52 : 2.12);
  battlements(s, 0, 0, y, w + 0.28);
  if (keep) {
    for (const x of [-2.65, 2.65])
      for (const z of [-2.65, 2.65]) {
        for (let i = 0; i < 8; i++)
          s.box(
            stones[(i + (x > 0 ? 1 : 0)) % 4],
            x,
            0.275 + i * 0.55,
            z,
            2.04 - i * 0.033,
            0.53,
            2.04 - i * 0.033,
          );
        s.box(C.dark, x, 3.26, z + Math.sign(z) * 0.96, 0.21, 0.94, 0.06);
        battlements(s, x, z, y, 2.22);
      }
    s.box(stones[1], 0, 5.41, 0, 2.52, 2.26, 2.52);
    for (const e of sides) {
      s.box(C.dark, 0, 5.46, e * 1.28, 0.33, 0.79, 0.1);
      s.box(C.dark, e * 1.28, 5.46, 0, 0.1, 0.79, 0.33);
    }
    battlements(s, 0, 0, 6.33, 2.85);
    spire(s, 0, 6.45, 0, 2.85, 1.71);
    pennant(s, 0, 8.15, 0);
  } else pennant(s, 0, y, 0);
}
function yard(s: Sculpt) {
  timberHall(s, 6.67, 2.54, 2.55, -2.04, 1.23, roofs.army);
  gate(s, -0.69, 1.78, 2.1);
  for (const e of sides) {
    banner(s, e * 1.87, 1.51, -3.49, -1);
    s.log(oak, [e * 3.49, 0.18, -0.9], [e * 3.49, 0.18, 3.21], 0.13);
    for (const z of [-0.7, 1.2, 3.26])
      s.log(oak, [e * 3.49, 0.05, z], [e * 3.49, 1.37, z], 0.105);
    s.log(C.wood, [e * 3.49, 1, -0.77], [e * 3.49, 1, 3.26], 0.09);
    s.log(C.wood, [e * 2.08, 0, 1.5], [e * 2.08, 1.88, 1.5], 0.1);
    for (let j = 0; j < 3; j++)
      s.ball(
        [oak, teal, gilt][j],
        e * 2.08,
        1.65,
        1.51 + 0.12 * j,
        1.36 - j * 0.44,
        1.36 - j * 0.44,
        0.34,
        7,
      );
  }
}
export function medievalBuilding(scene: Scene, kind: number, team?: string) {
  const s = new Sculpt(scene, team);
  if (kind === 5 || kind === 13) fortress(s, kind === 13);
  else if (kind === 2) yard(s);
  else village(s, kind);
  return s.finish(
    "Medieval " +
      ([
        "half-timber cottage",
        "guild storehouse",
        "garrison yard",
        "",
        "town hall",
        "castle tower",
      ][kind] ?? "keep"),
  );
}

export function createSawmill(scene: Scene, age = 3): WorkplaceModel {
  const s = new Sculpt(scene);
  for (let i = 0; i < 7; i++)
    drum(
      s,
      0,
      0.4 + i * 0.72,
      -0.34,
      4.52 - i * 0.23,
      4.35 - i * 0.23,
      0.77,
      i < 3 ? stones[i] : age >= 4 ? "#edc389" : plaster,
    );
  for (const y of [2.12, 3.98, 5.04])
    drum(
      s,
      0,
      y,
      -0.34,
      4.84 - y * 0.32,
      4.84 - y * 0.32,
      0.16,
      age >= 4 ? teal : oak,
    );
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      x = Math.cos(a),
      z = Math.sin(a);
    s.log(
      oak,
      [x * 1.98, 2.1, z * 1.98 - 0.34],
      [x * 1.5, 5.18, z * 1.5 - 0.34],
      0.075,
    );
  }
  gate(s, 1.88, 1.41, 1.97);
  windowFrame(s, 0, 3.16, 1.54, 1);
  for (const e of sides) {
    s.box(C.dark, e * 1.81, 3.1, -0.34, 0.16, 0.96, 0.58);
    for (let i = 0; i < 4; i++) {
      const x = (2.65 + (i % 2) * 0.57) * e,
        y = 0.31 + Math.floor(i / 2) * 0.56;
      s.log(i % 2 ? oak : C.wood, [x, y, -2.14], [x, y, 1.18], 0.29);
      s.log(plaster, [x, y, 1.17], [x, y, 1.22], 0.22);
    }
  }
  for (const x of [-2.25, 0, 2.25]) {
    for (const e of sides)
      s.box(oak, x + e * 0.72, 0.41, 2.68, 0.22, 0.82, 0.39);
    s.box(C.woodLight, x, 0.88, 2.68, 1.95, 0.18, 0.72);
    s.log(oak, [x - 0.94, 1.12, 2.69], [x + 0.94, 1.12, 2.69], 0.16);
  }
  spire(s, 0, 5.15, -0.34, 4.03, 1.94, roofs.production);
  s.log(oak, [0, 4.41, -1.7], [0, 4.41, -2.98], 0.23);
  const blades = new Sculpt(scene);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      dx = Math.sin(a),
      dy = Math.cos(a);
    blades.log(oak, [0, 0, 0], [dx * 3.75, dy * 3.75, 0], 0.082);
    blades.box(
      "#ffebba",
      dx * 2.35 + dy * 0.43,
      dy * 2.35 - dx * 0.43,
      0,
      0.84,
      2.79,
      0.084,
    ).rotation.z = -a;
    for (let j = 0; j <= 5; j++) {
      const r = 1 + j * 0.54;
      blades.log(
        j === 5 ? (age >= 4 ? "#b85436" : teal) : C.woodLight,
        [dx * r, dy * r, -0.06],
        [dx * r + dy * 0.91, dy * r - dx * 0.91, -0.06],
        j === 5 ? 0.12 : 0.044,
      );
    }
  }
  blades.ball(oak, 0, 0, 0, 0.81, 0.81, 0.63, 8);
  blades.ball(gilt, 0, 0, -0.28, 0.43, 0.43, 0.21, 6);
  const sails = blades.finish("Mill sails");
  sails.position.set(0, 4.41, -2.99);
  sails.rotation.z = 0.7;
  let speed = 0,
    last = 0;
  return {
    model: s.finish("Timber sawmill"),
    parts: [sails],
    update(data, offset) {
      let active = 0;
      for (let i = 0; i < 3; i++)
        if (data[offset + 1 + 2 * i] >= 0 && data[offset + 2 + 2 * i] > 0)
          active++;
      speed = active ? 0.48 + 0.18 * active : 0;
    },
    animate(time) {
      sails.rotation.z += speed * Math.min(0.1, time - last);
      last = time;
    },
  };
}
