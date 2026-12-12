import { freightSite } from "../game/roster";

// Same center-to-center test used by rail.rs. Show the closest completed
// site even when it misses the radius, so the player knows how far to move.
export function depotCoverage(buildings: Float32Array, x: number, z: number) {
  let track = Infinity,
    yard = Infinity,
    storage = Infinity;
  for (let i = 0; i < buildings.length; i += 4) {
    if (buildings[i + 3] < 1) continue;
    const kind = buildings[i],
      d = Math.hypot(x - buildings[i + 1], z - buildings[i + 2]);
    if (kind === 29) track = Math.min(track, d);
    if (freightSite(kind)) yard = Math.min(yard, d);
    if (kind === 1 || kind === 27) storage = Math.min(storage, d);
  }
  const row = (name: string, d: number, limit: number) =>
    name +
    " · " +
    (isFinite(d)
      ? Math.ceil(d * 10) / 10 +
        " / " +
        limit +
        (d <= limit ? " ✓" : " · Out of range")
      : "None within " + limit);
  return [
    row("Track", track, 10),
    row("Pickup", yard, 16),
    row("Storage", storage, 18),
  ].join("\n");
}
