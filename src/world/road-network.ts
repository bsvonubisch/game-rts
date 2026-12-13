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
export type Entrance = {
  id: number;
  x: number;
  z: number;
  frontage?: number;
  bridge?: { dx: number; dz: number };
  gate?: { dx: number; dz: number };
  landing?: boolean;
};
export type StreetPlan = "compact" | "frontage" | "blocks";
export function streetPreview(value: string | null): StreetPlan | undefined {
  return value === "compact" || value === "frontage" || value === "blocks"
    ? value
    : undefined;
}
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
  if (graph.get(a)!.includes(b)) return;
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
  orthogonal = false,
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
        if (orthogonal && delta !== 1 && delta !== SIZE) continue;
        const next =
          d +
          (delta === 1 || delta === SIZE ? 10 : 17) +
          (turn ? (orthogonal ? 24 : 3) : 0) +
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

// Optional previews use the same collision grid and road preferences as the
// live planner. A frontage is a continuous strip parallel to a row of doors.
function frontageRuns(
  grid: number[][],
  entrances: Entrance[],
  blocks: boolean,
) {
  const graph: RoadGraph = new Map();
  for (const delta of [1, SIZE]) {
    const doors = new Set(
      entrances.filter((e) => blocks || e.frontage === delta).map((e) => e.id),
    );
    for (const start of doors) {
      let end = start;
      for (let n = 0; n < 18 && grid[end].includes(end + delta); n++) {
        end += delta;
        if (!doors.has(end)) continue;
        for (let i = start; i < end; i += delta) connect(graph, i, i + delta);
        break;
      }
    }
  }
  return graph;
}
// Continue a straight street to a nearby cross street on clear ground.
// Leave space for a block between parallel streets and stop at obstacles.
function closeBlocks(
  grid: number[][],
  graph: RoadGraph,
  frontagesOnly: boolean,
) {
  for (const [a, neighbors] of [...graph]) {
    for (const n of [...neighbors]) {
      const delta = a - n;
      if (
        neighbors.includes(a + delta) ||
        (frontagesOnly && Math.abs(delta) !== 1)
      )
        continue;
      const side = Math.abs(delta) === 1 ? SIZE : 1;
      let end = a;
      for (let length = 1; length <= 22; length++) {
        if (!grid[end].includes(end + delta)) break;
        end += delta;
        if (graph.has(end)) {
          if (
            length >= 3 &&
            (!frontagesOnly || graph.get(end)!.includes(end + delta))
          )
            for (let i = a; i !== end; i += delta) connect(graph, i, i + delta);
          break;
        }
        let parallel = false;
        for (const offset of [-3, -2, -1, 1, 2, 3]) {
          const j = end + offset * side;
          if (graph.get(j)?.some((k) => Math.abs(k - j) === Math.abs(delta)))
            parallel = true;
        }
        if (parallel) break;
      }
    }
  }
}
// The cheapest tree connects a gate on only one side. Build a second tree
// from the bridge road with the gates closed, so a side entrance can also
// be reached from outside the walls. Interior district gates stay interior.
function connectOuterGates(
  grid: number[][],
  graph: RoadGraph,
  entrances: Entrance[],
) {
  const ramps = entrances.filter((e) => e.bridge);
  const gates = entrances.filter((e) => e.gate);
  if (!ramps.length || gates.length < 2) return;
  const cost = new Int8Array(COUNT);
  const exits = new Map<number, { gate: number; step: number }>();
  for (const { id, gate, x, z } of gates) {
    const step = Math.abs(gate!.dx) > Math.abs(gate!.dz) ? 1 : SIZE;
    const side = step === 1 ? SIZE : 1;
    for (const d of [-1, 0, 1])
      for (const w of [-1, 0, 1]) {
        const at = id + d * step + w * side,
          p = point(at);
        if (Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 2) cost[at] = -1;
      }
    // Leave room to straighten before entering the arch.
    for (const delta of [step, -step]) {
      let tip = id;
      for (let j = 0; j < 3 && grid[tip].includes(tip + delta); j++)
        tip += delta;
      if (tip !== id && cost[tip] === 0)
        exits.set(tip, { gate: id, step: delta });
    }
  }
  const outside = new Set(ramps.map((d) => d.id));
  for (const id of outside)
    for (const next of graph.get(id) ?? [])
      if (cost[next] === 0) outside.add(next);
  // A small verge keeps long runs clear of the wall and its corners.
  for (let i = 0; i < COUNT; i++)
    if (cost[i] === 0 && grid[i].length < 8) cost[i] = 14;
  const { visited, parent } = search(grid, outside, undefined, cost, true);
  const joined = new Set<number>();
  for (const tip of visited) {
    const exit = exits.get(tip);
    if (!exit || joined.has(exit.gate)) continue;
    const path = [];
    let root = tip;
    while (parent[root] !== root) {
      path.push(root);
      root = parent[root];
    }
    const a = point(tip),
      b = point(root);
    if (path.length * 2 > 1.6 * (Math.abs(a.x - b.x) + Math.abs(a.z - b.z)) + 8)
      continue;
    joined.add(exit.gate);
    for (let i = exit.gate; i !== tip; i += exit.step)
      connect(graph, i, i + exit.step);
    for (const i of path) connect(graph, i, parent[i]);
  }
}

