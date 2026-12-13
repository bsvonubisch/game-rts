import { battlefield, isMapKind } from "./battlefields";
export { oldRiverX } from "./battlefields";

// The page passes this seed to its worker. Seed zero preserves the old
// shoreline for layouts saved before procedural rivers.
const requested =
  typeof location !== "undefined"
    ? new URLSearchParams(location.search).get("seed")
    : null;
export const mapSeed =
  requested !== null
    ? Number(requested) >>> 0
    : typeof window === "undefined" ||
        !new URLSearchParams(location.search).has("map")
      ? 0
      : crypto.getRandomValues(new Uint32Array(1))[0] || 1;
export const FRONTIER_SHIFT = 28;
export const EAST_SHIFT = 26 + FRONTIER_SHIFT;

const requestedMap =
  typeof location === "undefined"
    ? null
    : new URLSearchParams(location.search).get("map");
// Old seed-only links and saves are always river games.
export const mapKind = isMapKind(requestedMap)
  ? requestedMap
  : requestedMap === "lake"
    ? "coast"
    : "river";
export const field = battlefield(mapKind, mapSeed);
export const {
  fordRows,
  fordDistance,
  center: riverX,
  width: riverHalfWidth,
} = field;
export const homeShift = field.homeX + 10;

export const MAX_SPAN = 44;
export const MIN_SPAN = 12;
// Fit the deck to the outermost wet edge on both sides, including the
// corners of the abutments on bends. Leave room for the bank ramps.
export function crossing(
  z: number,
  angle: number,
  manual = 0,
  terrain = field,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    mid = terrain.center(z);
  let lo = 0,
    hi = 0;
  for (const lateral of [-2.5, 0, 2.5]) {
    for (let d = -MAX_SPAN / 2; d <= MAX_SPAN / 2; d += 0.5) {
      const row = z - d * s + lateral * c;
      if (
        Math.abs(mid + d * c + lateral * s - terrain.center(row)) <=
        terrain.width(row)
      ) {
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
    }
  }
  const offset = (hi + lo) / 2;
  const span = manual || Math.min(MAX_SPAN, 2 * Math.ceil((hi - lo) / 2 + 3));
  return { x: mid + offset * c, z: z - offset * s, span };
}
