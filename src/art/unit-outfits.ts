import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { C, Sculpt } from "./clay";
import { WORKER_APPEARANCES, type WorkerAppearance } from "./worker-appearance";

export const IRON = "#727e7b";
export const BRONZE = "#bd8a43";
const LINEN = "#e5d6af";
const WORK_SHIRT = "#708b8b";

export function unitCloth(age: number, kind: number, enemy: boolean) {
  return kind === 1
    ? [C.amber, LINEN, WORK_SHIRT, "#dd9637", LINEN, "#44708a", "#516b65"][age]
    : enemy
      ? "#b74f40"
      : C.cloth;
}

function disc(
  s: Sculpt,
  color: string,
  y: number,
  diameter: number,
  height: number,
  top = diameter,
) {
  return s.add(
    MeshBuilder.CreateCylinder(
      "clay headwear",
      {
        diameterBottom: diameter,
        diameterTop: top,
        height,
        tessellation: 16,
      },
      s.scene,
    ),
    color,
    0,
    y,
    0,
  );
}

function belt(s: Sculpt, color: string, y = 0.94) {
  const b = disc(s, color, y, 0.85, 0.1);
  b.scaling.z = 0.73;
}

export function workerOutfit(
  s: Sculpt,
  age: number,
  p: WorkerAppearance = WORKER_APPEARANCES[0],
  engineer = false,
  team = C.cloth,
) {
  if (age >= 6) {
    const safety = engineer ? "#f7f0dc" : p.alternate ? "#f5be3f" : "#ed902e";
    s.ball(safety, 0, 2.11, 0, 0.96, 0.53, 0.9, 10);
    s.ball(team, 0, 2.13, 0, 0.35, 0.56, 0.92, 10);
    disc(s, team, 2.06, 1.03, 0.095).scaling.z = 1.08;
    disc(s, "#324053", 0.76, 0.94, 0.46).scaling.z = 0.79;
    belt(s, "#24333c");
    for (const d of [-1, 1]) {
      s.box(safety, d * 0.2, 1.19, 0.32, 0.32, 0.53, 0.13);
      s.box("#faf1bf", d * 0.2, 1.13, 0.397, 0.32, 0.096, 0.04);
    }
    s.box(safety, 0, 1.2, -0.31, 0.69, 0.52, 0.13);
    s.box(team, 0, 1.14, -0.38, 0.67, 0.16, 0.04);
    return;
  }
  if (age === 5) {
    const denim = engineer ? "#295b55" : p.alternate ? "#3b5f80" : "#374958";
    disc(s, denim, 0.85, 0.98, 0.53, 0.88).scaling.z = 0.75;
    s.box(denim, 0, 1.08, 0.32, 0.6, 0.41, 0.09);
    for (const side of [-1, 1]) {
      s.log(denim, [side * 0.27, 1.44, 0.15], [side * 0.22, 1.12, 0.36], 0.067);
      s.ball("#d9a250", side * 0.22, 1.19, 0.41, 0.08, 0.08, 0.05);
    }
    s.box(p.leather, 0, 0.81, 0.38, 0.63, 0.36, 0.065);
    s.box(denim, 0.03, 0.87, 0.42, 0.26, 0.15, 0.035);
    const cap = engineer ? C.amber : p.headwear === "hat" ? p.leather : denim;
    s.ball(cap, 0, 2.1, 0, 1.03, 0.44, 0.98, 10);
    s.ball(cap, 0, 2.01, 0.36, 0.94, 0.13, 0.65, 9);
    disc(s, p.trim, 2.01, 0.94, 0.073);
    return;
  }
  if (age >= 4) {
    const vest = engineer ? C.cloth : p.cloth[3];
    disc(s, vest, 0.91, 1, 0.65, 0.85).scaling.z = 0.77;
    for (const side of [-1, 1]) {
      s.ball(vest, side * 0.25, 1.21, 0, 0.46, 0.58, 0.67, 8);
      s.log(vest, [side * 0.32, 1.44, 0.17], [side * 0.12, 1.13, 0.32], 0.096);
    }
    belt(s, p.leather);
    s.box(p.leather, 0, 0.8, 0.345, 0.57, 0.53, 0.1);
    s.box(vest, 0.09, 0.83, 0.403, 0.25, 0.19, 0.04);
    s.ball(C.strawLight, 0.09, 0.88, 0.43, 0.075, 0.075, 0.04, 5);
    if (engineer || p.headwear !== "bare") {
      const color = engineer
        ? "#244a52"
        : p.headwear === "hat"
          ? p.leather
          : vest;
      disc(s, color, 2, engineer ? 1.06 : 0.83, 0.105);
      s.ball(color, 0.045, 2.13, -0.055, 0.94, 0.41, 0.81, 9);
      disc(s, engineer ? C.amber : p.trim, 2.07, 0.89, 0.075).scaling.z = 0.9;
      if (engineer)
        s.box(C.strawLight, 0, 2.17, 0.35, 0.18, 0.18, 0.07).rotation.z =
          Math.PI / 4;
    }
    return;
  }
  if (age >= 3) {
    const tunic = disc(s, p.cloth[3], 0.73, 0.97, 0.45, 0.79);
    tunic.scaling.z = 0.76;
    belt(s, p.leather);
    s.ball(
      p.leather,
      p.alternate ? 0.32 : -0.32,
      0.83,
      0.26,
      0.33,
      0.41,
      0.32,
      6,
    );
    s.box(
      C.strawLight,
      p.alternate ? 0.32 : -0.32,
      0.87,
      0.42,
      0.12,
      0.1,
      0.05,
    );
    s.ball(LINEN, 0, 1.43, 0, 1.05, 0.26, 0.86, 7);
    s.ball(p.cloth[3], 0, 1.32, -0.28, 1.03, 0.56, 0.47, 7);
    s.log(p.leather, [-0.29, 1.45, 0.23], [0.25, 0.93, 0.35], 0.048);
    if (p.headwear === "hat") {
      disc(s, C.straw, 2.01, 1.23, 0.12, 1.12).scaling.z = 0.94;
      disc(s, C.strawLight, 2.19, 0.86, 0.32, 0.6);
      disc(s, p.leather, 2.1, 0.88, 0.09, 0.83);
    } else if (p.headwear === "wrap") {
      s.ball(LINEN, 0, 2.04, -0.11, 0.87, 0.53, 0.78, 8);
      s.ball(p.cloth[3], 0, 2.18, -0.21, 0.86, 0.38, 0.77, 7);
      s.ball(p.cloth[3], 0.1, 2.1, -0.58, 0.33, 0.41, 0.39, 6);
    }
    return;
  }
  if (age === 0) {
    // Broad, asymmetric hide shoulder and a rope-bound bedroll read from above.
    s.ball(
      p.leather,
      p.alternate ? 0.22 : -0.22,
      1.4,
      -0.02,
      0.69,
      0.3,
      0.73,
      6,
    );
    for (let i = 0; i < 5; i++)
      s.ball(C.strawLight, -0.48 + i * 0.12, 1.33, 0.3, 0.14, 0.2, 0.13, 4);
    s.log(C.leather, [-0.31, 1.43, 0.21], [0.26, 0.88, 0.32], 0.045);
    s.log("#b99b6f", [-0.36, 1.06, -0.4], [0.36, 1.06, -0.4], 0.17);
    for (const x of [-0.2, 0.2])
      s.log(C.leather, [x, 0.89, -0.48], [x, 1.24, -0.48], 0.025);
    belt(s, C.leather);
  } else if (age === 1) {
    // Wide woven reed hat, linen skirt and basket: a distinct agricultural silhouette.
    const skirt = disc(
      s,
      p.cloth[1],
      0.74,
      0.94,
      p.alternate ? 0.38 : 0.48,
      0.76,
    );
    skirt.scaling.z = 0.74;
    s.ball(p.trim, 0, 0.89, 0.32, 0.52, 0.73, 0.12, 6);
    s.log(p.trim, [-0.3, 1.44, 0.2], [0.26, 0.94, 0.36], 0.075);
    belt(s, "#b77b35");
    if (p.headwear === "hat") {
      disc(s, p.trim, 2.035, 1.3, 0.075).scaling.z = 0.9;
      disc(s, "#e0bc71", 2.2, 0.78, 0.32, 0.2).scaling.z = 0.92;
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        s.log(
          "#f0d293",
          [Math.sin(a) * 0.1, 2.36, Math.cos(a) * 0.09],
          [Math.sin(a) * 0.61, 2.08, Math.cos(a) * 0.55],
          0.017,
        );
      }
    } else if (p.headwear === "wrap") {
      s.ball(p.trim, 0, 2.06, -0.04, 0.82, 0.25, 0.7, 8);
      disc(s, p.cloth[1], 2.015, 0.82, 0.1).scaling.z = 0.85;
      s.ball(p.trim, -0.32, 1.86, -0.14, 0.16, 0.38, 0.18, 6);
    }
    s.ball("#b88d51", 0, 1.07, -0.4, 0.76, 0.85, 0.42, 6);
    for (let row = 0; row < 5; row++)
      s.log(
        "#e1bd79",
        [-0.32, 0.77 + row * 0.14, -0.58],
        [0.32, 0.77 + row * 0.14, -0.58],
        0.025,
      );
    for (const x of [-0.22, 0, 0.22])
      s.log("#8e653d", [x, 0.73, -0.59], [x, 1.4, -0.59], 0.02);
    for (const x of [-0.3, 0.3])
      s.log(C.leather, [x, 1.45, -0.2], [x, 0.98, 0.31], 0.035);
  } else {
    // A fitted leather cap and long craftsman's apron replace hat, basket and fur.
    s.ball(p.leather, 0, 0.94, 0.32, 0.79, 0.96, 0.16, 8);
    s.box(
      p.leather,
      0,
      p.alternate ? 0.73 : 0.65,
      0.36,
      0.62,
      p.alternate ? 0.2 : 0.35,
      0.09,
    );
    for (const x of [-0.24, 0.24]) {
      s.log("#a97748", [x, 1.47, 0.17], [x, 1.08, 0.37], 0.045);
      s.ball(IRON, x, 1.24, 0.39, 0.08, 0.08, 0.04, 4);
    }
    if (p.alternate) {
      s.box(p.trim, 0.15, 1.1, 0.42, 0.23, 0.2, 0.045);
      s.log(p.trim, [-0.28, 0.64, 0.42], [0.28, 0.64, 0.42], 0.018);
    }
    belt(s, "#533e30");
    s.box("#b6b9a2", 0, 0.95, 0.39, 0.18, 0.13, 0.05);
    if (p.headwear === "hat") {
      s.ball(p.leather, 0, 2.055, -0.035, 0.82, 0.33, 0.72, 8);
      disc(s, p.trim, 1.99, 0.81, 0.08).scaling.z = 0.87;
      for (const x of [-0.31, 0.31])
        s.ball(p.leather, x, 1.79, -0.07, 0.15, 0.42, 0.25, 6);
      s.log("#d2b88a", [0, 2.19, -0.23], [0, 2.2, 0.19], 0.018);
    } else if (p.headwear === "wrap") {
      s.ball(p.trim, 0, 2.04, -0.05, 0.82, 0.24, 0.72, 8);
      disc(s, p.leather, 2.01, 0.81, 0.08).scaling.z = 0.88;
      s.ball(p.trim, 0.3, 1.94, -0.18, 0.25, 0.18, 0.21, 6);
    }
    s.ball("#b78243", -0.33, 0.91, -0.16, 0.28, 0.44, 0.3, 6);
    s.log(C.woodLight, [0.41, 0.67, -0.04], [0.41, 1.1, -0.04], 0.035);
    s.box(IRON, 0.41, 1.1, -0.04, 0.26, 0.13, 0.15);
    s.ball("#a87544", 0, 1.05, -0.34, 0.62, 0.53, 0.21, 6);
    s.box("#ceaa68", 0, 1.1, -0.46, 0.12, 0.11, 0.04);
  }
}

