import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

export function ornament(scene: Scene, kind: number) {
  const s = new Sculpt(scene);
  if (kind === 19) {
    s.box("#968363", 0, 0.14, 0, 0.65, 0.34, 0.65);
    s.log(C.wood, [-0.42, 0.15, 0], [-0.42, 3.54, 0], 0.075);
    s.box("#ac945f", -0.18, 0.35, 0, 0.71, 0.22, 0.52);
    s.ball("#f1c764", -0.42, 3.58, 0, 0.23, 0.27, 0.23);
    for (let i = 0; i < 7; i++) {
      const x = -0.3 + i * 0.18,
        z = 0.13 * Math.sin(i * 0.94),
        y = 2.74 + 0.08 * Math.sin(i * 0.81);
      const a = -0.52 * Math.cos(i * 0.94);
      s.box(
        i === 6 ? "#eac56c" : i % 2 ? "#248c83" : "#237f77",
        x,
        y,
        z,
        0.218,
        1.15,
        0.055,
      ).rotation.y = a;
      for (const dy of [-0.49, 0.49])
        s.box("#edbf61", x, y + dy, z, 0.224, 0.056, 0.073).rotation.y = a;
      if (i > 0 && i < 6)
        s.box(
          "#ffda84",
          x,
          y,
          z,
          0.21,
          0.65 - Math.abs(3 - i) * 0.24,
          0.088,
        ).rotation.y = a;
    }
  } else if (kind === 20) {
    const bronze = "#b87b42",
      patina = "#568b79",
      dark = "#795537";
    s.box("#a89272", 0, 0.12, 0, 1.66, 0.3, 1.66);
    s.box("#d9c8a7", 0, 0.52, 0, 1.18, 0.68, 1.18);
    s.box("#b39d76", 0, 0.94, 0, 1.43, 0.2, 1.43);
    s.box(dark, 0, 0.54, 0.603, 0.69, 0.32, 0.068);
    for (const x of [-0.21, 0, 0.21])
      s.box("#f5c773", x, 0.54, 0.65, 0.061, 0.16, 0.03);
    s.ball(patina, 0, 1.28, 0, 1.24, 0.78, 0.79);
    s.ball(bronze, 0, 1.55, 0, 0.92, 0.75, 0.68);
    s.ball(bronze, 0, 2.1, 0.02, 0.99, 1.06, 0.92, 12);
    s.ball(dark, 0, 2.36, -0.09, 1.075, 0.73, 1.02, 12);
    s.ball(bronze, 0, 2.06, 0.46, 0.165, 0.21, 0.14);
    for (const side of [-1, 1]) {
      s.ball(dark, side * 0.17, 2.15, 0.444, 0.066, 0.059, 0.046);
      for (let i = 0; i < 4; i++)
        s.ball(
          patina,
          side * (0.35 + 0.14 * Math.sin(i * 0.94)),
          2.22 + i * 0.099,
          0.22,
          0.2,
          0.26,
          0.26,
        );
      s.log("#e4a95c", [side * 0.5, 1.51, 0.27], [0, 1.13, 0.37], 0.064);
    }
    s.ball("#efba67", 0, 1.23, 0.4, 0.18, 0.18, 0.09);
  } else {
    s.box("#795034", 0, 0.1, 0, 1.72, 0.24, 1.66);
    for (const sign of [-1, 1]) {
      s.box("#c6ae86", 0, 0.19, 0.81 * sign, 1.85, 0.32, 0.15);
      s.box("#ceb792", 0.84 * sign, 0.19, 0, 0.15, 0.32, 1.69);
    }
    for (let i = 0; i < 11; i++) {
      const x = 0.61 * Math.sin(i * 2.39),
        z = 0.59 * Math.cos(i * 1.63),
        h = 0.44 + 0.16 * (i % 3);
      s.ball(i % 2 ? "#467642" : "#739545", x, 0.34, z, 0.45, 0.39, 0.45);
      s.log("#658841", [x, 0.32, z], [x, h, z], 0.032);
      for (let j = 0; j < 4; j++)
        s.ball(
          ["#f69a7f", "#f9e3b2", "#f6b445"][i % 3],
          x + 0.105 * Math.sin(j * 1.57),
          h,
          z + 0.105 * Math.cos(j * 1.57),
          0.168,
          0.14,
          0.164,
        );
      s.ball("#bb6330", x, h + 0.04, z, 0.118, 0.128, 0.116);
    }
  }
  return s.finish(["village banner", "bronze bust", "flower bed"][kind - 19]);
}