export function planStreets(
  grid: number[][],
  entrances: Entrance[],
  plan?: StreetPlan,
) {
  const graph: RoadGraph =
      plan && plan !== "compact"
        ? frontageRuns(grid, entrances, plan === "blocks")
        : new Map(),
    remaining = new Set(entrances.map((e) => e.id));
  // Lay the approach through a facing gate first. Otherwise a closer
  // side street can turn the bridge traffic away along the riverbank.
  for (const entry of entrances) {
    if (!entry.bridge) continue;
    let closest = Infinity,
      gate = -1;
    for (const door of entrances) {
      if (!door.gate) continue;
      const x = door.x - entry.x,
        z = door.z - entry.z,
        d = Math.hypot(x, z);
      if (
        d >= closest ||
        d > 64 ||
        x * entry.bridge.dx + z * entry.bridge.dz < 0.7 * d ||
        Math.abs(x * door.gate.dx + z * door.gate.dz) < 0.7 * d
      )
        continue;
      closest = d;
      gate = door.id;
    }
    if (gate < 0) continue;
    const { parent, end } = search(
      grid,
      [gate],
      new Set([entry.id]),
      undefined,
      true,
    );
    if (end < 0) continue;
    const run = [];
    for (let i = end; parent[i] !== i; i = parent[i]) run.push(i);
    if (run.length * 2 <= closest * 1.6 + 4)
      for (const id of run) connect(graph, id, parent[id]);
  }
  // Start a separate network for each reachable region, including across a
  // river before a bridge is built. Duplicate entrances share their street.
  while (remaining.size) {
    const root = remaining.values().next().value!;
    const connected = new Set([root]);
    function includeRun(id: number) {
      const pending = [id];
      for (const v of pending) {
        remaining.delete(v);
        connected.add(v);
        for (const n of graph.get(v) ?? [])
          if (!connected.has(n)) {
            connected.add(n);
            pending.push(n);
          }
      }
    }
    includeRun(root);
    while (remaining.size) {
      const { parent, end } = search(
        grid,
        connected,
        remaining,
        undefined,
        !!plan,
      );
      if (end < 0) break;
      // Stop at the first connected frontage. A shared section is painted once.
      let join = end;
      for (let i = end; parent[i] !== i; i = parent[i])
        if (graph.has(i)) join = i;
      for (let i = join; parent[i] !== i; i = parent[i])
        connect(graph, i, parent[i]);
      includeRun(join);
    }
  }
  if (plan === "blocks" || plan === "frontage")
    closeBlocks(grid, graph, plan === "frontage");
  connectOuterGates(grid, graph, entrances);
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
