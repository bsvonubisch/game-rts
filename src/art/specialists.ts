import { strikePlane, transportHelicopter } from "./aircraft";
import { modernVehicle } from "./modern-vehicles";
import { freightTruck, scoutCar, strikeDrone } from "./modern";
import { steamTractor } from "./steam-tractor";
import { createWorkerTemplate } from "./worker-models";
import { rivalUnit, enemySite } from "../game/rival";
import { rivalBuilding } from "./rival-buildings";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
import { BRONZE, IRON } from "./unit-outfits";
const ivory = "#f8e6b9",
  sage = "#4a9781",
  crimson = "#b35033";

export function specialist(
  scene: Scene,
  kind: number,
  age: number,
  enemy = false,
  red = crimson,
) {
  if (kind === 12) {
    const s = new Sculpt(scene);
    const robe =
      age >= 6
        ? ivory
        : enemy
          ? red
          : age === 1
            ? "#ae663e"
            : age === 2
              ? "#297c7a"
              : age === 3
                ? "#805074"
                : "#35577b";
    s.ball(robe, 0, 1.02, 0, 1.04, 1.33, 0.81, 9);
    s.ball(enemy ? red : C.cloth, 0, 1.41, 0.03, 1.04, 0.23, 0.8);
    s.ball(C.skin, 0, 1.74, 0, 0.79, 0.73, 0.68, 9);
    s.ball(C.hair, 0, 1.81, -0.19, 0.85, 0.77, 0.62);
    s.ball(C.skin, 0, 1.7, 0.34, 0.15, 0.17, 0.18, 6);
    for (const side of [-1, 1]) {
      s.ball(C.dark, 0.152 * side, 1.78, 0.31, 0.061, 0.092, 0.063, 5);
      if (age >= 4)
        s.ring(BRONZE, 0.152 * side, 1.78, 0.352, 0.26, 0.036).rotation.x =
          Math.PI / 2;
      s.log(
        "#d8a34f",
        [0.35 * side, 1.41, 0.19],
        [0.13 * side, 0.61, 0.38],
        0.065,
      );
    }
    if (age >= 6) {
      s.ball(C.hair, 0, 2.01, -0.03, 0.86, 0.39, 0.78);
      s.box(enemy ? red : C.cloth, 0, 1.05, 0.41, 0.13, 0.69, 0.07);
      s.box("#55778b", 0.28, 1.18, 0.36, 0.25, 0.19, 0.09);
    } else if (age === 1) {
      s.ball(ivory, 0, 2.06, 0, 0.96, 0.49, 0.88);
      s.ring("#b17c42", 0, 2, 0, 0.85, 0.089);
      s.box(ivory, 0.31, 1.76, -0.27, 0.22, 0.65, 0.23);
    } else if (age === 2) {
      s.ball(C.hair, 0, 2.03, 0, 0.89, 0.39, 0.8, 8);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        s.ball(
          i % 2 ? C.leaf : C.leafDark,
          0.42 * Math.cos(a),
          2.01,
          0.39 * Math.sin(a),
          0.17,
          0.24,
          0.16,
          5,
        );
      }
    } else if (age === 3) {
      s.ball(robe, 0, 1.97, -0.17, 1.01, 0.96, 0.86, 8);
      s.ball(robe, 0, 2.18, -0.48, 0.57, 0.49, 0.7);
      s.ring("#493552", 0, 1.43, 0, 0.91, 0.18);
    } else {
      s.ball("#25344c", 0, 2.1, 0, 0.92, 0.35, 0.82);
      s.box("#25344c", 0, 2.26, 0, 0.91, 0.11, 0.91).rotation.y = 0.785;
      s.log(C.straw, [0, 2.33, 0], [0.57, 2.25, 0], 0.033);
      s.ball(C.straw, 0.57, 2.11, 0, 0.13, 0.31, 0.13, 6);
    }
    const arms = [-1, 1].map((side) => {
      const a = new Sculpt(scene);
      a.ball(robe, 0, -0.12, 0, 0.35, 0.54, 0.35);
      a.ball(C.skin, 0, -0.39, 0.09, 0.26, 0.27, 0.25);
      if (side === 1 && age >= 6) {
        a.box(C.dark, 0, -0.32, 0.37, 0.53, 0.74, 0.1);
        a.box("#71c6d3", 0, -0.32, 0.431, 0.44, 0.61, 0.03);
      } else if (side === 1 && age === 1) {
        a.box("#dba169", 0, -0.35, 0.34, 0.61, 0.66, 0.12);
        for (const y of [-0.19, -0.33, -0.47])
          a.box(C.leather, 0, y, 0.411, 0.4, 0.037, 0.03);
      } else if (side === 1 && age === 2) {
        a.log(ivory, [0, -0.82, 0.3], [0, 0.04, 0.3], 0.15);
        a.ring(BRONZE, 0, -0.39, 0.3, 0.29, 0.06);
      } else if (side === 1) {
        a.box(C.leather, 0, -0.36, 0.31, 0.59, 0.65, 0.19);
        a.box(ivory, 0, -0.36, 0.32, 0.54, 0.55, 0.2);
        a.box(C.cloth, 0, -0.36, 0.44, 0.6, 0.65, 0.06);
      }
      return a.finish("scholar sleeve");
    });
    return { body: s.finish("academy researcher"), arms };
  }
  if (kind === 10)
    return createWorkerTemplate(
      scene,
      age,
      0,
      enemy,
      true,
      enemy ? red : C.cloth,
    );
  const s = new Sculpt(scene),
    knight = kind === 8,
    sniper = kind === 4 && age >= 6,
    pike = kind === 4 && age >= 3,
    healer = kind === 5,
    driver = kind === 6 || kind === 17;
  const cloth = enemy
      ? red
      : healer
        ? ivory
        : kind === 17
          ? "#897341"
          : driver
            ? C.amber
            : C.cloth,
    metal = age === 1 ? BRONZE : age >= 3 ? "#a0b1b1" : IRON;
  s.ball(cloth, 0, 1.04, 0, 0.92, 1.05, 0.7);
  s.ball(cloth, 0, 0.74, 0, 1, healer ? 0.93 : 0.55, 0.8);
  s.ball(C.leather, 0, 0.92, 0, 0.97, 0.16, 0.76);
  s.ball(C.skin, 0, 1.78, 0.045, 0.69, 0.74, 0.62);
  s.ball(C.skin, 0, 1.69, 0.36, 0.15, 0.18, 0.17);
  for (const side of [-1, 1]) {
    s.ball(C.hair, side * 0.138, 1.79, 0.325, 0.065, 0.09, 0.055, 5);
    s.ball(C.skin, side * 0.336, 1.73, 0, 0.14, 0.22, 0.15, 5);
  }
  if (age >= 6) {
    const uniform = sniper
      ? "#556046"
      : kind === 19
        ? "#617050"
        : healer
          ? "#25838a"
          : "#344650";
    s.ball(uniform, 0, 2.04, -0.03, 0.96, 0.53, 0.9, 10);
    const mark = enemy ? red : C.cloth;
    s.ball(mark, 0, 1.96, 0.07, 1.01, 0.14, 1.08, 10);
    if (!sniper) s.ball(mark, 0, 2.05, -0.03, 0.39, 0.56, 0.94, 10);
    s.box(mark, 0, 1.27, -0.54, 0.72, 0.24, 0.055);
    s.box(uniform, 0, 1.14, -0.38, 0.75, 0.88, 0.29);
    for (const d of [-1, 1])
      s.box(uniform, d * 0.26, 1.17, 0.29, 0.28, 0.59, 0.19);
    s.box(healer ? ivory : "#d3a149", 0, 1.23, 0.41, 0.64, 0.12, 0.08);
    if (sniper) {
      // Deep hood, mottled mantle and scarf keep a readable outline at town zoom.
      s.ball("#455439", 0, 1.96, -0.17, 1.15, 0.95, 0.91, 10);
      s.ball("#485539", 0, 1.47, -0.24, 1.4, 0.62, 0.94, 9);
      s.ball("#263737", 0, 1.62, 0.24, 0.77, 0.26, 0.47, 8);
      s.ball(cloth, 0, 1.47, 0.24, 0.91, 0.14, 0.52, 8);
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        s.ball(
          ["#6b7748", "#a6925e", "#43553a"][j % 3],
          0.44 * Math.cos(a),
          2.1 + 0.07 * Math.sin(a * 3),
          0.38 * Math.sin(a),
          0.32,
          0.31,
          0.36,
          5,
        );
      }
    } else if (kind === 22) {
      s.box("#98d5e0", 0, 1.83, 0.38, 0.69, 0.19, 0.1);
      s.box("#314655", 0, 1.19, -0.45, 0.71, 0.83, 0.3);
      for (const x of [-0.2, 0.2])
        s.box("#f7cd73", x, 2.18, 0, 0.1, 0.13, 0.68);
    } else if (kind === 19) {
      s.box("#edb44e", 0, 2.185, 0.08, 0.15, 0.14, 0.74);
      s.box("#33434b", 0, 1.81, 0.35, 0.66, 0.17, 0.12);
    }
    if (healer) s.box(ivory, 0, 1.23, 0.41, 0.12, 0.51, 0.08);
  } else if (age >= 5) {
    s.box(
      healer ? ivory : driver ? "#b68b49" : "#294150",
      0,
      2.1,
      0,
      0.81,
      0.3,
      0.76,
    );
    s.box("#3b423e", 0, 1.98, 0.31, 0.73, 0.08, 0.54);
    s.ball(C.straw, 0, 2.11, 0.39, 0.14, 0.15, 0.07);
    if (healer)
      for (const r of [0, Math.PI / 2])
        s.box("#b63227", 0, 1.16, 0.35, 0.34, 0.1, 0.07).rotation.z = r;
    if (!healer) {
      s.log(ivory, [-0.31, 1.43, 0.26], [0.34, 0.89, 0.31], 0.061);
      s.box(C.leather, 0, 1.12, -0.39, 0.72, 0.66, 0.28);
      if (driver) s.ball("#d9b677", 0, 2.05, 0, 1.17, 0.1, 1.11, 9);
      else
        for (const side of [-1, 1])
          s.ball(C.straw, side * 0.41, 1.41, 0, 0.31, 0.18, 0.43, 6);
    }
  } else if (age === 4 && (knight || pike)) {
    s.ball(C.dark, 0, 2.04, 0, 0.94, 0.61, 0.89, 10);
    s.ball(C.straw, 0, 1.96, 0, 0.97, 0.09, 0.96);
    s.ball(cloth, 0.27, 2.3, -0.12, 0.27, 0.46, 0.65, 7).rotation.x = 0.42;
    if (knight) s.ball(metal, 0, 1.17, 0, 1, 0.73, 0.79);
    s.log(ivory, [-0.32, 1.41, 0.24], [0.3, 0.91, 0.34], 0.063);
  } else if (healer) {
    s.ball(sage, 0, 1.85, -0.13, 0.91, 0.98, 0.78);
    s.ball(age >= 2 ? ivory : sage, 0, 2.1, 0, 0.92, 0.44, 0.8);
    s.ball(sage, 0, 1.42, 0, 1.07, 0.23, 0.81);
    s.log(C.wood, [0.34, 1.45, 0.24], [-0.31, 0.83, 0.32], 0.064);
    s.box(C.leather, -0.24, 0.82, 0.39, 0.45, 0.39, 0.2);
    s.box(ivory, -0.24, 0.82, 0.51, 0.26, 0.08, 0.04);
    s.box(ivory, -0.24, 0.82, 0.51, 0.08, 0.26, 0.04);
    if (age >= 2) s.ball(C.straw, 0, 2.26, 0, 0.24, 0.14, 0.24);
  } else if (driver) {
    s.ball(C.hair, 0, 1.96, -0.09, 0.77, 0.48, 0.69);
    s.ball(C.straw, 0, 2.04, 0, 1.09, 0.13, 1.06);
    s.ball(C.strawLight, 0, 2.12, 0, 0.75, 0.32, 0.72);
    s.box(C.leather, 0, 1.08, 0.31, 0.57, 0.67, 0.085);
  } else {
    s.ball(metal, 0, 2.017, -0.05, 0.86, 0.55, 0.81);
    s.ball(C.straw, 0, 1.95, 0, 0.91, 0.11, 0.91);
    s.ball(metal, 0, 1.23, 0, 1, 0.62, 0.75);
    for (const side of [-1, 1])
      s.ball(metal, side * 0.33, 1.73, 0.16, 0.19, 0.41, 0.17);
    if (knight) {
      s.ball(cloth, 0, 0.98, -0.38, 1.21, 1.45, 0.42, 7);
      s.box(metal, 0, 1.72, 0.34, 0.62, 0.43, 0.27);
      s.box(C.dark, 0, 1.84, 0.49, 0.59, 0.084, 0.05);
      s.box(C.straw, 0, 1.87, 0.52, 0.083, 0.46, 0.046);
      s.ball(C.straw, 0, 2.25, 0, 0.42, 0.23, 0.41);
      for (let i = 0; i < 7; i++)
        s.ball(
          i % 2 ? (enemy ? red : C.cloth) : cloth,
          0,
          2.51 + Math.sin(i * 0.65) * 0.22,
          -i * 0.18,
          0.42,
          0.66,
          0.48,
          7,
        );
    } else if (pike) {
      s.ball(IRON, 0, 1.98, 0, 1.03, 0.22, 0.93);
      s.ball(C.strawLight, 0, 2.3, 0, 0.2, 0.24, 0.21);
      s.box(cloth, 0, 1.07, 0.38, 0.55, 0.73, 0.11);
    } else
      for (let i = 0; i < 6; i++)
        s.ball(
          age === 1 ? "#158f88" : "#c88a37",
          0,
          2.43 - i * i * 0.014,
          0.22 - i * 0.15,
          0.22,
          0.48,
          0.28,
          5,
        );
  }
  const arms = [-1, 1].map((side) => {
    const a = new Sculpt(scene);
    a.ball(cloth, 0, -0.12, 0, 0.34, 0.54, 0.34);
    a.ball(C.skin, 0, -0.41, 0.07, 0.29, 0.27, 0.32);
    if (age >= 5) {
      if (sniper) {
        a.ball("#5b6544", 0, -0.16, 0, 0.4, 0.53, 0.45);
        if (side === 1) {
          a.box("#3b3931", 0, -0.22, 0.34, 0.17, 0.2, 1.72);
          a.log("#273532", [0, -0.22, 1], [0, -0.22, 1.62], 0.068);
          a.box("#786d45", 0, -0.2, 0.41, 0.19, 0.19, 0.35);
        }
      } else if (kind === 22) {
        a.ball("#475d63", 0, -0.23, 0.25, 0.39, 0.32, 0.58);
        if (side === 1) {
          for (const x of [-0.12, 0.12]) {
            a.log("#243742", [x, -0.06, -0.55], [x, 0.38, 1.19], 0.124);
            a.log("#ebba62", [x, 0.32, 0.93], [x, 0.35, 1.04], 0.133);
          }
          a.box("#829da2", 0, 0.06, 0.22, 0.59, 0.22, 0.4);
        }
      } else if (kind === 19) {
        a.ball("#465341", 0, -0.23, 0.25, 0.39, 0.32, 0.58);
        if (side === 1) {
          a.log("#4e5e3d", [0, 0.13, -0.84], [0, 0.13, 1.21], 0.2);
          for (const z of [-0.71, 0.94])
            a.log("#e5aa49", [0, 0.13, z], [0, 0.13, z + 0.12], 0.22);
          a.log("#32404b", [0, 0.13, 1.12], [0, 0.13, 1.29], 0.24);
        }
      } else if (healer && side === 1) {
        a.box(age >= 6 ? "#348788" : C.leather, 0, -0.5, 0.2, 0.38, 0.49, 0.63);
        for (const angle of [0, Math.PI / 2])
          a.box(ivory, 0, -0.51, 0.53, 0.29, 0.084, 0.06).rotation.z = angle;
      } else if (age >= 6 && !healer && !driver) {
        if (side === 1) {
          a.box("#303941", 0, -0.17, 0.19, 0.14, 0.95, 0.15);
          a.box(cloth, 0, 0.21, 0.19, 0.16, 0.14, 0.17);
        } else {
          a.box("#2b464f", 0, -0.22, 0.21, 0.62, 1.12, 0.15);
          a.box("#82bace", 0, 0.044, 0.294, 0.48, 0.26, 0.055);
          a.box(cloth, 0, -0.32, 0.293, 0.51, 0.099, 0.056);
        }
      } else if (!healer && !driver && side === 1) {
        a.log(C.dark, [0, -0.75, 0.12], [0, 0.52, 0.12], 0.076);
        for (const y of [-0.76, 0.54])
          a.ball(C.straw, 0, y, 0.12, 0.16, 0.14, 0.16, 6);
      }
    } else if (healer && side === 1) {
      a.log(C.woodLight, [0, -1.23, 0.14], [0, 0.64, 0.14], 0.052);
      a.ball(C.leafLight, 0, 0.71, 0.14, 0.26, 0.34, 0.26);
      a.ring(C.straw, 0, 0.7, 0.14, 0.44, 0.07).rotation.x = Math.PI / 2;
    } else if (!driver && !healer) {
      if (side === 1) {
        const reach = pike ? 2.23 : knight ? 1.77 : 1.31;
        if (knight || pike) {
          a.ball(metal, 0, 0, 0, 0.47, 0.43, 0.5, 6);
          a.box(
            knight ? cloth : C.straw,
            0,
            reach - 0.26,
            -0.19,
            0.07,
            0.39,
            0.66,
          );
        }
        a.log(C.woodLight, [0, -1.23, 0.12], [0, reach, 0.12], 0.046);
        a.rock(metal, 0, reach + 0.16, 0.12, 0.23, 0.56, 0.14);
        a.box(C.straw, 0, reach - 0.16, 0.12, 0.13, 0.16, 0.14);
      } else {
        a.box(metal, 0, -0.37, 0.32, 0.72, 1.17, 0.18);
        a.box(cloth, 0, -0.37, 0.43, 0.58, 1, 0.07);
        a.box(C.straw, 0, -0.35, 0.49, 0.33, 0.33, 0.05).rotation.z = 0.785;
      }
    }
    return a.finish("specialist arm");
  });
  return {
    body: s.finish(
      knight
        ? "knight"
        : pike
          ? age >= 5
            ? "guard"
            : "pikeman"
          : kind === 17
            ? "mounted scout"
            : ["spearman", "healer", "carter"][kind - 4],
    ),
    arms,
  };
}

