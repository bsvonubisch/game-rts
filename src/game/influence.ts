import { freightSite, garrisonSite, rangedReach, workplace } from "./roster";

export type Zone = {
  label: string;
  radius: number;
  color: string;
  accepts?: (kind: number) => boolean;
};

// Use the same center distances as rail.rs, workplaces.rs and specialists.rs.
// Coverage is a placement aid. Actual operation still requires staff and supplies.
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
const hospital: Zone[] = [{ label: "Healing", radius: 12, color: "#8bf5bb" }];
export function zones(kind: number | null, age: number, tech: number): Zone[] {
  if (kind === 28) return depot;
  if (kind === 14) return sawmill;
  if (kind === 9 && workplace(kind, tech)) return hospital;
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
      if (buildings[i + 3] < 1 || !zone.accepts(buildings[i])) continue;
      const d = Math.hypot(x - buildings[i + 1], z - buildings[i + 2]);
      nearest = Math.min(nearest, d);
      if (d <= zone.radius) ids.push(i / 4);
    }
  }
  return { ids, nearest };
}
