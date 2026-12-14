import { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
import { workerOutfit } from "./unit-outfits";
import { workerTool } from "./unit-equipment";
import { WORKER_APPEARANCES, type WorkerAppearance } from "./worker-appearance";

function face(s: Sculpt, p: WorkerAppearance, age: number) {
  const covered = age > 0 && p.headwear !== "bare";
  s.ball(p.skin, 0, 1.69, 0.035, p.faceWidth, p.faceHeight, 0.59, 10);
  for (const side of [-1, 1]) {
    s.ball(p.skin, side * p.faceWidth * 0.51, 1.68, 0.04, 0.15, 0.23, 0.18, 6);
    const x = side * p.eyeSpacing;
    s.ball(C.dark, x, 1.8, 0.311, 0.065, 0.085, 0.04, 6);
    s.log(p.hair, [x - 0.05, 1.88, 0.3], [x + 0.04, 1.89, 0.31], 0.024);
  }
  s.ball(p.skin, 0, 1.67, 0.35, p.noseWidth, 0.17, 0.19, 6);
  s.log("#996249", [-0.08, 1.5, 0.305], [0.08, 1.5, 0.305], 0.014);
  if (p.beard === "full" || p.beard === "short") {
    s.ball(
      p.hair,
      0,
      1.48,
      0.23,
      p.faceWidth * 0.8,
      p.beard === "full" ? 0.38 : 0.2,
      0.29,
      6,
    );
    if (p.beard === "full")
      for (let i = 0; i < 5; i++)
        s.ball(
          p.hair,
          (i - 2) * 0.09,
          1.39 + Math.abs(i - 2) * 0.025,
          0.31,
          0.15,
          0.2,
          0.15,
          4,
        );
  } else if (p.beard === "moustache") {
    for (const side of [-1, 1])
      s.ball(p.hair, side * 0.095, 1.56, 0.32, 0.25, 0.11, 0.12, 6).rotation.z =
        side * 0.15;
  }
  s.ball(
    p.hair,
    0,
    covered ? 1.75 : 1.8,
    -0.23,
    p.faceWidth * 0.93,
    covered ? 0.34 : 0.42,
    0.2,
    6,
  );
  if (p.hairstyle === "curls" || p.hairstyle === "crop") {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399,
        size = covered ? 0.19 : p.hairstyle === "crop" ? 0.2 : 0.26;
      s.ball(
        p.hair,
        Math.sin(a) * p.faceWidth * 0.38,
        (covered ? 1.84 : 2) + Math.cos(i * 2.1) * (covered ? 0.025 : 0.055),
        Math.cos(a) * 0.23,
        size,
        size * 0.8,
        size,
        6,
      );
    }
  } else if (p.hairstyle === "receding") {
    for (const side of [-1, 1])
      s.ball(p.hair, side * 0.31, 1.93, -0.03, 0.15, 0.25, 0.43, 6);
  } else {
    s.ball(p.hair, 0, 2.01, -0.04, p.faceWidth * 1.06, 0.26, 0.62, 8);
    if (p.hairstyle === "swept") {
      for (let i = 0; i < 4; i++)
        s.log(
          p.hair,
          [-0.25 + i * 0.1, 2.04, 0.22],
          [-0.06 + i * 0.1, 2.12, -0.12],
          0.06,
        );
    } else if (p.hairstyle === "bun") {
      s.ball(p.hair, 0, 1.99, -0.43, 0.41, 0.38, 0.36, 8);
      s.log(p.trim, [-0.14, 1.94, -0.55], [0.14, 1.94, -0.55], 0.025);
    } else {
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++)
          s.ball(
            p.hair,
            side * (0.32 + Math.sin(i * 2) * 0.025),
            1.84 - i * 0.12,
            -0.17,
            0.15,
            0.19,
            0.16,
            6,
          );
      for (const x of [-0.32, 0.32])
        s.ball(p.trim, x, 1.31, -0.17, 0.17, 0.09, 0.18, 4);
    }
  }
}

