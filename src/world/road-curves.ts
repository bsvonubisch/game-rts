import { HALF_MAP, EDGE } from "./map-size";
import { SIZE, point, type Entrance, type RoadGraph } from "./road-network";
export type RoadNode = { x: number; z: number; neighbors: number[] };
/** Relax road centerlines across several cells, preserving junctions and ends.
 * Candidates are checked against navigation so bends cannot cut through a site. */
export function smoothRoadNodes(
  values: Float32Array,
  blocked: Uint8Array,
  threshold: number,
  edges?: RoadGraph,
  anchors?: Map<number, RoadNode>,
  passes = 8,
  doors: Entrance[] = [],
) {
  let nodes = new Map<number, RoadNode>();
  if (edges) {
    for (const [id, neighbors] of edges) {
      const { x, z } = anchors?.get(id) ?? point(id);
      nodes.set(id, { x, z, neighbors });
    }
  } else
    for (let id = 0; id < values.length; id++) {
      if (values[id] < threshold) continue;
      const neighbors: number[] = [];
      for (const [dx, dz] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const x = (id % SIZE) + dx,
          z = Math.floor(id / SIZE) + dz,
          n = z * SIZE + x;
        if (x < 0 || x >= SIZE || z < 0 || z >= SIZE || values[n] < threshold)
          continue;
        if (
          dx &&
          dz &&
          (values[id + dx] >= threshold || values[id + dz * SIZE] >= threshold)
        )
          continue;
        neighbors.push(n);
      }
      nodes.set(id, {
        x: (id % SIZE) * 2 - EDGE,
        z: Math.floor(id / SIZE) * 2 - EDGE,
        neighbors,
      });
    }
  const free = (x: number, z: number) => {
    const gx = Math.floor((x + HALF_MAP) / 2),
      gz = Math.floor((z + HALF_MAP) / 2);
    return (
      gx >= 0 && gx < SIZE && gz >= 0 && gz < SIZE && !blocked[gz * SIZE + gx]
    );
  };
  const segment = (a: RoadNode, b: RoadNode) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3);
    for (let i = 0; i <= steps; i++) {
      const t = steps ? i / steps : 0,
        x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t;
      if (
        !free(x, z) ||
        !free(x - 0.25, z) ||
        !free(x + 0.25, z) ||
        !free(x, z - 0.25) ||
        !free(x, z + 0.25)
      )
        return false;
    }
    return true;
  };
  for (let pass = 0; pass < passes; pass++) {
    const next = new Map(nodes);
    for (const [id, p] of nodes) {
      if (p.neighbors.length !== 2 || anchors?.has(id)) continue;
      const a = nodes.get(p.neighbors[0])!,
        b = nodes.get(p.neighbors[1])!;
      const q = {
        ...p,
        x: (a.x + b.x + p.x * 2) / 4,
        z: (a.z + b.z + p.z * 2) / 4,
      };
      const ox = (id % SIZE) * 2 - EDGE,
        oz = Math.floor(id / SIZE) * 2 - EDGE,
        d = Math.hypot(q.x - ox, q.z - oz);
      if (d > 1.8) {
        q.x = ox + ((q.x - ox) * 1.8) / d;
        q.z = oz + ((q.z - oz) * 1.8) / d;
      }
      if (segment(a, q) && segment(q, b)) next.set(id, q);
    }
    nodes = next;
  }
  // A grid street can turn by one cell immediately at the end of the ramp.
  // Distribute that offset over the first few cells, leaving junctions intact.
  for (const entry of doors) {
    if (!entry.bridge) continue;
    const start = nodes.get(entry.id);
    if (start?.neighbors.length !== 1) continue;
    const run = [start];
    let last = entry.id;
    for (let id = start.neighbors[0]; run.length < 5;) {
      const n = nodes.get(id)!;
      run.push(n);
      const next = n.neighbors.find((i) => i !== last);
      if (n.neighbors.length !== 2 || next === undefined) break;
      last = id;
      id = next;
    }
    const { dx, dz } = entry.bridge,
      end = run[run.length - 1];
    const along = (end.x - entry.x) * dx + (end.z - entry.z) * dz;
    if (
      along < 4 ||
      Math.abs((end.z - entry.z) * dx - (end.x - entry.x) * dz) > 3.2
    )
      continue;
    const offset = (end.z - entry.z) * dx - (end.x - entry.x) * dz;
    const curve = run.map((v, i) => {
      const t = (i + 1) / run.length,
        side = offset * t * t * (3 - 2 * t);
      return {
        ...v,
        x: entry.x + dx * along * t - dz * side,
        z: entry.z + dz * along * t + dx * side,
      };
    });
    if (curve.every((v, i) => !i || segment(curve[i - 1], v)))
      run.forEach((v, i) => Object.assign(v, curve[i]));
  }
  // The navigation grid is coarser than the wall tool. Anchor the threshold
  // and both approaches to the arch before worn paths inherit the centerline.
  for (const { id, gate, x, z } of doors) {
    if (!gate) continue;
    const center = nodes.get(id);
    if (!center || Math.hypot(center.x - x, center.z - z) > 2.85) continue;
    center.x = x;
    center.z = z;
    const { dx, dz } = gate;
    for (const n of center.neighbors) {
      const q = nodes.get(n)!;
      const a = point(id),
        b = point(n);
      const dot = (b.x - a.x) * dx + (b.z - a.z) * dz;
      if (Math.abs(dot) < 1) continue;
      const d =
        Math.sign(dot) *
        Math.max(2.25, Math.abs((q.x - x) * dx + (q.z - z) * dz));
      const target = { ...q, x: x + dx * d, z: z + dz * d };
      if (free(target.x, target.z)) {
        q.x = target.x;
        q.z = target.z;
      }
    }
  }
  return nodes;
}
