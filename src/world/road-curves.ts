import { HALF_MAP, EDGE } from "./map-size";
import { SIZE, point, type RoadGraph } from "./road-network";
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
  return nodes;
}
