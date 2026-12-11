import { height } from "./world";
export type BuildingSite = {
  x: number;
  z: number;
  half: number;
  rotation: number;
  level: number;
};
export function localDistance(x: number, z: number, site: BuildingSite) {
  const dx = x - site.x,
    dz = z - site.z,
    c = Math.cos(site.rotation),
    s = Math.sin(site.rotation);
  return Math.max(Math.abs(dx * c - dz * s), Math.abs(dx * s + dz * c));
}
export function foundationLevel(
  kind: number,
  x: number,
  z: number,
  rotation: number,
) {
  const h = kind === 0 || kind === 5 ? 3 : 4,
    c = Math.cos(rotation),
    s = Math.sin(rotation);
  let level = height(x, z);
  for (let px = -h; px <= h; px += 0.5)
    for (let pz = -h; pz <= h; pz += 0.5)
      level = Math.max(level, height(x + px * c + pz * s, z - px * s + pz * c));
  return level + 0.04;
}
export function buildingSites(
  data: Float32Array,
  rotations: Float32Array,
): BuildingSite[] {
  const sites: BuildingSite[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const [kind, x, z, progress] = data.subarray(i, i + 4);
    if (progress < 0 || kind === 3) continue;
    const rotation = rotations[i / 4] || 0;
    sites.push({
      x,
      z,
      half: kind === 0 || kind === 5 ? 3 : 4,
      rotation,
      level: foundationLevel(kind, x, z, rotation),
    });
  }
  return sites;
}
export function settledGround(x: number, z: number, sites: BuildingSite[]) {
  const original = height(x, z);
  let weight = 0,
    level = original;
  for (const site of sites) {
    const d = localDistance(x, z, site) - site.half - 0.45;
    const t = Math.max(0, Math.min(1, 1 - d / 1.1));
    const w = t * t * (3 - 2 * t);
    if (w > weight) {
      weight = w;
      level = original + (site.level - original) * w;
    }
  }
  return level;
}
