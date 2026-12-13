import { knows } from "./technologies";
import { freightSite, garrisonSite, guardReach, rangedReach } from "./roster";

export const RANGE = {
  green: "#8bf5bb",
  amber: "#ffd66d",
  blue: "#72eaff",
} as const;
export const guardColor = (kind: number) =>
  kind === 4 ? RANGE.green : kind === 3 ? RANGE.amber : RANGE.blue;

export const AIR_COVER = 38;
export type Zone = {
  label: string;
  radius: number;
  color: string;
  accepts?: (kind: number) => boolean;
  includeSites?: boolean;
  beyond?: number;
};

// Use the same center distances as rail.rs, workplaces.rs and specialists.rs.
// Coverage is a placement aid. Actual operation still requires staff and supplies.
const grid: Zone[] = [
  {
    label: "Power",
    radius: 22,
    color: RANGE.amber,
    accepts: (k) => k === 22 || k === 26,
  },
];
export function powerFactor(buildings: Float32Array, id: number, tech: number) {
  const base = id * 4;
  if (!grid[0].accepts!(buildings[base])) return 1;
  for (let i = 0; i < buildings.length; i += 4) {
    if (buildings[i] !== 32 || buildings[i + 3] < 1) continue;
    if (
      Math.hypot(
        buildings[base + 1] - buildings[i + 1],
        buildings[base + 2] - buildings[i + 2],
      ) <= grid[0].radius
    )
      return knows(tech, 37) ? 1.5 : 1.25;
  }
  return 1;
}
const depot: Zone[] = [
  { label: "Track", radius: 10, color: RANGE.blue, accepts: (k) => k === 29 },
  { label: "Pickup", radius: 16, color: RANGE.amber, accepts: freightSite },
  {
    label: "Storage",
    radius: 18,
    color: RANGE.green,
    accepts: (k) => k === 1 || k === 27,
  },
];
const sawmill: Zone[] = [
  { label: "Lodges", radius: 20, color: RANGE.green, accepts: (k) => k === 7 },
];
export const CONSTRUCTION_BOOST = 18;
export const unitHasZone = (kind: number, age: number) =>
  (age >= 5 && kind === 14) || (age >= 6 && (kind === 4 || kind === 17));
export const yardZones: Zone[] = [
  {
    label: "Repair and construction",
    radius: 33,
    color: RANGE.green,
    accepts: () => true,
    includeSites: true,
    beyond: 0,
  },
  {
    label: "Vehicle dispatch",
    radius: 54,
    color: RANGE.amber,
    accepts: () => true,
    beyond: 33,
  },
];

// A vehicle keeps its dispatch area at its home yard throughout a repair.
// A detached vehicle only provides the local construction boost.
export function selectedYard(
  selected: Set<number>,
  details: Float32Array,
  buildings: Float32Array,
) {
  let home: number | null = null;
  for (const id of selected) {
    if (details[id * 5] !== 14) return null;
    const site = details[id * 5 + 3];
    if (
      buildings[site * 4] !== 26 ||
      buildings[site * 4 + 3] < 1 ||
      (home !== null && home !== site)
    )
      return null;
    home = site;
  }
  return home;
}
const hospital: Zone[] = [{ label: "Healing", radius: 12, color: RANGE.green }];
const modernGuardZones = [
  { kind: 4, label: "Sniper" },
  { kind: 3, label: "Machine gun" },
  { kind: 19, label: "RPG" },
].map((role) => ({
  ...role,
  color: guardColor(role.kind),
  radius: guardReach(role.kind, 6),
}));

export function zones(
  kind: number | null,
  age: number,
  tech: number,
  guards?: number[],
): Zone[] {
  if (kind === 36)
    return [{ label: "Air cover", radius: AIR_COVER, color: RANGE.blue }];
  if (kind === 26) return yardZones;
  if (kind === 32) return grid;
  if (kind === 28) return depot;
  if (kind === 14) return sawmill;
  if (kind === 9 && knows(tech, 30)) return hospital;
  if (garrisonSite(kind) && age >= 6) {
    // An empty tower previews its possible coverage, just like placement.
    if (!guards?.some((k) => k >= 0)) return modernGuardZones;
    return modernGuardZones.filter((role) => guards.includes(role.kind));
  }
  if (garrisonSite(kind))
    return [
      { label: "Defense", radius: rangedReach(age) + 4, color: RANGE.amber },
    ];
  return [];
}

export function coverage(
  zone: Zone,
  buildings: Float32Array,
  x: number,
  z: number,
) {
  const ids: number[] = [];
  let nearest = Infinity;
  if (zone.accepts) {
    for (let i = 0; i < buildings.length; i += 4) {
      if (
        buildings[i + 3] < (zone.includeSites ? 0 : 1) ||
        !zone.accepts(buildings[i])
      )
        continue;
      const d = Math.hypot(x - buildings[i + 1], z - buildings[i + 2]);
      if (zone.beyond !== undefined && d <= zone.beyond) continue;
      nearest = Math.min(nearest, d);
      if (d <= zone.radius) ids.push(i / 4);
    }
  }
  return { ids, nearest };
}