export function createUnitFoot(scene: Scene, age: number, skin = C.skin) {
  const f = new Sculpt(scene);
  if (age >= 6) {
    f.box("#42525c", 0, -0.2, 0, 0.29, 0.45, 0.32);
    f.ball("#303840", 0, -0.41, 0.074, 0.36, 0.25, 0.52, 6);
    f.box("#222b32", 0, -0.514, 0.094, 0.31, 0.08, 0.42);
    return f.finish("Modern boot");
  }
  f.ball(skin, 0, -0.18, 0, 0.27, 0.45, 0.28);
  f.ball(C.leather, 0, -0.43, 0.09, 0.34, 0.26, 0.48);
  if (age === 1) {
    for (const y of [-0.12, -0.25])
      f.log("#b88d51", [-0.13, y, 0.11], [0.13, y, 0.11], 0.025);
  } else if (age >= 2) {
    f.ball("#69796e", 0, -0.12, 0, 0.3, 0.3, 0.31, 6);
    f.ball(C.leather, 0, -0.3, 0, 0.32, 0.34, 0.34, 6);
  }
  return f.finish("soft leather boot");
}

export function createWorkerTemplate(
  scene: Scene,
  age: number,
  variant: number,
  enemy = false,
  engineer = false,
  team = C.cloth,
) {
  const p = WORKER_APPEARANCES[variant],
    cloth =
      enemy || (typeof window !== "undefined" && window.firstDawnPeer)
        ? team
        : age === 6
          ? ["#2e7183", "#345776", "#28625f"][variant % 3]
          : age === 5
            ? ["#d9b685", "#a7c7c7", "#e1a15e"][variant % 3]
            : age >= 4
              ? ["#f3ddb6", "#ded6b7", "#e8c99e"][variant % 3]
              : p.cloth[age],
    s = new Sculpt(scene);
  s.ball(cloth, 0, 1.04, 0, 0.92, 1.06, 0.65, 10);
  if (age === 0)
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      s.ball(
        cloth,
        Math.sin(a) * 0.37,
        0.64,
        Math.cos(a) * 0.27,
        0.23,
        0.27,
        0.15,
        6,
      );
    }
  face(s, p, age);
  workerOutfit(s, age, p, engineer, team);
  if (age < 6) s.ball(team, 0, 1.415, 0, 1.06, 0.19, 0.77, 9);
  if (engineer && age >= 6) {
    s.box("#263944", 0, 1.08, -0.42, 0.71, 0.83, 0.31);
    s.box("#e6bc4f", 0, 1.11, -0.59, 0.48, 0.13, 0.06);
  } else if (engineer) {
    for (const x of [-0.21, 0.06]) {
      s.log("#f9eacf", [x, 0.77, -0.44], [x + 0.11, 1.66, -0.44], 0.125);
      s.log(team, [x + 0.04, 1.1, -0.44], [x + 0.055, 1.21, -0.44], 0.138);
    }
  }
  const body = s.finish(
    [
      "Stone",
      "Bronze",
      "Iron",
      "Medieval",
      "Gunpowder",
      "Industrial",
      "Modern",
    ][age] +
      " clay worker body variant " +
      variant,
  );
  const arms = [-1, 1].map((side) => {
    const a = new Sculpt(scene);
    a.ball(p.skin, 0, -0.17, 0, 0.29, 0.48, 0.31);
    a.ball(p.skin, 0, -0.4, 0.07, 0.27, 0.24, 0.3);
    a.ball(cloth, 0, 0.015, 0, 0.32, 0.2, 0.32);
    if (age) {
      a.ball(cloth, 0, -0.07, 0, 0.34, 0.3, 0.34, 6);
      a.ball(p.trim, 0, -0.18, 0, 0.35, 0.1, 0.34, 6);
    }
    if (side === 1 && engineer && age >= 6) {
      a.box("#243942", 0, -0.36, 0.27, 0.68, 0.78, 0.13);
      a.box("#79b6bf", 0, -0.36, 0.35, 0.55, 0.65, 0.045);
      for (const y of [-0.51, -0.39, -0.27])
        a.box("#fff4d7", 0, y, 0.38, 0.37, 0.039, 0.018);
    } else if (side === 1 && engineer) {
      a.log(C.wood, [0, -0.55, 0.14], [0, 0.13, 0.25], 0.055);
      a.box("#687676", 0, 0.14, 0.25, 0.5, 0.21, 0.23);
      a.box(C.straw, 0, 0.14, 0.25, 0.12, 0.23, 0.25);
    } else if (side === 1) workerTool(a, age);
    return a.finish("worker sculpted arm variant " + variant);
  });
  const foot = createUnitFoot(scene, age, p.skin);
  for (const mesh of [body, ...arms, foot]) {
    mesh.isPickable = false;
    mesh.setEnabled(false);
  }
  return { body, arms, foot };
}
