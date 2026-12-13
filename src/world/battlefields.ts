import { HALF_MAP } from "./map-size";

export const maps = {
  plains: {
    name: "Amber Plains",
    type: "Open land",
    brief:
      "Hold the central quarries and patrol both flanks. There’s no water to guard your sides.",
  },
  coast: {
    name: "Gull Coast",
    type: "Shared coast",
    brief:
      "Both towns share the southern bay. Watch for raids along the beach and through the northern woods.",
  },
  lake: {
    name: "Mirror Lake",
    type: "Inland lake",
    brief:
      "A deep lake splits the middle. Both shores leave plenty of room to circle behind a defense.",
  },
  river: {
    name: "Frontier Valley",
    type: "River crossings",
    brief:
      "The original valley. Hold the bridge and scout the two shallows for flanking parties.",
  },
} as const;
export type MapKind = keyof typeof maps;
export const mapKinds = Object.keys(maps) as MapKind[];
export function isMapKind(x: unknown): x is MapKind {
  return typeof x === "string" && Object.hasOwn(maps, x);
}

export function oldRiverX(z: number) {
  return 27 + Math.sin(z * 0.065) * 5;
}

// One local shoreline coordinate system for terrain, the menu, water meshes,
// camera audio and navigation. The coast runs east-west, with open sea south.
export function battlefield(kind: MapKind, seed: number) {
  function sample(index: number) {
    let n = (seed + Math.imul(index, 0x9e3779b9)) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  }

  const bend = 0.033 + sample(1) * 0.016,
    phase = sample(2) * Math.PI * 2,
    widthPhase = sample(3) * Math.PI * 2,
    meander = sample(4) * Math.PI * 2;

  function riverHalfWidth(z: number) {
    if (seed)
      return (
        12 +
        1.8 * Math.sin(z * 0.061 + widthPhase) +
        0.65 * Math.cos(z * 0.1 + phase)
      );
    return 12.4 + 1.6 * Math.sin(z * 0.05);
  }
  function riverX(z: number) {
    // Ease the bends near the starter town so the riverside preset stays dry.
    if (seed) {
      const strength = Math.min(1, Math.max(0, (Math.abs(z - 13) - 10) / 45));
      return (
        45 +
        (3 + 9 * strength) * Math.sin(z * bend + phase) +
        (1.5 + 2 * strength) * Math.sin(z * 0.085 + meander)
      );
    }
    return oldRiverX(z) - 3.6 + riverHalfWidth(z);
  }

  const coast = kind === "coast",
    lake = kind === "lake",
    river = kind === "river";
  const fordRows = river
    ? [
        -48 - 2 * Math.floor(sample(5) * 14),
        66 + 2 * Math.floor(sample(6) * 14),
      ]
    : [];
  const fordDistance = (z: number) =>
    river
      ? Math.min(Math.abs(z - fordRows[0]), Math.abs(z - fordRows[1]))
      : Infinity;
  const min = lake ? -40 : -HALF_MAP,
    max = lake ? 52 : HALF_MAP;
  const shore = (t: number) =>
    82 +
    10 * Math.sin(t * 0.046 + phase) +
    4 * Math.sin(t * 0.102 + meander) -
    23 * Math.exp(-((t / 42) ** 2));
  function center(t: number) {
    if (river) return riverX(t);
    if (coast) return (HALF_MAP + shore(t)) / 2;
    return 4 * Math.sin(t * 0.09 + phase);
  }
  function width(t: number) {
    if (river) return riverHalfWidth(t);
    if (coast) return (HALF_MAP - shore(t)) / 2;
    if (!lake) return 0;
    return (
      Math.sqrt(Math.max(0, 1 - ((t - 6) / 46) ** 2)) *
      (30 + 4 * Math.sin(t * 0.137 + meander) + 2 * Math.cos(t * 0.32 + phase))
    );
  }
  const point = (across: number, along: number) =>
    coast ? { x: along, z: -across } : { x: across, z: along };
  function distance(x: number, z: number) {
    if (kind === "plains") return Infinity;
    if (coast) return z + shore(x);
    if (lake && (z <= min || z >= max))
      return Math.hypot(x - center(z), Math.max(min - z, z - max));
    return Math.abs(x - center(z)) - width(z);
  }
  const homeX = river ? -10 : -84;
  const rivalX = river ? 116 : 84;
  // Midfield and final approach points, well apart even at tower ranges.
  const fronts = river
    ? []
    : lake
      ? [
          [-67, -50],
          [76, 54],
          [-96, -80],
          [103, 81],
        ]
      : coast
        ? [
            [4, 0],
            [61, 54],
            [-32, -39],
            [100, 88],
          ]
        : [
            [4, 0],
            [54, 53],
            [-54, -53],
            [94, 82],
            [-94, -82],
          ];
  const paths = fronts.map(([z, end]) => [
    z,
    homeX + (end === 0 ? 32 : Math.abs(end) > 70 ? -22 : 0),
    end,
  ]);
  return {
    kind,
    seed,
    homeX,
    rivalX,
    fronts: paths,
    hasWater: kind !== "plains",
    coast,
    min,
    max,
    center,
    width,
    point,
    distance,
    fordRows,
    fordDistance,
  };
}
export type Battlefield = ReturnType<typeof battlefield>;
