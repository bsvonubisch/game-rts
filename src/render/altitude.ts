import { elevation, type Range } from "../world/mountains";
import { field } from "../world/river";

// Build broad, level flight corridors once for this island. Cruising height
// follows no individual terrain samples. Blend into a corridor well before
// reaching a peak, with a maximum climb of 0.3 per unit of forward travel.
export function flightCorridor(ridges: Range[]) {
  const ranges = ridges.map((ridge) => {
    const w = Math.ceil(1.17 * ridge.w),
      h = Math.ceil(1.17 * ridge.h);
    let peak = 0;
    for (let x = -w; x <= w; x++)
      for (let z = -h; z <= h; z++)
        peak = Math.max(peak, elevation(ridge, ridge.x + x, ridge.z + z));
    return { x: ridge.x, z: ridge.z, w, h, top: peak + 2.5 };
  });
  return (x: number, z: number, base: number) => {
    let y = base;
    for (const ridge of ranges) {
      if (ridge.top <= y) continue;
      const gap = Math.hypot(
        Math.max(0, Math.abs(x - ridge.x) - ridge.w),
        Math.max(0, Math.abs(z - ridge.z) - ridge.h),
      );
      const rise = ridge.top - base;
      const p = Math.max(0, 1 - gap / Math.max(20, 5 * rise));
      y = Math.max(y, base + rise * p * p * (3 - 2 * p));
    }
    return y;
  };
}

export const cruiseHeight = flightCorridor(field.ridges);

export function aircraftHeight(
  x: number,
  z: number,
  plane: boolean,
  lift: number,
  ground: (x: number, z: number) => number,
) {
  const cruise = cruiseHeight(x, z, plane ? 12.78 : 9.55);
  if (lift >= 1) return cruise;
  const parked = ground(x, z) + (plane ? 0.78 : 1.55);
  // Runway motion already eases the plane's lift. Helicopters rise vertically.
  const blend = plane ? lift : lift * lift * (3 - 2 * lift);
  return parked + (cruise - parked) * blend;
}
