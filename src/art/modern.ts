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
  // Copper return mains wrap around the hall to the cooling towers.
  // Leave the central roof and the loading apron clear.
  for (const d of [-1, 1]) {
    const x = d * 3.48;
    s.log("#cb8144", [x, 0.63, -1.62], [x, 0.63, 1.56], 0.145);
    s.log("#cb8144", [x, 0.63, 1.56], [x, 2.38, 1.56], 0.145);
    s.log("#cb8144", [x, 2.38, 1.56], [3.1 * d, 2.38, 1.56], 0.145);
    s.log("#cb8144", [x, 0.63, -1.62], [1.76 * d, 0.63, -1.62], 0.145);
    for (const z of [-1.12, -0.32, 0.48, 1.28])
      s.box(graphite, x, 0.61, z, 0.35, 0.37, 0.09);
    // Roof-mounted transformer bank, ceramic insulators and hazard paint.
    const tx = d * 2.15;
    s.box(graphite, tx, 3.18, 1.5, 1.28, 0.44, 1.17);
    for (let i = -2; i <= 2; i++)
      s.box("#758b8e", tx + i * 0.23, 3.25, 1.5, 0.105, 0.48, 1.28);
    s.box(yellow, tx, 3.53, 1.5, 1.23, 0.09, 0.86);
    for (let j = -1; j <= 1; j++) {
      const px = tx + j * 0.4;
      s.box(graphite, px, 3.73, 1.5, 0.095, 0.46, 0.095);
      for (const y of [3.65, 3.8])
        s.ball(cream, px, y, 1.5, 0.245, 0.1, 0.245, 6);
    }
    s.box(graphite, d * 1.98, 0.47, 3.14, 2.44, 0.2, 0.3);
    for (let i = -2; i <= 2; i++)
      s.box(yellow, d * 1.98 + i * 0.49, 0.48, 3.14, 0.24, 0.21, 0.32);
  }
  s.ball(graphite, 0, 2.65, 3, 1.45, 1.45, 0.29, 12);
  s.log(yellow, [0.17, 3.14, 3.19], [-0.21, 2.64, 3.19], 0.105);
  s.box(yellow, 0, 2.64, 3.19, 0.47, 0.16, 0.12);
  s.log(yellow, [0.17, 2.64, 3.19], [-0.18, 2.17, 3.19], 0.105);
  return s.finish("Power station");
}

