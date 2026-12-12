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
  // Assign nearby warriors to nearby slots to reduce crossing within a formation.
  const reserved: { x: number; z: number }[] = [];
  for (const p of slots) {
    const available = (x: number, z: number) =>
      !isBlocked(x, z) &&
      reserved.every((q) => Math.hypot(q.x - x, q.z - z) > 1.05);
    if (!available(p.x, p.z)) {
      let best: { x: number; z: number } | null = null,
        dist = Infinity;
      for (let gz = 0; gz < GRID_SIZE; gz++)
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const x = gx * 2 - EDGE,
            z = gz * 2 - EDGE;
          const d = (x - p.x) ** 2 + (z - p.z) ** 2;
          if (d < dist && available(x, z)) {
            dist = d;
            best = { x, z };
          }
        }
      if (best) {
        p.x = best.x;
        p.z = best.z;
      }
    }
    reserved.push({ ...p });
  }
  return slots;
}
