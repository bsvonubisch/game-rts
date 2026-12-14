import { flank } from "./mountains";
import type { MapKind } from "./battlefields";
import { HALF_MAP } from "./map-size";

// A sampled polar coastline gives the renderer, picker and navigation the
// same coves. The east and west shelves stay clear for a full city on either side.
const STEPS = 1024;
const TAU = Math.PI * 2;
export function island(kind: MapKind, phase: number, classic: boolean) {
  const free = kind === "triad" || kind === "crossroads";
  const rim = new Float32Array(STEPS);
  for (let i = 0; i < STEPS; i++) {
    const a = (TAU * i) / STEPS,
      x = Math.abs(Math.cos(a)),
      z = Math.sin(a);
    const shelf = Math.max(0, Math.min(1, (Math.abs(z) - 0.4) * 4));
    const cape =
      kind === "coast"
        ? 65 * Math.exp(-((x / 0.27) ** 2))
        : kind === "plains"
          ? 17 * Math.exp(-(((x - 0.42) / 0.19) ** 2))
          : 28 * Math.exp(-((x / 0.22) ** 2));
    const edge = classic ? 7 : kind === "plains" ? 4.1 : 4.8;
    const base =
      158 / Math.pow(Math.pow(x, edge) + Math.pow(Math.abs(z), edge), 1 / edge);
    const ruffle =
      4 * Math.sin(20 * x + phase + z * 4) +
      3 * Math.cos(32 * x + z * 10) +
      1.4 * Math.cos(57 * x + phase);
    if (free) {
      // A broad shelf leaves a full town footprint behind each pass.
      const contour = kind === "triad" ? 8 : 16;
      const shelf =
        166 / Math.pow(x ** contour + Math.abs(z) ** contour, 1 / contour);
      const inlet =
        kind === "triad" ? Math.max(0, -z - 0.42) * x ** 2 * 133 : 0;
      rim[i] = shelf - inlet + ruffle * 0.52;
      continue;
    }
    rim[i] =
      base +
      (classic ? 0.38 : 1) * shelf * (ruffle - cape) +
      2 * Math.cos(z * 21 + phase) +
      Math.sin(z * 45);
  }
  function radius(a: number) {
    const t = (a / TAU + 1) * STEPS,
      k = Math.floor(t);
    return rim[k % STEPS] * (1 - (t - k)) + rim[(k + 1) % STEPS] * (t - k);
  }
  function coastDistance(x: number, z: number) {
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF_MAP) return -1;
    return radius(Math.atan2(z, x)) - Math.hypot(x, z);
  }
  function shore(t: number, inset = 0) {
    const a = TAU * t,
      r = radius(a) - inset;
    return { x: r * Math.cos(a), z: r * Math.sin(a) };
  }

  // Each pass is shaped by the foothills of neighboring ranges.
  // Never rely on standing trees to keep a route closed.
  const ranges =
    kind === "triad"
      ? [
          [0, 60, 10, 26],
          [0, 128, 10, 14],
          [-48, -8, 16, 6],
          [48, -8, 16, 6],
          [-113, -8, 14, 7],
          [113, -8, 14, 7],
        ]
      : kind === "crossroads"
        ? [
            [0, 72, 9, 38],
            [0, -72, 9, 38],
            [-72, 0, 38, 9],
            [72, 0, 38, 9],
            [0, 0, 10, 10],
          ]
        : kind === "plains"
          ? [
              [0, -119, 14, 39],
              [0, -39, 18, 24],
              [0, 39, 18, 24],
              [0, 119, 14, 39],
              [-39, 108, 15, 13],
              [39, 108, 15, 13],
              [-39, -108, 15, 13],
              [39, -108, 15, 13],
            ]
          : kind === "coast"
            ? [
                [-40, 86, 15, 13],
                [40, 86, 15, 13],
                [-40, -86, 15, 13],
                [40, -86, 15, 13],
                [-123, 95, 10, 19],
                [123, 95, 10, 19],
                [-123, -95, 10, 19],
                [123, -95, 10, 19],
              ]
            : classic
              ? []
              : [
                  [-43, 115, 11, 18],
                  [43, 115, 11, 18],
                  [-43, -115, 11, 18],
                  [43, -115, 11, 18],
                ];
  const ridges = ranges.map(([x, z, w, h]) => ({ x, z, w, h }));
  function rockDistance(x: number, z: number) {
    let best = Infinity;
    for (const b of ridges) {
      const dx = Math.abs(x - b.x),
        dz = Math.abs(z - b.z);
      if (dx > b.w * 1.17 + 8 || dz > b.h * 1.17 + 8) continue;
      const d = flank(b, x, z);
      best = Math.min(best, d);
    }
    return best;
  }
  return { shore, coastDistance, ridges, rockDistance };
}