function combatOutfit(s: Sculpt, age: number, ranged: boolean, team: string) {
  if (age >= 6) {
    const slate = "#344653";
    belt(s, slate);
    s.box(slate, 0, 1.09, -0.46, 0.86, 0.9, 0.42);
    s.ball(slate, 0, 2.055, -0.02, 1, 0.55, 0.97, 10);
    s.ball(team, 0, 2.066, -0.02, 0.43, 0.59, 1.01, 10);
    s.box(team, 0, 1.26, -0.68, 0.82, 0.26, 0.06);
    s.ball(team, 0, 1.96, 0.04, 1.07, 0.15, 1.05, 10);
    for (const d of [-1, 1]) {
      s.box(slate, d * 0.22, 1.12, 0.34, 0.38, 0.53, 0.17);
      s.box("#89976b", d * 0.22, 1.21, 0.44, 0.36, 0.13, 0.08);
      s.log(slate, [d * 0.31, 1.49, 0.18], [d * 0.25, 1.29, 0.34], 0.067);
    }
    return;
  }
  if (age >= 5) {
    const navy = "#293c4b";
    disc(s, team, 0.76, 1, 0.52, 0.83).scaling.z = 0.76;
    belt(s, C.leather);
    s.ball(navy, 0, 1.42, 0, 1, 0.18, 0.8);
    for (const y of [0.76, 1.04, 1.19, 1.34])
      s.ball(C.straw, 0, y, 0.39, 0.078, 0.078, 0.064, 5);
    s.log(LINEN, [-0.32, 1.46, 0.24], [0.33, 0.89, 0.31], 0.057);
    s.box("#7d5133", 0, 1.14, -0.41, 0.78, 0.64, 0.37);
    s.log("#ab9878", [-0.46, 1.47, -0.43], [0.46, 1.47, -0.43], 0.118);
    disc(s, navy, 2.1, 0.92, 0.32, 0.82);
    disc(s, team, 2.02, 0.91, 0.09);
    s.ball(C.dark, 0, 1.98, 0.28, 0.84, 0.08, 0.61, 8);
    s.ball(C.straw, 0, 2.13, 0.45, 0.15, 0.15, 0.08, 7);
    return;
  }
  if (age >= 4) {
    const felt = "#333d45";
    disc(s, team, 0.77, 1.06, 0.53, 0.82).scaling.z = 0.78;
    belt(s, C.leather);
    s.ball(LINEN, 0, 1.42, 0, 1, 0.23, 0.83, 8);
    s.log(LINEN, [-0.35, 1.38, 0.22], [0.28, 0.93, 0.35], 0.067);
    for (const y of [0.72, 0.88, 1.05, 1.21])
      s.ball(C.strawLight, -0.09, y, 0.375, 0.078, 0.078, 0.06, 5);
    disc(s, felt, 1.99, ranged ? 1.28 : 1.04, 0.092).rotation.z = 0.085;
    disc(s, felt, 2.17, 0.84, 0.37, 0.69);
    disc(s, team, 2.1, 0.86, 0.095, 0.8);
    s.ball(C.straw, 0.38, 2.1, 0.11, 0.18, 0.18, 0.15, 6);
    s.ball(
      ranged ? LINEN : team,
      0.49,
      2.33,
      -0.18,
      0.23,
      0.32,
      0.85,
      7,
    ).rotation.x = 0.64;
    return;
  }
  if (age >= 3) {
    belt(s, C.leather);
    s.ball(team, 0, 1.08, -0.29, 1.05, 1.06, 0.35, 7);
    s.box(C.straw, 0, 1.18, 0.39, 0.25, 0.25, 0.06).rotation.z = 0.785;
    s.ball("#a8b4b1", 0, 2.06, 0, 0.9, 0.55, 0.84, 8);
    disc(s, IRON, 1.97, ranged ? 1.18 : 0.91, 0.13, ranged ? 0.87 : 0.91);
    if (ranged) {
      s.log(C.straw, [-0.25, 2.03, -0.08], [-0.42, 2.43, -0.41], 0.075);
      s.ball(C.leather, 0, 1.4, 0, 1, 0.19, 0.81, 7);
    } else {
      for (const x of [-0.38, 0.38])
        s.ball("#97a8a8", x, 1.42, 0, 0.42, 0.41, 0.62, 6);
      disc(s, IRON, 1.66, 0.79, 0.19, 0.86).scaling.z = 1.07;
      s.box(C.straw, 0, 1.9, 0.414, 0.075, 0.49, 0.06);
      s.ball(team, 0, 2.37, -0.08, 0.24, 0.31, 0.52, 6);
    }
    return;
  }
  if (age === 0) {
    belt(s, C.leather);
    s.log(C.leather, [-0.29, 1.42, 0.2], [0.29, 0.87, 0.34], 0.05);
    if (ranged) {
      s.ball(C.leather, 0, 2.01, -0.06, 0.76, 0.22, 0.65, 6);
      s.log(C.strawLight, [-0.24, 1.99, -0.03], [-0.33, 2.3, -0.15], 0.045);
    } else {
      s.ball("#94754f", -0.22, 1.4, -0.03, 0.66, 0.26, 0.7, 6);
      s.ball(team, -0.21, 1.43, 0.26, 0.36, 0.21, 0.1, 6);
    }
    return;
  }

  belt(s, C.leather);
  if (ranged) {
    // Ranged troops keep lighter equipment, headwrap in Bronze and a hood in Iron.
    if (age === 1) {
      s.ball(LINEN, 0, 2.04, -0.04, 0.82, 0.32, 0.71, 8);
      const wrap = disc(s, "#c8af7d", 2.025, 0.8, 0.09);
      wrap.scaling.z = 0.85;
      s.ball(LINEN, -0.28, 1.79, -0.19, 0.19, 0.5, 0.18, 6);
      s.ball(BRONZE, 0.28, 1.35, 0.17, 0.28, 0.32, 0.22, 6);
    } else {
      s.ball("#59665b", 0, 2.04, -0.06, 0.84, 0.48, 0.75, 8);
      for (const x of [-0.32, 0.32])
        s.ball("#59665b", x, 1.77, -0.08, 0.18, 0.5, 0.29, 6);
      s.ball("#59665b", 0, 1.7, -0.24, 0.65, 0.51, 0.23, 6);
      s.ball("#59665b", 0, 1.36, -0.25, 1.01, 0.44, 0.38, 6);
      s.ball("#98734e", 0, 1.14, 0.29, 0.72, 0.61, 0.15, 6);
      for (const x of [-0.24, 0, 0.24])
        s.log("#c0a57b", [x, 0.92, 0.39], [x, 1.37, 0.39], 0.022);
      s.ball(team, 0, 0.73, -0.24, 0.85, 0.48, 0.24, 6);
    }
  } else if (age === 1) {
    s.ball(BRONZE, 0, 2.05, -0.03, 0.81, 0.4, 0.71, 10);
    for (let i = 0; i < 6; i++)
      s.ball(
        team,
        0,
        2.29 + Math.sin((i * Math.PI) / 5) * 0.11,
        -0.28 + i * 0.105,
        0.14,
        0.23,
        0.16,
        4,
      );
    for (const x of [-0.29, 0.29])
      s.ball(BRONZE, x, 1.76, 0.08, 0.13, 0.35, 0.25, 6);
    s.ball(BRONZE, 0, 1.15, 0.3, 0.75, 0.65, 0.16, 8);
    s.log("#e7bb67", [-0.29, 1.36, 0.35], [0.29, 1.36, 0.35], 0.035);
    for (let i = 0; i < 5; i++)
      s.box(C.leather, -0.28 + i * 0.14, 0.67, 0.27, 0.11, 0.32, 0.09);
  } else {
    disc(s, IRON, 2.1, 0.8, 0.38, 0.23).scaling.z = 0.87;
    disc(s, "#a9b2a7", 1.95, 0.89, 0.08).scaling.z = 0.84;
    s.box(IRON, 0, 1.8, 0.37, 0.075, 0.27, 0.07);
    for (const x of [-0.31, 0.31])
      s.ball(IRON, x, 1.77, -0.01, 0.14, 0.35, 0.27, 6);
    s.ball(C.leather, 0, 1.14, 0.29, 0.79, 0.73, 0.17, 8);
    for (let row = 0; row < 4; row++)
      for (const x of [-0.24, 0, 0.24])
        s.box(
          row % 2 ? IRON : "#96a099",
          x,
          0.95 + row * 0.135,
          0.39,
          0.21,
          0.11,
          0.07,
        );
    for (const x of [-0.4, 0.4]) s.ball(IRON, x, 1.42, 0, 0.38, 0.27, 0.55, 6);
    s.ball(team, 0, 1.06, -0.3, 0.9, 0.85, 0.21, 6);
  }
}

export function unitOutfit(s: Sculpt, age: number, kind: number, team: string) {
  if (kind === 1) workerOutfit(s, age);
  else combatOutfit(s, age, kind === 3, team);
}