function wheel(scene: Scene, age: number) {
  const s = new Sculpt(scene);
  if (age >= 5) {
    const rubber = age >= 6;
    s.ball(rubber ? "#252b2e" : IRON, 0, 0, 0, 0.52, 1.18, 1.18, 6);
    s.ball(rubber ? "#859098" : "#697270", 0, 0, 0, 0.57, 0.79, 0.79, 4);
    s.ball(IRON, 0, 0, 0, 0.61, 0.38, 0.38, 4);
    for (let i = 0; i < 4; i++)
      s.box(
        rubber ? "#b6beba" : C.straw,
        0,
        0,
        0,
        0.59,
        0.056,
        0.61,
      ).rotation.x = (i * Math.PI) / 4;
    return s.finish(rubber ? "Rubber tire" : "Steel wheel");
  }
  s.ring(IRON, 0, 0, 0, 1.06, 0.124).rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    s.log(
      C.woodLight,
      [0, 0, 0],
      [0, 0.52 * Math.sin(a), 0.52 * Math.cos(a)],
      0.052,
    );
  }
  s.ball(C.leather, 0, 0, 0, 0.29, 0.31, 0.31);
  return s.finish("oak wheel");
}
export function equipment(
  scene: Scene,
  kind: number,
  enemy: boolean,
  age = 0,
  red = crimson,
): {
  frame: Mesh;
  wheel?: Mesh;
  moving?: Mesh;
  cargo?: Mesh;
  drone?: Mesh;
  rotor?: Mesh;
  tail?: Mesh;
} {
  if (enemy && enemySite(kind))
    return { frame: rivalBuilding(scene, kind, age, red) };
  if (enemy) kind = rivalUnit(kind, age);
  const s = new Sculpt(scene),
    accent = enemy ? red : C.cloth;
  if (kind === 20) return strikePlane(scene, accent);
  if (kind === 21) return transportHelicopter(scene, accent);
  if (kind === 18 && (age >= 6 || enemy)) return strikeDrone(scene, accent);
  if (kind === 17 && age >= 6) return scoutCar(scene, accent);
  if (kind === 13)
    return age >= 6 ? freightTruck(scene, accent) : steamTractor(scene);
  if (age >= 6 && (kind === 11 || (kind >= 14 && kind <= 16)))
    return {
      frame: modernVehicle(scene, kind, accent),
      wheel: wheel(scene, age),
    };
  if (kind >= 14 && kind <= 16) {
    const iron = "#39444b",
      gold = "#dea658",
      color =
        kind === 14
          ? gold
          : kind === 15
            ? enemy
              ? "#975747"
              : "#53716a"
            : accent;
    s.box(iron, 0, 0.67, 0, 1.96, 0.4, 2.99);
    s.box(color, 0, 1.11, 0, 1.8, 0.66, 2.73);
    for (const a of [-1, 1]) {
      s.box(gold, a * 0.91, 1.23, 0, 0.07, 0.07, 2.63);
      for (const z of [-1, 0, 1])
        s.ball(iron, a * 0.94, 0.98, z, 0.11, 0.14, 0.14, 6);
    }
    if (kind === 16) {
      s.box("#44555b", 0, 1.59, 0, 1.98, 0.49, 1.61);
      s.log(iron, [0, 1.8, 0.16], [0, 2.09, 2.3], 0.47);
      s.box(accent, 0, 1.87, 0.14, 1.31, 0.54, 1.16);
    } else {
      s.box(iron, 0, 1.75, -0.51, 1.63, 0.93, 1.34);
      s.box("#85b2b8", 0, 1.85, -0.51, 1.67, 0.54, 1.38);
      s.box(color, 0, 2.27, -0.51, 1.91, 0.16, 1.57);
      if (kind === 14) {
        s.log(gold, [0, 1.52, 0.52], [0, 3.54, 1.33], 0.28);
        s.log(iron, [0, 3.54, 1.33], [0, 1.52, 1.7], 0.07);
        s.box(gold, 0, 1.46, 1.72, 1.31, 0.54, 0.35);
      } else s.box(iron, 0, 1.55, 1.01, 1.76, 0.36, 0.83);
    }
    return {
      frame: s.finish("Industrial vehicle"),
      wheel: wheel(scene, age),
    };
  }
  if (kind === 11) {
    const barrel = new Sculpt(scene);
    s.box(C.wood, 0, 0.59, 0, 2.08, 0.22, 0.33);
    for (const side of [-1, 1]) {
      s.log(
        C.woodLight,
        [side * 0.33, 0.2, -1.34],
        [side * 0.61, 0.94, 0.44],
        0.17,
      );
      s.box(accent, side * 0.56, 0.89, 0.07, 0.29, 0.71, 1.27);
      s.ball(C.straw, side * 0.71, 1, 0.11, 0.14, 0.3, 0.3);
    }
    barrel.log(
      age >= 5 ? "#4a5458" : "#987047",
      [0, 1.05, -0.56],
      [0, 1.37, 1.27],
      0.38,
    );
    for (const z of [-0.51, 0.1, 1.21]) {
      const y = 1.15 + z * 0.175;
      barrel.ring(BRONZE, 0, y, z, 0.79, 0.113).rotation.x = 1.4;
    }
    if (age >= 5) {
      for (const side of [-1, 1])
        s.box("#5e7272", side * 0.68, 1.31, 0.5, 0.66, 1.33, 0.16);
    }
    barrel.ball(C.dark, 0, 1.42, 1.61, 0.46, 0.46, 0.1).rotation.x = -0.17;
    return {
      frame: s.finish("field carriage"),
      wheel: wheel(scene, age),
      moving: barrel.finish("bronze field cannon"),
    };
  }
  if (kind === 9) {
    s.box(C.wood, 0, 0.65, 0, 1.89, 0.28, 3.54);
    for (const side of [-1, 1]) {
      const x = side * 0.73;
      for (const end of [-1, 1]) {
        s.log(C.woodLight, [x, 0.66, 1.49 * end], [x, 2.82, 0], 0.16);
        s.box(IRON, x, 0.78, 1.52 * end, 0.4, 0.53, 0.26);
      }
      s.log(C.wood, [x, 1.52, -0.96], [x, 1.52, 0.96], 0.12);
      s.box(accent, x, 1.89, 0, 0.16, 0.88, 0.95);
      s.box(C.straw, x * 1.14, 1.89, 0, 0.05, 0.33, 0.33).rotation.x = 0.785;
      s.ball(C.straw, x * 1.32, 2.82, 0, 0.19, 0.44, 0.44, 6);
    }
    s.log(IRON, [-0.95, 2.82, 0], [0.95, 2.82, 0], 0.18);
    const beam = new Sculpt(scene);
    beam.log(C.wood, [0, -0.96, 0.97], [0, 1.76, -1.69], 0.16);
    beam.box(accent, 0, -1.03, 1.08, 0.97, 0.94, 0.87);
    for (const z of [0.77, 1.39]) beam.box(C.straw, 0, -1.03, z, 1.03, 1, 0.1);
    beam.ball(C.leather, 0, 1.82, -1.73, 0.91, 0.39, 0.95, 7);
    beam.rock(IRON, 0, 2.07, -1.73, 0.73, 0.69, 0.74, 2);
    return {
      frame: s.finish("Trebuchet carriage"),
      wheel: wheel(scene, age),
      moving: beam.finish("Trebuchet swing"),
    };
  }

  if (kind === 6) {
    s.box(C.wood, 0, 0.68, -2.16, 1.56, 0.18, 2.31);
    for (const side of [-1, 1]) {
      s.log(C.wood, [side * 0.67, 0.66, -1.5], [side * 0.48, 1, 0.43], 0.08);
      for (const y of [0.86, 1.14])
        s.box(C.woodLight, side * 0.78, y, -2.17, 0.13, 0.23, 2.32);
      for (const z of [-1.23, -3.05])
        s.box(IRON, side * 0.83, 1, z, 0.1, 0.79, 0.13);
    }
    s.box(C.woodLight, 0, 0.96, -3.29, 1.5, 0.5, 0.15);
    s.box(C.amber, 0, 1, -1.87, 1.45, 0.42, 0.13);
    return { frame: s.finish("freight wagon"), wheel: wheel(scene, age) };
  }
  s.box(C.wood, 0, 0.59, 0, 1.78, 0.22, 2.99);
  for (const side of [-1, 1]) {
    for (const z of [-1.2, 0, 1.2])
      s.log(C.woodLight, [side * 0.76, 0.6, z], [side * 0.76, 1.79, z], 0.13);
    s.box(accent, side * 0.51, 2, 0, 1.22, 0.22, 3.44).rotation.z =
      -side * 0.49;
    s.log(IRON, [side * 1.04, 1.76, -1.66], [side * 1.04, 1.76, 1.66], 0.095);
    for (const z of [-1.38, 1.38])
      s.box(IRON, side * 0.5, 2.14, z, 1.26, 0.08, 0.12).rotation.z =
        -side * 0.49;
  }
  const moving = new Sculpt(scene);
  moving.log(C.wood, [0, 1.17, -1.16], [0, 1.17, 1.79], 0.33);
  moving.ball(IRON, 0, 1.17, 1.88, 0.8, 0.81, 0.64);
  return {
    frame: s.finish("siege wagon"),
    wheel: wheel(scene, age),
    moving: moving.finish("ram"),
  };
}
