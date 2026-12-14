import type { Scene } from "@babylonjs/core/scene";
import { Sculpt } from "./clay";

const playerPaint = "#218582",
  ice = "#e5e9d8",
  dark = "#293f4c",
  light = "#88bcc8",
  amber = "#f5bf51";
export function strikePlane(scene: Scene, paint = playerPaint) {
  const s = new Sculpt(scene);
  // Local forward is +Z. Fold the wing shapes back from the shoulders.
  s.ball(ice, 0, 0, 0.03, 0.84, 0.71, 4.14, 12);
  s.ball(paint, 0, 0.11, -0.13, 0.85, 0.66, 3.54, 10);
  s.ball(dark, 0, 0.34, 0.68, 0.67, 0.59, 1.58, 10);
  s.ball(light, 0, 0.39, 0.86, 0.61, 0.53, 1.14, 10);
  s.box(ice, 0, 0.68, -1.53, 0.14, 0.82, 0.77).rotation.x = -0.41;
  s.box(amber, 0, 1.08, -1.7, 0.16, 0.13, 0.73);
  for (const d of [-1, 1]) {
    s.box(paint, d * 0.87, 0.02, -0.26, 1.41, 0.15, 1.09).rotation.y = d * 0.45;
    s.box(ice, d * 1.41, 0.04, -0.54, 0.41, 0.13, 0.89).rotation.y = d * 0.45;
    s.box(amber, d * 1.56, 0.055, -0.62, 0.14, 0.15, 0.9).rotation.y = d * 0.45;
    s.box(paint, d * 0.52, 0.17, -1.58, 0.99, 0.1, 0.51).rotation.y = d * 0.34;
    s.ball(dark, d * 0.35, -0.065, -1.13, 0.42, 0.49, 1.38);
    s.ball(amber, d * 0.35, -0.07, -1.81, 0.27, 0.25, 0.085);
    s.ball(dark, d * 0.45, -0.35, -0.29, 0.21, 0.38, 0.38);
  }
  s.ball(dark, 0, -0.35, 1.17, 0.16, 0.37, 0.36);
  return { frame: s.finish("Strike plane") };
}
export function transportHelicopter(scene: Scene, paint = playerPaint) {
  const s = new Sculpt(scene),
    blade = new Sculpt(scene),
    tail = new Sculpt(scene);
  s.ball(ice, 0, -0.15, 0.22, 1.96, 1.69, 3.47, 12);
  s.ball(paint, 0, 0.13, 0.12, 2.01, 1.51, 3.32, 12);
  s.ball(dark, 0, 0.17, 1.19, 1.82, 1.29, 1.81, 10);
  s.ball(light, 0, 0.24, 1.33, 1.72, 1.13, 1.61, 10);
  s.box(dark, 0, 0.26, 2.07, 0.075, 0.83, 0.14);
  s.log(paint, [0, 0.08, -0.85], [0, 0.44, -3.04], 0.52);
  s.box(paint, 0, 0.63, -2.86, 0.22, 1.21, 0.52).rotation.x = -0.3;
  s.box(amber, 0, 1.21, -3.03, 0.24, 0.14, 0.56);
  s.box(ice, 0, 0.47, -2.57, 1.49, 0.12, 0.43);
  s.log(dark, [0, 0.68, 0], [0, 1.17, 0], 0.26);
  s.ball(amber, 0, 1.25, 0, 0.37, 0.22, 0.37);
  for (const d of [-1, 1]) {
    s.box(paint, d * 0.94, 0, -0.18, 0.12, 1.12, 1.34);
    s.box(dark, d * 1.01, 0.24, -0.18, 0.07, 0.5, 1.08);
    s.box(amber, d * 1.02, -0.26, -0.18, 0.07, 0.12, 0.83);
    s.log(dark, [d * 0.82, -1.18, -1.26], [d * 0.82, -1.18, 1.39], 0.15);
    s.log(dark, [d * 0.82, -1.18, 1.39], [d * 0.82, -0.99, 1.66], 0.15);
    for (const z of [-0.78, 0.74])
      s.log(dark, [d * 0.53, -0.57, z], [d * 0.82, -1.18, z], 0.12);
    blade.box(dark, d * 1.3, 0, 0, 2.61, 0.09, 0.19);
    blade.box(amber, d * 2.52, 0.01, 0, 0.26, 0.1, 0.2);
    blade.box(dark, 0, 0, d * 1.3, 0.19, 0.09, 2.61);
    blade.box(amber, 0, 0.01, d * 2.52, 0.2, 0.1, 0.26);
  }
  tail.box(dark, 0, 0, 0, 0.09, 1.28, 0.14);
  tail.box(ice, 0, 0, 0, 0.09, 0.14, 1.28);
  return {
    frame: s.finish("Transport helicopter"),
    rotor: blade.finish("Lift rotor"),
    tail: tail.finish("Tail rotor"),
  };
}
