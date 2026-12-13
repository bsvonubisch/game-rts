import { C, Sculpt } from "./clay";
import { BRONZE, IRON } from "./unit-outfits";

export function workerTool(s: Sculpt, age: number) {
  if (age >= 6) {
    s.box("#353e47", 0, -0.34, 0.19, 0.135, 0.72, 0.15);
    s.box("#efac35", 0, 0.055, 0.21, 0.33, 0.32, 0.54);
    s.box("#525f65", 0, 0.06, 0.52, 0.2, 0.2, 0.22);
    s.box("#364654", 0, -0.69, 0.2, 0.31, 0.16, 0.34);
    return;
  }
  s.log(C.wood, [0, -0.6, 0.15], [0, 0.2, 0.15], 0.047);
  if (age === 0) {
    s.rock(C.stone, 0.08, 0.12, 0.15, 0.5, 0.3, 0.2);
    for (const y of [0.04, 0.1, 0.16])
      s.log(C.straw, [-0.08, y, 0.25], [0.13, y, 0.25], 0.022);
  } else if (age === 1) {
    // Cast broad adze, not the same pick with a different color.
    s.box(BRONZE, 0.1, 0.17, 0.15, 0.33, 0.18, 0.15);
    s.ball("#e4b85e", 0.28, 0.13, 0.15, 0.24, 0.45, 0.14, 6);
  } else {
    s.log(IRON, [-0.32, 0.18, 0.15], [0.3, 0.18, 0.15], 0.075);
    s.log("#a8b2aa", [-0.32, 0.18, 0.15], [-0.48, 0.01, 0.15], 0.035);
    s.box("#a8b2aa", 0.31, 0.15, 0.15, 0.19, 0.27, 0.17);
  }
}

export function warriorWeapon(s: Sculpt, age: number) {
  if (age >= 4) {
    s.log("#383d43", [0, -0.58, 0.12], [0, 0.52, 0.12], 0.07);
    s.ball(C.straw, 0, 0.52, 0.12, 0.15, 0.17, 0.15);
    return;
  }
  s.log(C.wood, [0, -0.56, 0.15], [0, 1.04, 0.15], 0.035);
  s.rock(
    age === 0 ? C.stone : age === 1 ? BRONZE : IRON,
    0,
    1.17,
    0.15,
    age === 2 ? 0.27 : 0.21,
    age === 2 ? 0.49 : 0.4,
    0.12,
  );
  for (let j = 0; j < 3; j++)
    s.log(
      C.straw,
      [-0.045, 0.9 + j * 0.055, 0.2],
      [0.045, 0.9 + j * 0.055, 0.2],
      0.018,
    );
}

export function warriorShield(s: Sculpt, age: number, team: string) {
  if (age >= 4) return;
  if (age === 0) {
    s.ball(C.woodLight, -0.03, -0.31, 0.27, 0.63, 0.87, 0.13, 8);
    for (let j = -2; j <= 2; j++)
      s.log(
        C.wood,
        [-0.03 + j * 0.1, -0.62, 0.35],
        [-0.03 + j * 0.1, 0.01, 0.35],
        0.015,
      );
    s.ball(team, -0.03, -0.31, 0.37, 0.2, 0.32, 0.04, 6);
  } else if (age === 1) {
    s.ball(BRONZE, -0.03, -0.31, 0.27, 0.93, 0.93, 0.19, 10);
    s.ball(team, -0.03, -0.31, 0.36, 0.72, 0.72, 0.08, 8);
    s.ball("#e4b85e", -0.03, -0.31, 0.42, 0.25, 0.25, 0.12, 8);
  } else {
    s.box(IRON, -0.03, -0.31, 0.27, 0.75, 1.08, 0.12);
    s.box(team, -0.03, -0.31, 0.35, 0.63, 0.94, 0.07);
    s.log("#d2bf8c", [-0.03, -0.74, 0.4], [-0.03, 0.12, 0.4], 0.038);
    s.ball(IRON, -0.03, -0.31, 0.43, 0.27, 0.25, 0.13, 8);
  }
}
