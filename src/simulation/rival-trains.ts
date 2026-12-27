import type { API } from "./api";
import { cellIndex } from "../world/map-size";

// Views borrow the current WASM heap. Pack only whole, visible trains for the
// renderer. The player can see a loaded car but never its manifest or source.
export function rivalTrains(
  api: API,
  team: number,
  fog: boolean,
  sight: Uint8Array,
) {
  const n = api.rival_rail_len(team);
  if (!n) return null;
  const rows = new Float32Array(
    api.memory.buffer,
    api.rival_rail_ptr(team, 0),
    n,
  );
  const tank = new Float32Array(
    api.memory.buffer,
    api.rival_rail_ptr(team, 1),
    n,
  );
  const show = (a: Float32Array, i: number) =>
    !fog || sight[cellIndex(a[i], a[i + 1])] === 2;
  const poses: number[] = [],
    cars: number[] = [];
  for (let i = 0; i < n; i += 7) {
    const tanker = tank[i + 3];
    if (!show(rows, i) || !show(rows, i + 4) || (tanker && !show(tank, i + 4)))
      continue;
    poses.push(
      rows[i],
      rows[i + 1],
      rows[i + 2],
      Number(rows[i + 3] > 0),
      rows[i + 4],
      rows[i + 5],
      rows[i + 6],
    );
    cars.push(
      0,
      0,
      0,
      tanker,
      tanker ? tank[i + 4] : 0,
      tanker ? tank[i + 5] : 0,
      tanker ? tank[i + 6] : 0,
    );
  }
  return poses.length
    ? { rows: Float32Array.from(poses), tankers: Float32Array.from(cars) }
    : null;
}
