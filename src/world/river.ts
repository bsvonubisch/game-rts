// The page passes this seed to its worker. Seed zero preserves the old
// shoreline for layouts saved before procedural rivers.
const requested =
  typeof location !== "undefined"
    ? new URLSearchParams(location.search).get("seed")
    : null;
export const mapSeed =
  requested !== null
    ? Number(requested) >>> 0
    : typeof window === "undefined"
      ? 0
      : crypto.getRandomValues(new Uint32Array(1))[0] || 1;
export const FRONTIER_SHIFT = 28;
export const EAST_SHIFT = 26 + FRONTIER_SHIFT;

function sample(index: number) {
  let n = (mapSeed + Math.imul(index, 0x9e3779b9)) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
  n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

const bend = 0.033 + sample(1) * 0.016,
  phase = sample(2) * Math.PI * 2,
  widthPhase = sample(3) * Math.PI * 2,
  meander = sample(4) * Math.PI * 2;
export const fordRows = [
  -48 - 2 * Math.floor(sample(5) * 14),
  66 + 2 * Math.floor(sample(6) * 14),
];
export const fordDistance = (z: number) =>
  Math.min(Math.abs(z - fordRows[0]), Math.abs(z - fordRows[1]));

export function oldRiverX(z: number) {
  return 27 + Math.sin(z * 0.065) * 5;
}
export function riverHalfWidth(z: number) {
  if (mapSeed)
    return (
      12 +
      1.8 * Math.sin(z * 0.061 + widthPhase) +
      0.65 * Math.cos(z * 0.1 + phase)
    );
  return 12.4 + 1.6 * Math.sin(z * 0.05);
}
export function riverX(z: number) {
  // Ease the bends near the starter town so the riverside preset stays dry.
  if (mapSeed) {
    const strength = Math.min(1, Math.max(0, (Math.abs(z - 13) - 10) / 45));
    return (
      45 +
      (3 + 9 * strength) * Math.sin(z * bend + phase) +
      (1.5 + 2 * strength) * Math.sin(z * 0.085 + meander)
    );
  }
  return oldRiverX(z) - 3.6 + riverHalfWidth(z);
}

export const MAX_SPAN = 44;
export const MIN_SPAN = 12;
// Fit the deck to the outermost wet edge on both sides, including the
// corners of the abutments on bends. Leave room for the bank ramps.
export function crossing(z: number, angle: number, manual = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    mid = riverX(z);
  let lo = 0,
    hi = 0;
  for (const lateral of [-2.5, 0, 2.5]) {
    for (let d = -MAX_SPAN / 2; d <= MAX_SPAN / 2; d += 0.5) {
      const row = z - d * s + lateral * c;
      if (
        Math.abs(mid + d * c + lateral * s - riverX(row)) <= riverHalfWidth(row)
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
