import type { Scene } from "@babylonjs/core/scene";
import { Sculpt } from "./clay";
import { roofs } from "./roof-colors";

const graphite = "#303d45",
  cream = "#f3e7c7",
  yellow = "#efb842",
  turquoise = "#267a79";
export function powerStation(scene: Scene) {
  const s = new Sculpt(scene);
  s.box("#74797a", 0, 0.18, 0, 7.36, 0.36, 7.1);
  // Two flared concrete cooling towers with hollow rims.
  for (const x of [-1.76, 1.76]) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        dx = Math.sin(a),
        dz = Math.cos(a);
      const p = (r: number, y: number): [number, number, number] => [
        x + dx * r,
        y,
        -1.62 + dz * r,
      ];
      const shade = i % 2 ? "#b4bebe" : "#ced1c8";
      s.log(graphite, p(1.34, 0.3), p(1.24, 1.2), 0.12);
      s.log(shade, p(1.28, 1), p(0.83, 3.54), 0.28);
      s.log(shade, p(0.83, 3.54), p(1.09, 5.35), 0.25);
    }
    s.ring(cream, x, 5.36, -1.62, 2.24, 0.39);
    s.ring("#bf634a", x, 4.87, -1.62, 2.31, 0.23);
    s.log(graphite, [x, 4.11, -1.62], [x, 4.18, -1.62], 0.93);
  }
  s.box(cream, 0, 1.52, 1.56, 6.52, 2.43, 2.52);
  s.box(roofs.production[0], 0, 2.8, 1.56, 6.85, 0.22, 2.82);
  for (let i = -3; i <= 3; i++)
    s.box(roofs.production[1], i * 0.92, 2.96, 1.56, 0.86, 0.12, 2.58);
  s.box(graphite, 0, 1.25, 2.86, 1.33, 1.84, 0.12);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      s.box("#5e919c", d * (1.22 + i * 0.68), 1.68, 2.87, 0.58, 1.21, 0.1);
    s.box(yellow, d * 2.08, 0.61, 2.95, 1.94, 0.18, 0.2);
  }
  s.ball(graphite, 0, 2.65, 3, 1.45, 1.45, 0.29, 12);
  s.log(yellow, [0.17, 3.14, 3.19], [-0.21, 2.64, 3.19], 0.105);
  s.box(yellow, 0, 2.64, 3.19, 0.47, 0.16, 0.12);
  s.log(yellow, [0.17, 2.64, 3.19], [-0.18, 2.17, 3.19], 0.105);
  return s.finish("Power station");
}

export function freightTruck(scene: Scene) {
  const s = new Sculpt(scene),
    wheel = new Sculpt(scene),
    cargo = new Sculpt(scene);
  s.box(graphite, 0, 0.65, -0.35, 1.57, 0.31, 4.18);
  s.box(turquoise, 0, 1.33, 1, 1.79, 1.36, 1.54);
  s.box("#93c5c6", 0, 1.79, 1.78, 1.58, 0.55, 0.09);
  s.box(cream, 0, 2.13, 1, 1.89, 0.16, 1.71);
  s.box(graphite, 0, 1, 1.79, 0.92, 0.44, 0.08);
  s.box("#99a6a7", 0, 0.66, 1.83, 1.89, 0.22, 0.21);
  s.box("#99734a", 0, 0.89, -1.09, 1.82, 0.16, 2.54);
  for (const d of [-1, 1]) {
    s.box("#ffda77", d * 0.68, 1.09, 1.81, 0.32, 0.28, 0.14);
    s.box("#78aaae", d * 0.9, 1.79, 1.02, 0.08, 0.54, 1.21);
    s.box(turquoise, d * 0.9, 1.19, -1.12, 0.11, 0.52, 2.57);
    s.box(yellow, d * 0.96, 1.23, -1.14, 0.05, 0.12, 2.45);
  }
  s.box(turquoise, 0, 1.18, -2.36, 1.85, 0.52, 0.11);
  for (let i = 0; i < 3; i++) {
    const z = -0.34 - i * 0.77;
    cargo.box("#ce9656", 0, 1.47, z, 1.63, 0.98, 0.71);
    for (const d of [-1, 1])
      cargo.box(cream, d * 0.51, 1.98, z, 0.11, 0.06, 0.72);
  }
  wheel.log("#242830", [-0.16, 0, 0], [0.16, 0, 0], 0.7);
  wheel.log("#84929a", [-0.19, 0, 0], [0.19, 0, 0], 0.42);
  wheel.log(cream, [-0.21, 0, 0], [0.21, 0, 0], 0.18);
  for (let i = 0; i < 6; i++)
    wheel.box(graphite, 0, 0, 0, 0.45, 0.06, 0.65).rotation.x =
      (i * Math.PI) / 6;
  return {
    frame: s.finish("Freight truck"),
    wheel: wheel.finish("Truck tire"),
    cargo: cargo.finish("Crated freight"),
  };
}
