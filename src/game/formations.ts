import { HALF_MAP, GRID_SIZE, EDGE } from "../world/map-size";
import { isBlocked } from "../world/world";
export function formationSlots(
  n: number,
  x: number,
  z: number,
  angle: number,
  formation: string,
) {
  const cols = Math.ceil(Math.sqrt(n));
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const slots = Array.from({ length: n }, (_, i) => {
    let sx: number, sz: number;
    if (formation === "line") {
      sx = (i - (n - 1) / 2) * 1.65;
      sz = 0;
    } else if (formation === "wedge") {
      const row = Math.ceil((Math.sqrt(8 * (i + 1) + 1) - 1) / 2) - 1;
      const col = i - (row * (row + 1)) / 2;
      sx = (col - row / 2) * 2.1;
      sz = -row * 1.9;
    } else {
      const rows = Math.ceil(n / cols);
      sx = ((i % cols) - (cols - 1) / 2) * 1.85;
      sz = (Math.floor(i / cols) - (rows - 1) / 2) * 1.85;
    }
    return {
      x: Math.max(
        -(HALF_MAP - 4),
        Math.min(HALF_MAP - 4, x + sx * cos + sz * sin),
      ),
      z: Math.max(
        -(HALF_MAP - 4),
        Math.min(HALF_MAP - 4, z - sx * sin + sz * cos),
      ),
    };
  });
  // A blocked slot falls back to the nearest free navigation cell. Search
  // increasing squares and stop once no point outside can beat the best
  // distance. Row-major order breaks ties just like the full grid scan.
  const taken = new Set<number>();
  const separation = 1.05;
  for (let i = 0; i < slots.length; i++) {
    const p = slots[i];
    let blocked = isBlocked(p.x, p.z);
    for (let j = 0; j < i && !blocked; j++) {
      const q = slots[j];
      blocked = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 <= separation ** 2;
    }
    if (blocked) {
      for (let radius = 2; radius <= 4 * HALF_MAP; radius *= 2) {
        const left = Math.max(0, Math.ceil((p.x - radius + EDGE) / 2));
        const right = Math.min(
          GRID_SIZE - 1,
          Math.floor((p.x + radius + EDGE) / 2),
        );
        const top = Math.max(0, Math.ceil((p.z - radius + EDGE) / 2));
        const bottom = Math.min(
          GRID_SIZE - 1,
          Math.floor((p.z + radius + EDGE) / 2),
        );
        let bestX = 0,
          bestZ = 0,
          dist = Infinity;
        for (let gz = top; gz <= bottom; gz++)
          for (let gx = left; gx <= right; gx++) {
            const x = gx * 2 - EDGE,
              z = gz * 2 - EDGE;
            const d = (x - p.x) ** 2 + (z - p.z) ** 2;
            if (d >= dist || taken.has(gz * GRID_SIZE + gx) || isBlocked(x, z))
              continue;
            dist = d;
            bestX = x;
            bestZ = z;
          }
        if (dist <= radius ** 2) {
          p.x = bestX;
          p.z = bestZ;
          break;
        }
      }
    }
    // A precise formation point can exclude up to four cell centers.
    const left = Math.floor((p.x + EDGE) / 2),
      top = Math.floor((p.z + EDGE) / 2);
    for (let gz = top; gz <= top + 1; gz++)
      for (let gx = left; gx <= left + 1; gx++) {
        if (
          (gx * 2 - EDGE - p.x) ** 2 + (gz * 2 - EDGE - p.z) ** 2 <=
          separation ** 2
        )
          taken.add(gz * GRID_SIZE + gx);
      }
  }
  return slots;
}
