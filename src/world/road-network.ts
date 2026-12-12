import { GRID_SIZE, EDGE } from "./map-size";
// The navigation grid uses two world units per cell. Keep explicit edges:
// adjacent streets don't necessarily have a junction between them.
export const SIZE = GRID_SIZE,
  COUNT = SIZE * SIZE;
export const point = (id: number) => ({
  x: (id % SIZE) * 2 - EDGE,
  z: Math.floor(id / SIZE) * 2 - EDGE,
});
export type RoadGraph = Map<number, number[]>;
export type Entrance = { id: number; x: number; z: number };
const steps = [1, -1, SIZE, -SIZE, SIZE + 1, SIZE - 1, -SIZE + 1, -SIZE - 1];

export function roadNeighbors(blocked: Uint8Array) {
  return Array.from({ length: COUNT }, (_, i) => {
    if (blocked[i]) return [];
    const neighbors: number[] = [];
    for (const d of steps) {
      const j = i + d;
      if (j < 0 || j >= COUNT || blocked[j]) continue;
      const dx = (j % SIZE) - (i % SIZE);
      if (Math.abs(dx) > 1) continue;
      if (dx && d !== dx && (blocked[i + dx] || blocked[j - dx])) continue;
      neighbors.push(j);
    }
    return neighbors;
  });
}

function connect(graph: RoadGraph, a: number, b: number) {
  if (!graph.has(a)) graph.set(a, []);
  if (!graph.has(b)) graph.set(b, []);
  graph.get(a)!.push(b);
  graph.get(b)!.push(a);
}

// Two halves of a well-traveled detour can meet inside the band we suppress
// around an existing road. Close only short, forward gaps on worn ground.
function joinTrailEnds(
  grid: number[][],
  streets: RoadGraph,
  trails: RoadGraph,
  cost: Int8Array,
) {
  for (const [tip, neighbors] of trails) {
    if (neighbors.length !== 1 || streets.has(tip)) continue;
    const a = point(neighbors[0]),
      b = point(tip);
    const queue = [[tip]],
      seen = new Set([tip]);
    for (const path of queue) {
      const i = path.at(-1)!;
      if (i !== tip && (streets.has(i) || trails.has(i))) {
        for (let k = 1; k < path.length; k++)
          connect(trails, path[k - 1], path[k]);
        break;
      }
      if (path.length > 3) continue;
      for (const j of grid[i]) {
        if (seen.has(j) || (cost[j] < 0 && !streets.has(j))) continue;
        const p = point(j);
        if ((p.x - b.x) * (b.x - a.x) + (p.z - b.z) * (b.z - a.z) <= 0)
          continue;
        seen.add(j);
        queue.push([...path, j]);
      }
    }
  }
}

// Integer-cost Dijkstra from the entire existing street network. Small buckets
// keep the search deterministic and prefer straight runs to equally short zigzags.
function search(
  grid: number[][],
  seeds: Iterable<number>,
  targets?: Set<number>,
  cost?: Int8Array,
) {
  const buckets: number[][] = [[...seeds]],
    parent = new Int32Array(COUNT).fill(-1),
    distance = new Int32Array(COUNT).fill(0x7fffffff),
    visited: number[] = [];
  for (const i of buckets[0]) {
    parent[i] = i;
    distance[i] = 0;
  }
  for (let d = 0; d < buckets.length; d++) {
    if (!buckets[d]) continue;
    for (const i of buckets[d]) {
      if (distance[i] !== d) continue;
      visited.push(i);
      if (targets?.has(i)) return { parent, visited, end: i };
      for (const j of grid[i]) {
        if (cost && cost[j] < 0) continue;
        const delta = Math.abs(i - j),
          turn = parent[i] !== i && i - parent[i] !== j - i;
        const next =
          d +
          (delta === 1 || delta === SIZE ? 10 : 17) +
          (turn ? 3 : 0) +
          (cost?.[j] ?? 0);
        if (next >= distance[j]) continue;
        distance[j] = next;
        parent[j] = i;
        (buckets[next] ??= []).push(j);
      }
    }
  }
  return { parent, visited, end: -1 };
}

export function planStreets(grid: number[][], entrances: Entrance[]) {
  const graph: RoadGraph = new Map(),
    remaining = new Set(entrances.map((e) => e.id));
  // Start a separate network for each reachable region, including across a
  // river before a bridge is built. Duplicate entrances share their street.
  while (remaining.size) {
    const root = remaining.values().next().value!;
    remaining.delete(root);
    const connected = new Set([root]);
    while (remaining.size) {
      const { parent, end } = search(grid, connected, remaining);
      if (end < 0) break;
      remaining.delete(end);
      for (let i = end; parent[i] !== i; i = parent[i]) {
        connect(graph, i, parent[i]);
        connected.add(i);
      }
    }
  }
  return graph;
}

// Reconstruct the center of each busy corridor. A crowd covering several
// neighboring tiles should leave one trail, not a paved rectangle.
export function planTrails(
  grid: number[][],
  streets: RoadGraph,
  wear: Float32Array,
) {
  const graph: RoadGraph = new Map(),
    cost = new Int8Array(COUNT).fill(-1),
    covered = new Uint8Array(COUNT),
    pending = new Set<number>();
  for (let i = 0; i < COUNT; i++) {
    if (!grid[i].length || wear[i] < 0.14 || streets.has(i)) continue;
    pending.add(i);
    // Prefer established tracks through the middle of a group of workers.
    let support = 0;
    for (const j of grid[i]) support += wear[j];
    cost[i] = Math.round(9 - 6 * wear[i] - (3 * support) / 8);
  }
  function cover(i: number) {
    covered[i] = 1;
    for (const j of grid[i]) {
      covered[j] = 1;
      for (const k of grid[j]) covered[k] = 1;
    }
  }
  for (const i of streets.keys()) cover(i);
  function grow(seeds: Iterable<number>) {
    const { visited, parent } = search(grid, seeds, undefined, cost);
    for (const i of visited) pending.delete(i);
    // Take long runs first, stopping new branches as soon as they meet one.
    for (let index = visited.length - 1; index >= 0; index--) {
      const tip = visited[index];
      if (covered[tip]) continue;
      const path = [tip];
      for (let i = tip; parent[i] !== i; i = parent[i]) {
        const join =
          graph.has(parent[i]) || streets.has(parent[i])
            ? parent[i]
            : grid[i].find((n) => graph.has(n) || streets.has(n));
        if (join !== undefined) {
          path.push(join);
          break;
        }
        path.push(parent[i]);
      }
      if (path.length < 4) continue;
      for (let i = 1; i < path.length; i++)
        connect(graph, path[i - 1], path[i]);
      for (const i of path) cover(i);
    }
  }
  if (pending.size && streets.size) grow(streets.keys());
  // A remote patrol can wear a path even when it never reaches a town.
  while (pending.size) {
    const first = pending.values().next().value!;
    if (!grid[first].some((n) => pending.has(n))) {
      pending.delete(first);
      continue;
    }
    const component = search(grid, [first], undefined, cost).visited;
    if (component.length < 4 || component.every((i) => covered[i])) {
      for (const i of component) pending.delete(i);
      continue;
    }
    grow([component.at(-1)!]);
  }
  joinTrailEnds(grid, streets, graph, cost);
  return graph;
}
