import { island } from "./islands";
import { HALF_MAP } from "./map-size";

export const maps = {
  plains: {
    name: "Crown Pass",
    type: "Mountain passes",
    brief:
      "Hold the wide central pass or slip through the two narrow gaps in the mountains. The outer woods shelter extra deposits.",
  },
  coast: {
    name: "Twin Harbors",
    type: "Two coastal roads",
    brief:
      "A salt lagoon divides the island. Race for the two land bridges between the lagoon and the open sea.",
  },
  river: {
    name: "Splitwater",
    type: "Bridge and two shallows",
    brief:
      "A winding river cuts the island in two. Cross at the central bridge, find the gravel shallows or build another crossing.",
  },
  triad: {
    name: "Three Crowns",
    type: "3 players · Free-for-all",
    brief:
      "Three towns share a sheltered basin. Take the inner passes or follow the outer coast to reach a rival.",
  },
  crossroads: {
    name: "Four Corners",
    type: "4 players · Free-for-all",
    brief:
      "Four cities face a crossroads between mountain spurs. Secure the center or follow the two routes along your shores.",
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

// The old coordinate system is used only for importing town plans and the
// fixed 400-unit benchmark. Seed zero is a normal skirmish seed.
export const legacyValley = () => makeField("river", 0, true);
export function battlefield(kind: MapKind, seed: number) {
  return makeField(kind, seed, false);
}
function makeField(kind: MapKind, seed: number, classic: boolean) {
  function sample(index: number) {
    let n = (seed + Math.imul(index, 0x9e3779b9)) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  }

  const phase = sample(2) * Math.PI * 2;
  const river = kind === "river",
    lagoon = kind === "coast";
  const land = island(kind, phase, classic);
  const ford = 60 + 2 * Math.floor(sample(5) * 12);
  const fordRows = classic
    ? [
        -48 - 2 * Math.floor(sample(5) * 14),
        66 + 2 * Math.floor(sample(6) * 14),
      ]
    : river
      ? [-ford, ford]
      : [];
  const fordDistance = (z: number) =>
    river
      ? Math.min(Math.abs(z - fordRows[0]), Math.abs(z - fordRows[1]))
      : Infinity;
  const min = lagoon ? -52 : -HALF_MAP,
    max = lagoon ? 52 : HALF_MAP;
  // Opposite bends take exactly as much land from each bank. Keep the
  // crossings centered and straighten the mouth before it reaches the coast.
  const bend = (sample(3) < 0.5 ? -1 : 1) * (3.4 + sample(4) * 2.2);
  function center(t: number) {
    if (classic) return oldRiverX(t) - 3.6 + width(t);
    if (!river) return 0;
    const z = Math.abs(t);
    if (z <= 16 || z >= 110) return 0;
    const inner = z < ford;
    const u = inner ? (z - 16) / (ford - 16) : (z - ford) / (110 - ford);
    return (
      Math.sign(t) * bend * (inner ? 1 : -0.75) * Math.sin(Math.PI * u) ** 2
    );
  }
  function width(t: number) {
    if (classic) return 12.4 + 1.6 * Math.sin(t * 0.05);
    if (river)
      return (
        11.6 +
        1.7 * Math.sin(Math.abs(t) * 0.061 + phase) +
        0.6 * Math.cos(t * 0.094)
      );
    if (!lagoon) return 0;
    return (
      Math.sqrt(Math.max(0, 1 - (t / 52) ** 2)) *
      (17 + 1.5 * Math.sin(t * 0.157 + phase))
    );
  }
  function channelDistance(x: number, z: number) {
    if (river) return Math.abs(x - center(z)) - width(z);
    if (!lagoon) return Infinity;
    if (Math.abs(z) >= 52) return Math.hypot(x, Math.abs(z) - 52);
    return Math.abs(x) - width(z);
  }
  function distance(x: number, z: number) {
    return Math.min(land.coastDistance(x, z), channelDistance(x, z));
  }
  function clearance(x: number, z: number) {
    return Math.min(distance(x, z), land.rockDistance(x, z));
  }
  const homeX = classic ? -10 : -84,
    rivalX = classic ? 116 : 84;
  const homeZ = kind === "triad" ? 70 : kind === "crossroads" ? 82 : -2;
  const rivals: [number, number][] = [[rivalX, classic ? 12 : homeZ]];
  if (kind === "triad") rivals.push([0, -90]);
  if (kind === "crossroads") rivals.push([84, -86], [-84, -86]);
  const fronts =
    rivals.length > 1
      ? []
      : river
        ? []
        : lagoon
          ? [
              [-66, -94, -58],
              [66, -94, 58],
            ]
          : [
              [0, -52, 0],
              [71, -94, 58],
              [-71, -94, -58],
            ];
  return {
    kind,
    seed,
    homeX,
    rivalX,
    rivalZ: rivals[0][1],
    homeZ,
    rivals,
    fronts,
    classic,
    min,
    max,
    center,
    width,
    distance,
    channelDistance,
    clearance,
    fordRows,
    fordDistance,
    ...land,
  };
}
export type Battlefield = ReturnType<typeof battlefield>;
