import { C, Sculpt } from "./clay";
export const IRON = "#727e7b";
export function ironOutfit(s: Sculpt, worker: boolean) {
  if (worker) {
    // Amber work tunic, full leather apron, tool belt and uncovered curly hair.
    s.ball(C.leather, 0, 0.96, 0.31, 0.75, 0.87, 0.13);
    for (const x of [-0.26, 0.26]) {
      s.log(C.leather, [x, 1.48, 0.18], [x, 1.03, 0.34], 0.055);
      s.ball(IRON, x, 1.3, 0.3, 0.08, 0.08, 0.04);
    }
    s.box("#c7af78", 0, 0.92, 0.42, 0.16, 0.14, 0.05);
    s.log(C.woodLight, [-0.4, 0.62, 0.24], [-0.4, 1.08, 0.24], 0.035);
    s.box(IRON, -0.4, 1.08, 0.24, 0.25, 0.13, 0.13);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4;
      s.ball(
        C.hair,
        Math.sin(a) * 0.27,
        2 + Math.cos(j) * 0.06,
        Math.cos(a) * 0.23,
        0.23,
        0.2,
        0.23,
        6,
      );
    }
    s.ball(C.hair, 0, 1.48, 0.27, 0.48, 0.29, 0.24);
    s.ball(C.leather, 0.33, 0.9, -0.21, 0.3, 0.4, 0.25);
  } else {
    s.ball(IRON, 0, 2.02, -0.015, 0.77, 0.38, 0.67, 12);
    s.ring("#9ba7a0", 0, 1.94, 0, 0.75, 0.06);
    for (const x of [-0.28, 0.28])
      s.ball(IRON, x, 1.79, 0.04, 0.17, 0.31, 0.26);
    s.ball(IRON, 0, 1.16, 0.29, 0.73, 0.65, 0.13);
    for (const x of [-0.25, 0, 0.25])
      for (const y of [0.98, 1.18, 1.38])
        s.ball("#b4bdb2", x, y, 0.38, 0.06, 0.06, 0.025, 6);
    s.log(C.leather, [-0.3, 1.43, 0.24], [0.3, 0.87, 0.34], 0.05);
  }
}
