// The western shoreline is fixed so existing western towns stay on dry land.
// The old eastern plain moves as one piece with its resources and rally points.
export const EAST_SHIFT = 26;
export function oldRiverX(z: number) {
  return 27 + Math.sin(z * 0.065) * 5;
}
export function riverHalfWidth(z: number) {
  return 12.4 + 1.6 * Math.sin(z * 0.05);
}
export function riverX(z: number) {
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
