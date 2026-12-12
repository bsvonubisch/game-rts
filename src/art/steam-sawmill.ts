import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";
import { pitchedRoof } from "./medieval-buildings";
import { roofs } from "./roof-colors";
import type { WorkplaceModel } from "./workplaces";

const iron = "#39444a",
  red = "#ad4a30",
  brass = "#e6ad58",
  pine = "#e6b778",
  boiler = "#356a64";
export function steamSawmill(scene: Scene): WorkplaceModel {
  const s = new Sculpt(scene);
  // Open timber shed with a brick back wall and a separate engine bay.
  s.box("#a85a40", 1.24, 1.42, -3.04, 4.52, 2.84, 0.43);
  for (const x of [-0.89, 1.25, 3.39]) {
    s.box(C.wood, x, 1.51, -3.29, 0.23, 3.02, 0.24);
    for (const z of [-2.84, 0.58]) {
      s.box(C.wood, x, 1.48, z, 0.24, 2.95, 0.25);
      s.box(iron, x, 0.26, z, 0.36, 0.52, 0.37);
    }
  }
  for (const x of [0.14, 2.32]) {
    s.box(iron, x, 1.72, -3.29, 1.36, 1.26, 0.1);
    for (const d of [-0.29, 0.29])
      for (const y of [1.46, 2])
        s.box("#eab86c", x + d, y, -3.36, 0.47, 0.45, 0.07);
  }
  for (const z of [-3.02, 0.62]) {
    s.box(C.woodLight, 1.25, 2.86, z, 4.62, 0.26, 0.27);
    for (const side of [-1, 1])
      s.log(C.wood, [1.25 + side * 2.15, 2.85, z], [1.25, 3.93, z], 0.13);
  }
  pitchedRoof(s, 1.25, 2.99, -1.2, 5.08, 4.93, 1.08, roofs.production);
  // Lumber stock and cut boards under cover.
  for (let i = 0; i < 6; i++) {
    const x = 0.16 + (i % 3) * 0.63 + Math.floor(i / 3) * 0.15,
      y = 0.36 + Math.floor(i / 3) * 0.59;
    s.log(i % 2 ? C.wood : C.woodLight, [x, y, -2.36], [x, y, 0.54], 0.33);
    s.ball(pine, x, y, 0.84, 0.46, 0.1 + 0.36, 0.09);
  }
  for (let i = 0; i < 7; i++)
    s.box(
      i % 2 ? pine : "#c78b4b",
      2.57,
      i * 0.18 + 0.12,
      -0.83 + (i % 3) * 0.08,
      1.09,
      0.15,
      3.16,
    );
  s.box(red, -2.39, 0.58, -1.42, 2.19, 1.16, 4.12);
  s.log(boiler, [-2.39, 1.67, -2.48], [-2.39, 1.67, -0.18], 0.98);
  for (const z of [-2.44, -1.4, -0.2])
    s.ring(brass, -2.39, 1.67, z, 1.97, 0.13).rotation.x = Math.PI / 2;
  s.box(iron, -2.4, 3.99, -2.45, 0.77, 4.48, 0.77);
  for (const y of [2.83, 4.94, 5.71, 6.17])
    s.box(y > 5 ? brass : red, -2.4, y, -2.45, 0.93, 0.19, 0.93);
  s.box(C.dark, -2.4, 6.29, -2.45, 0.68, 0.08, 0.68);
  s.log(brass, [-2.39, 2.38, -0.69], [-2.39, 3.12, -0.69], 0.18);
  s.log(brass, [-2.39, 3.12, -0.69], [-0.77, 3.12, -0.69], 0.15);
  s.log(brass, [-0.77, 3.12, -0.69], [-0.77, 1.17, -0.69], 0.15);
  // Drive axle and exposed flywheel.
  s.log(iron, [-2.39, 1.55, 0.57], [-2.39, 1.55, 1.52], 0.23);
  const drive = new Sculpt(scene);
  drive.ring(red, 0, 0, 0, 2.52, 0.26).rotation.x = Math.PI / 2;
  drive.ring(iron, 0, 0, 0, 2.78, 0.09).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++)
    drive.box(red, 0, 0, 0, 0.15, 2.54, 0.17).rotation.z = (i * Math.PI) / 4;
  drive.ball(brass, 0, 0, 0.14, 0.57, 0.57, 0.38);
  const wheel = drive.finish("Sawmill flywheel");
  wheel.position.set(-2.39, 1.55, 1.46);
  for (const x of [-0.51, 1.31, 3.15])
    s.box(C.wood, x, 0.49, 2.4, 0.33, 0.98, 1.17);
  s.box(C.woodLight, 1.31, 1, 2.4, 4.66, 0.23, 1.24);
  for (const x of [-0.5, 2.76]) s.box(iron, x, 1.11, 2.42, 0.15, 0.11, 1.23);
  const carriage = new Sculpt(scene);
  carriage.log(C.wood, [-1.42, 0, 0], [1.42, 0, 0], 0.32);
  carriage.ball(pine, 1.72, 0, 0, 0.11, 0.51, 0.51);
  const log = carriage.finish("Feed log");
  log.position.set(1.3, 1.45, 2.33);
  const blade = new Sculpt(scene);
  blade.ball("#a4b2b1", 0, 0, 0, 1.38, 1.38, 0.11);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    blade.box(
      "#c6d3cf",
      0.67 * Math.cos(a),
      0.67 * Math.sin(a),
      0,
      0.18,
      0.17,
      0.09,
    ).rotation.z = a + 0.54;
  }
  blade.ball(iron, 0, 0, 0.09, 0.33, 0.33, 0.21);
  const saw = blade.finish("Mill blade");
  saw.position.set(1.3, 1.41, 2.69);
  const steam = Array.from({ length: 3 }, () => {
    const p = new Sculpt(scene);
    p.ball("#f1f0dc", 0, 0, 0, 1, 0.85, 0.97, 6);
    const puff = p.finish("Vented steam");
    puff.setEnabled(false);
    return puff;
  });
  let speed = 0,
    last = 0,
    phase = 0;
  return {
    model: s.finish("Steam sawmill"),
    parts: [wheel, saw, log, ...steam],
    update(data, offset) {
      let active = 0;
      for (let i = 0; i < 3; i++)
        if (data[offset + 1 + 2 * i] >= 0 && data[offset + 2 + 2 * i] > 0)
          active++;
      speed = active ? 2.5 + active * 0.65 : 0;
    },
    animate(time) {
      phase += Math.min(0.1, time - last) * speed;
      last = time;
      wheel.rotation.z = -phase;
      saw.rotation.z = -phase * 2.5;
      log.position.x = 1.3 + Math.sin(phase * 0.43) * 0.63;
      steam.forEach((p, i) => {
        p.setEnabled(speed > 0);
        if (!speed) return;
        const t = (phase * 0.22 + i / 3) % 1;
        p.position.set(
          -2.4 + t * t * 1.45,
          6.33 + t * 2.9,
          -2.45 + 0.19 * Math.sin(phase + i),
        );
        p.scaling.setAll(Math.min(1, 5 * (1 - t)) * (0.47 + 0.87 * t));
      });
    },
  };
}
