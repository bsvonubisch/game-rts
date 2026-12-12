import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const iron = "#303940",
  brass = "#edb65f",
  paint = "#177874",
  red = "#ae4e34";
// Local +Z points down the road. The two large driving wheels sit under
// the driver's canopy, with a much smaller pair beneath the smokebox.
export function steamTractor(scene: Scene) {
  const s = new Sculpt(scene),
    wheel = new Sculpt(scene),
    cargo = new Sculpt(scene);
  s.box(iron, 0, 0.65, 0, 1.3, 0.28, 2.88);
  s.log(paint, [0, 1.07, -0.13], [0, 1.07, 0.99], 0.54);
  for (const z of [0, 0.75, 1.13])
    s.ring(brass, 0, 1.07, z, 1.09, 0.077).rotation.x = Math.PI / 2;
  s.log(iron, [0, 1.07, 1.14], [0, 1.07, 1.39], 0.42);
  s.ball(brass, 0, 1.07, 1.81, 0.33, 0.33, 0.1);
  s.log(iron, [0, 1.48, 1], [0, 2.42, 1], 0.14);
  s.ring(brass, 0, 2.41, 1, 0.35, 0.12);
  s.ball(brass, 0, 1.64, 0.27, 0.47, 0.56, 0.47);
  s.box(red, 0, 0.54, 1.55, 1.47, 0.22, 0.16);
  for (const side of [-1, 1]) {
    const x = 0.56 * side;
    s.ball("#ffe8a6", x, 0.86, 1.46, 0.26, 0.26, 0.25);
    s.log(brass, [x, 1.05, 0.76], [x, 1.05, -0.24], 0.054);
    s.log(iron, [x, 0.69, -0.88], [x, 2.21, -0.88], 0.066);
    s.box(paint, side * 0.85, 1.53, -0.56, 0.49, 0.11, 1.1);
  }
  s.box(paint, 0, 2.22, -0.56, 1.65, 0.17, 1.27);
  s.box(brass, 0, 2.13, -0.56, 1.67, 0.075, 1.29);
  s.ball(C.cloth, 0, 1.24, -0.58, 0.68, 0.89, 0.55);
  s.ball("#c98a55", 0, 1.79, -0.53, 0.47, 0.52, 0.48);
  s.ball(iron, 0, 1.98, -0.45, 0.61, 0.24, 0.64);
  s.box(iron, 0, 0.57, -1.69, 0.21, 0.15, 1);
  s.box(C.wood, 0, 0.79, -2.14, 1.64, 0.15, 1.36);
  for (const side of [-1, 1]) {
    s.box(C.woodLight, side * 0.79, 1, -2.14, 0.11, 0.46, 1.36);
    s.box(C.woodLight, 0, 1, -2.14 + side * 0.63, 1.58, 0.46, 0.1);
    cargo.box("#d79748", side * 0.35, 1.24, -2.14, 0.66, 0.81, 1.11);
    cargo.box(iron, side * 0.35, 1.26, -2.14, 0.1, 0.82, 1.12);
  }
  wheel.ring(iron, 0, 0, 0, 1.16, 0.24).rotation.z = Math.PI / 2;
  wheel.ring(red, 0, 0, 0, 0.99, 0.11).rotation.z = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI) / 5;
    wheel.box(red, 0, 0, 0, 0.1, 1, 0.065).rotation.x = a;
  }
  wheel.log(brass, [-0.14, 0, 0], [0.14, 0, 0], 0.13);
  return {
    frame: s.finish("Steam traction engine"),
    wheel: wheel.finish("Drive wheel"),
    cargo: cargo.finish("Freight crates"),
  };
}
