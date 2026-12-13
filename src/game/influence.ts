import { knows } from "./technologies";
import { freightSite, garrisonSite, guardReach, rangedReach } from "./roster";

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
    color: "#ffd66d",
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
  { label: "Track", radius: 10, color: "#85dcff", accepts: (k) => k === 29 },
  { label: "Pickup", radius: 16, color: "#ffce72", accepts: freightSite },
  {
    label: "Storage",
    radius: 18,
    color: "#8bf5bb",
    accepts: (k) => k === 1 || k === 27,
  },
];
const sawmill: Zone[] = [
  { label: "Lodges", radius: 20, color: "#8bf5bb", accepts: (k) => k === 7 },
];
export const CONSTRUCTION_BOOST = 12;
export const BOOST_COLOR = "#72eaff";
export const yardZones: Zone[] = [
  {
    label: "Repair and construction",
    radius: 22,
    color: "#8bf5bb",
    accepts: () => true,
    includeSites: true,
    beyond: 0,
  },
  {
    label: "Vehicle dispatch",
    radius: 36,
    color: "#ffd66d",
    accepts: () => true,
    beyond: 22,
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
const hospital: Zone[] = [{ label: "Healing", radius: 12, color: "#8bf5bb" }];
export function zones(
  kind: number | null,
  age: number,
  tech: number,
  guards?: number[],
): Zone[] {
  if (kind === 36)
    return [{ label: "Air cover", radius: AIR_COVER, color: "#73ded4" }];
  if (kind === 26) return yardZones;
  if (kind === 32) return grid;
  if (kind === 28) return depot;
  if (kind === 14) return sawmill;
  if (kind === 9 && knows(tech, 30)) return hospital;
  if (garrisonSite(kind) && age >= 6) {
    const roles = [
      { kind: 4, label: "Sniper", color: "#94d7ab" },
      { kind: 3, label: "Machine gun", color: "#e4bf70" },
      { kind: 19, label: "RPG", color: "#fb9371" },
    ];
    return roles
      .filter((role) => !guards || guards.includes(role.kind))
      .map((role) => ({ ...role, radius: guardReach(role.kind, age) }));
  }
  if (garrisonSite(kind))
    return [
      { label: "Defense", radius: rangedReach(age) + 4, color: "#e4bf70" },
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