export function freightTruck(scene: Scene, paint = turquoise) {
  const s = new Sculpt(scene),
    wheel = new Sculpt(scene),
    cargo = new Sculpt(scene);
  s.box(graphite, 0, 0.65, -0.35, 1.57, 0.31, 4.18);
  s.box(paint, 0, 1.33, 1, 1.79, 1.36, 1.54);
  s.box("#93c5c6", 0, 1.79, 1.78, 1.58, 0.55, 0.09);
  s.box(cream, 0, 2.13, 1, 1.89, 0.16, 1.71);
  s.box(paint, 0, 2.22, 1, 0.69, 0.05, 1.7);
  s.box(graphite, 0, 1, 1.79, 0.92, 0.44, 0.08);
  s.box("#99a6a7", 0, 0.66, 1.83, 1.89, 0.22, 0.21);
  s.box("#99734a", 0, 0.89, -1.09, 1.82, 0.16, 2.54);
  for (const d of [-1, 1]) {
    s.box("#ffda77", d * 0.68, 1.09, 1.81, 0.32, 0.28, 0.14);
    s.box("#78aaae", d * 0.9, 1.79, 1.02, 0.08, 0.54, 1.21);
    s.box(paint, d * 0.9, 1.19, -1.12, 0.11, 0.52, 2.57);
    s.box(yellow, d * 0.96, 1.23, -1.14, 0.05, 0.12, 2.45);
  }
  s.box(paint, 0, 1.18, -2.36, 1.85, 0.52, 0.11);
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

// An independently controlled airport unit. The rotating blades share one mesh.
export function strikeDrone(scene: Scene, paint = turquoise) {
  const frame = new Sculpt(scene),
    blade = new Sculpt(scene);
  frame.ball(graphite, 0, -0.06, 0, 1.34, 0.66, 1.8, 10);
  frame.ball(cream, 0, 0.12, 0, 1.46, 0.63, 1.85, 10);
  frame.ball(paint, 0, 0.27, -0.11, 1.12, 0.47, 1.42, 10);
  for (const s of [-1, 1]) {
    frame.box("#cc4b32", s * 0.18, 0.493, -0.05, 0.23, 0.11, 0.83);
    frame.box(cream, s * 0.18, 0.56, 0.09, 0.22, 0.04, 0.13);
  }
  frame.ball(graphite, 0, -0.31, 0.55, 0.79, 0.69, 0.76, 10);
  frame.ball("#4ea4bd", 0, -0.31, 0.87, 0.51, 0.5, 0.18, 10);
  frame.ball("#bbf4ee", -0.08, -0.24, 0.96, 0.16, 0.13, 0.06);
  for (const side of [-1, 1]) {
    frame.log(
      graphite,
      [side * 0.47, -0.15, -0.3],
      [side * 0.65, -0.67, -0.38],
      0.065,
    );
    frame.log(
      cream,
      [side * 0.65, -0.67, -0.71],
      [side * 0.65, -0.67, 0.66],
      0.085,
    );
    for (const end of [-1, 1]) {
      const x = side * 1.14,
        z = end * 0.98;
      frame.log(graphite, [side * 0.32, 0, end * 0.37], [x, 0.13, z], 0.126);
      frame.ring(paint, x, 0.25, z, 1.47, 0.125);
      frame.log(cream, [x, 0.04, z], [x, 0.29, z], 0.2);
      frame.ball(end === 1 ? yellow : "#eb7453", x, 0.28, z, 0.31, 0.24, 0.31);
    }
    blade.ball(graphite, side * 0.37, 0, 0, 0.66, 0.061, 0.17, 6);
    blade.ball(yellow, side * 0.61, 0, 0, 0.145, 0.07, 0.124, 6);
  }
  return {
    frame: frame.finish("Strike drone"),
    rotor: blade.finish("Survey rotor"),
  };
}

export function scoutCar(scene: Scene, paint: string) {
  const s = new Sculpt(scene),
    wheel = new Sculpt(scene);
  s.box(graphite, 0, 0.51, 0, 1.66, 0.25, 2.77);
  s.box(paint, 0, 0.85, 0, 1.88, 0.59, 2.86);
  s.box("#7fabb6", 0, 1.36, -0.31, 1.7, 0.63, 1.79);
  s.box(paint, 0, 1.71, -0.32, 1.85, 0.16, 1.93);
  s.box(graphite, 0, 0.81, 1.46, 1.12, 0.33, 0.13);
  for (let i = -2; i <= 2; i++)
    s.box(cream, i * 0.19, 0.81, 1.535, 0.076, 0.24, 0.046);
  for (const d of [-1, 1]) {
    s.box(graphite, 0, 0.53, d * 1.52, 1.96, 0.21, 0.23);
    s.ball("#ffd579", d * 0.74, 0.89, 1.45, 0.29, 0.29, 0.11);
    s.box(paint, d * 0.84, 1.38, -0.28, 0.09, 0.62, 0.12);
    for (const z of [-1.17, 0.54])
      s.box(paint, d * 0.84, 1.36, z, 0.11, 0.63, 0.1);
    for (const z of [-0.96, 0.96])
      s.box(graphite, d * 0.92, 0.95, z, 0.31, 0.14, 1.09);
  }
  s.box(cream, 0, 1.812, -0.4, 0.84, 0.05, 0.79);
  s.log(graphite, [0.72, 1.78, -1.03], [0.72, 2.36, -1.03], 0.031);
  s.ball(yellow, 0.72, 2.37, -1.03, 0.12, 0.12, 0.12);
  s.ball(graphite, 0, 1.04, -1.55, 0.9, 0.9, 0.32);
  s.ball("#abb6af", 0, 1.04, -1.7, 0.49, 0.49, 0.11);
  wheel.ball("#282f33", 0, 0, 0, 0.42, 0.94, 0.94, 10);
  wheel.ball("#abb6af", 0, 0, 0, 0.46, 0.54, 0.54, 8);
  for (let i = 0; i < 3; i++)
    wheel.box(graphite, 0, 0, 0, 0.48, 0.06, 0.47).rotation.x =
      (i * Math.PI) / 3;
  // One instanced companion, including four propeller discs, per scout.
  const drone = new Sculpt(scene);
  drone.ball(cream, 0, 0, 0, 0.63, 0.36, 0.78, 8);
  drone.box(paint, 0, 0.14, 0, 0.39, 0.11, 0.53);
  drone.ball(graphite, 0, -0.12, 0.27, 0.39, 0.32, 0.38);
  drone.ball("#71d3ec", 0, -0.12, 0.43, 0.21, 0.21, 0.08);
  for (const side of [-1, 1]) {
    drone.log(
      graphite,
      [-0.45, 0, -0.41 * side],
      [0.45, 0, 0.41 * side],
      0.062,
    );
    for (const end of [-1, 1]) {
      drone.ring(graphite, 0.45 * side, 0.09, end * 0.41, 0.6, 0.073);
      drone.ball(paint, 0.45 * side, 0.07, end * 0.41, 0.18, 0.18, 0.18);
      drone.box(
        cream,
        0.45 * side,
        0.12,
        end * 0.41,
        0.49,
        0.038,
        0.1,
      ).rotation.y = side * end * 0.8;
    }
  }
  return {
    frame: s.finish("Scout car"),
    wheel: wheel.finish("Scout tire"),
    drone: drone.finish("Survey drone"),
  };
}
