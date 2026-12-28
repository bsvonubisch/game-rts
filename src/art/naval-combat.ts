import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt } from "./clay";

const bronze = "#ebb457",
  gunmetal = "#2e3c46",
  ivory = "#ffefca",
  wood = "#864524",
  grey = "#7a939e";
export function armor(s: Sculpt, age: number, team: string) {
  if (age < 5) {
    // Bronze ram, then rows of painted shields and a taller stern.
    s.log(bronze, [0, 0.22, 1.94], [0, 0.32, 2.96], 0.13);
    for (const sign of [-1, 1]) {
      s.log(wood, [0, 0.52, 1.25], [0, 1.5, 2.42], 0.11);
      s.log(bronze, [0, 1.53, 2.4], [sign * 0.53, 1.28, 2.03], 0.065);
      for (const z of [-1.22, -0.5, 0.22, 0.94]) {
        s.ball(team, sign * 1.04, 0.72, z, 0.16, 0.67, 0.67);
        s.ring(bronze, sign * 1.12, 0.72, z, 0.56, 0.075, 12).rotation.z =
          Math.PI / 2;
        s.ball(bronze, sign * 1.15, 0.72, z, 0.12, 0.21, 0.21);
      }
    }
    if (age >= 2) {
      s.box(wood, 0, 0.95, -1.45, 1.64, 0.54, 0.72);
      s.box(bronze, 0, 1.23, -1.45, 1.69, 0.06, 0.76);
    }
    if (age === 4)
      for (const side of [-1, 1])
        for (const z of [-1.12, -0.52, 0.15]) {
          s.log(
            gunmetal,
            [side * 0.63, 0.86, z],
            [side * 1.49, 0.94, z],
            0.115,
          );
        }
    return;
  }
  for (const sign of [-1, 1]) {
    s.box(grey, sign * 1.06, 0.35, -0.22, 0.3, 0.72, 3.54);
    s.box(team, sign * 1.15, 0.53, -0.22, 0.16, 0.15, 3.55);
    if (age === 6) {
      for (const z of [-1.64, -1.32, -1])
        s.log(ivory, [0.84 * sign, 0.7, z], [1.27 * sign, 1.48, z], 0.126);
      s.log(grey, [sign * 0.99, 0.63, 0.61], [sign * 0.48, 0.63, 2.59], 0.16);
    } else {
      s.log(gunmetal, [sign * 0.56, 0.8, 0.04], [sign * 1.5, 0.93, 0.12], 0.15);
      s.box(wood, sign * 1.14, 0.39, -0.96, 0.23, 0.98, 1.13);
      for (const z of [-1.44, -1.1, -0.76, -0.42])
        s.box(bronze, sign * 1.3, 0.4, z, 0.16, 1.05, 0.14);
    }
  }
  if (age === 6) {
    s.box(grey, 0, 1.85, -0.91, 0.93, 0.65, 0.66);
    s.box(gunmetal, 0, 2.06, -0.91, 0.99, 0.18, 0.71);
    s.log(gunmetal, [0, 1.7, -0.91], [0, 3.12, -0.91], 0.083);
    s.box(ivory, 0, 2.86, -0.93, 1.3, 0.36, 0.2).rotation.y = 0.46;
    s.ball("#d44e2e", 0, 3.2, -0.93, 0.22, 0.23, 0.22);
  } else {
    s.log(gunmetal, [0, 0.7, -0.14], [0, 2.85, -0.14], 0.2);
    s.ring(bronze, 0, 2.69, -0.14, 0.42, 0.08);
  }
}
export function armament(s: Sculpt, age: number, team: string) {
  if (age <= 2) {
    for (const x of age === 1 ? [0] : [-0.36, 0.36]) {
      s.ball(team, x, 0.07, 0, 0.52, 0.76, 0.53);
      s.ball("#d39e67", x, 0.56, 0, 0.46, 0.47, 0.46);
      s.ball(bronze, x, 0.73, 0, 0.54, 0.26, 0.54);
      s.log(wood, [x, 0.62, 0.29], [x, 0.25, 0.49], 0.046);
      s.log(wood, [x, 0.25, 0.49], [x, -0.23, 0.29], 0.046);
      s.log(ivory, [x, 0.19, 0.15], [x, 0.19, 0.89], 0.034);
    }
  } else if (age === 3) {
    s.box(wood, 0, 0.2, 0, 0.39, 0.22, 1.65);
    for (const sign of [-1, 1]) {
      s.log(bronze, [0, 0.24, 0.5], [1.05 * sign, 0.24, 0.06], 0.09);
      s.log(ivory, [1.05 * sign, 0.24, 0.06], [0, 0.24, -0.48], 0.032);
    }
    s.log(gunmetal, [0, 0.35, -0.7], [0, 0.35, 1.17], 0.06);
  } else {
    s.ball(age === 4 ? wood : grey, 0, 0.08, 0, 1.27, 0.83, 1.18);
    s.ring(team, 0, 0.14, 0, 1.16, 0.12);
    for (const x of age === 6 ? [-0.2, 0.2] : [0]) {
      s.log(
        gunmetal,
        [x, 0.25, 0.14],
        [x, 0.42, 1.58],
        age === 6 ? 0.098 : 0.16,
      );
      s.log(
        age === 4 ? bronze : ivory,
        [x, 0.39, 1.33],
        [x, 0.4, 1.48],
        age === 6 ? 0.12 : 0.18,
      );
    }
  }
  const gun = s.finish("Fleet · battery");
  gun.position.set(0, 0.88, 1);
  return gun;
}
// Each escort has one visible shot at a time, shorter than its reload.
export class Volley {
  private bolt: Mesh;
  private splash: Mesh;
  private t = 1;
  private from = [0, 0, 0];
  private to = [0, 0, 0];
  constructor(
    scene: Scene,
    private age: number,
  ) {
    const s = new Sculpt(scene);
    s.log(age >= 4 ? "#ff962d" : wood, [0, 0, -0.96], [0, 0, 0.4], 0.12);
    s.log("#fff4b1", [0, 0, 0], [0, 0, 0.57], 0.16);
    this.bolt = s.finish("Fleet · shot");
    s.ring("#b8f4ec", 0, 0, 0, 2.34, 0.11);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      s.log(
        i % 2 ? "#edfcf7" : "#94d4d7",
        [0, 0, 0],
        [Math.cos(a), 1.25 + (i % 3) * 0.4, Math.sin(a)],
        0.14,
      );
    }
    s.ball("#ffc95c", 0, 0.37, 0, 1.35, 1.45, 1.35);
    this.splash = s.finish("Fleet · impact");
    this.bolt.setEnabled(false);
    this.splash.setEnabled(false);
  }
  launch(row: Float32Array, i: number) {
    this.from = [row[i + 6], 1.76, row[i + 7]];
    this.to = [row[i + 2], row[i + 5], row[i + 3]];
    this.t = 0;
    this.bolt.rotation.y = Math.atan2(
      this.to[0] - this.from[0],
      this.to[2] - this.from[2],
    );
    this.splash.position.set(
      this.to[0],
      this.to[1] > 2 ? this.to[1] : 0.22,
      this.to[2],
    );
  }
  frame(dt: number) {
    if (this.t >= 1) return;
    this.t += dt / (this.age >= 5 ? 0.58 : 0.94);
    const p = Math.min(1, this.t / 0.61),
      h = this.age >= 5 ? 0.76 : 2.55;
    this.bolt.setEnabled(p < 1);
    this.splash.setEnabled(p === 1 && this.t < 1);
    if (p < 1) {
      const at = (i: number) => this.from[i] + p * (this.to[i] - this.from[i]);
      this.bolt.position.set(at(0), at(1) + 4 * p * (1 - p) * h, at(2));
      this.bolt.rotation.x = -Math.atan2(
        this.to[1] - this.from[1] + 4 * (1 - 2 * p) * h,
        Math.hypot(this.to[0] - this.from[0], this.to[2] - this.from[2]),
      );
    } else {
      const d = (this.t - 0.61) / 0.39;
      this.splash.scaling.set(
        0.65 + d,
        Math.max(0.01, Math.sin(d * Math.PI)),
        0.65 + d,
      );
    }
  }
  dispose() {
    this.bolt.dispose();
    this.splash.dispose();
  }
}
