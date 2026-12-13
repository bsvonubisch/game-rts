import { BUILDINGS, halfWidth } from "../game/buildings";
import { height } from "./world";
import { HALF_MAP, MAP_SIZE } from "./map-size";
export type BuildingSite = {
  x: number;
  z: number;
  half: number;
  halfWidth?: number;
  rotation: number;
  level: number;
  shaft?: boolean;
};
export function localDistance(x: number, z: number, site: BuildingSite) {
  const dx = x - site.x,
    dz = z - site.z,
    c = Math.cos(site.rotation),
    s = Math.sin(site.rotation);
  return Math.max(
    Math.abs(dx * c - dz * s) - ((site.halfWidth ?? site.half) - site.half),
    Math.abs(dx * s + dz * c),
  );
}
export function foundationLevel(
  kind: number,
  x: number,
  z: number,
  rotation: number,
) {
  return padLevel(BUILDINGS[kind].half, x, z, rotation, halfWidth(kind));
}
export function padLevel(
  h: number,
  x: number,
  z: number,
  rotation: number,
  w = h,
) {
  const c = Math.cos(rotation),
    s = Math.sin(rotation);
  let level = height(x, z);
  for (let px = -w; px <= w; px += 0.5)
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
      half: BUILDINGS[kind].half,
      halfWidth: halfWidth(kind),
      rotation,
      level: foundationLevel(kind, x, z, rotation),
      shaft: kind === 8 || kind === 23,
    });
  }
  return sites;
}
// A vertex can only be affected by foundations within the blend margin.
// Index the small overlapping set once per layout change, including rotated
// corners. Preserve site order where two blended edges meet.
export class FoundationIndex {
  private size = Math.ceil(MAP_SIZE / 12);
  private buckets: BuildingSite[][] = Array.from(
    { length: this.size * this.size },
    () => [],
  );
  private bin(x: number) {
    return Math.max(
      0,
      Math.min(this.size - 1, Math.floor((x + HALF_MAP) / 12)),
    );
  }
  rebuild(sites: BuildingSite[]) {
    for (const bucket of this.buckets) bucket.length = 0;
    for (const site of sites) {
      const r =
        ((site.halfWidth ?? site.half) + 1.55) *
        (Math.abs(Math.cos(site.rotation)) + Math.abs(Math.sin(site.rotation)));
      for (let z = this.bin(site.z - r); z <= this.bin(site.z + r); z++)
        for (let x = this.bin(site.x - r); x <= this.bin(site.x + r); x++)
          this.buckets[z * this.size + x].push(site);
    }
  }
  near(x: number, z: number) {
    return this.buckets[this.bin(z) * this.size + this.bin(x)];
  }
}
export function settledGround(
  x: number,
  z: number,
  sites: BuildingSite[],
  excavate = true,
  original = height(x, z),
) {
  let weight = 0,
    level = original;
  for (const site of sites) {
    // Sink a full extra terrain cell under the stone collar so a triangle
    // never spans the open shaft, even with free placement between vertices.
    if (
      excavate &&
      site.shaft &&
      (x - site.x) ** 2 + (z - site.z) ** 2 < 2.55 ** 2
    )
      return site.level - 2.6;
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
