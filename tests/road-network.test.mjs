import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const js = await build({
  entryPoints: ["src/world/road-network.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const { COUNT, SIZE, planStreets, planTrails, roadNeighbors } = await import(
  "data:text/javascript;base64," +
    Buffer.from(js.outputFiles[0].text).toString("base64")
);
const cell = (x, z) => z * SIZE + x;
const entrance = (x, z) => ({ id: cell(x, z) });
const open = roadNeighbors(new Uint8Array(COUNT));
const edgeCount = (graph) =>
  [...graph.values()].reduce((s, n) => s + n.length, 0) / 2;

test("street previews align with the grid, honor obstacles and share connections", () => {
  const blocked = new Uint8Array(COUNT);
  blocked[cell(15, 10)] = 1;
  const grid = roadNeighbors(blocked);
  const doors = [
    [10, 10],
    [20, 10],
    [20, 20],
    [10, 20],
    [14, 20],
    [10, 20],
  ].map(([x, z]) => ({ ...entrance(x, z), frontage: 1 }));
  for (const plan of ["compact", "frontage", "blocks"]) {
    const graph = planStreets(grid, doors, plan);
    const visited = new Set([doors[0].id]);
    for (const a of visited) {
      const neighbors = graph.get(a);
      assert.equal(neighbors.length, new Set(neighbors).size);
      for (const b of neighbors) {
        assert.ok(grid[a].includes(b) && [1, SIZE].includes(Math.abs(a - b)));
        assert.ok(graph.get(b).includes(a));
        visited.add(b);
      }
    }
    for (const door of doors) assert.ok(visited.has(door.id));
    assert.equal(visited.size, graph.size);
  }
});
test("aligned and duplicate doors share one through street with a single side branch", () => {
  const streets = planStreets(open, [
    entrance(10, 10),
    entrance(5, 10),
    entrance(10, 10),
    entrance(15, 10),
    entrance(10, 16),
  ]);
  assert.equal(edgeCount(streets), 16);
  assert.equal(streets.size, 17);
  assert.equal(streets.get(cell(10, 10)).length, 3);
  for (let x = 5; x <= 15; x++) assert.ok(streets.has(cell(x, 10)));
});

test("roads follow open ground on each bank and reconnect only at a crossing", () => {
  const blocked = new Uint8Array(COUNT);
  for (let z = 0; z < SIZE; z++) blocked[cell(18, z)] = 1;
  const doors = [
    entrance(14, 12),
    entrance(22, 12),
    entrance(14, 18),
    entrance(22, 18),
  ];
  const separate = planStreets(roadNeighbors(blocked), doors);
  assert.equal(edgeCount(separate), separate.size - 2);
  blocked[cell(18, 19)] = 0;
  const grid = roadNeighbors(blocked);
  assert.ok(!grid[cell(17, 18)].includes(cell(18, 19)));
  assert.ok(!grid[cell(0, 5)].includes(cell(SIZE - 1, 4)));
  const joined = planStreets(grid, doors);
  assert.equal(edgeCount(joined), joined.size - 1);
  assert.ok(joined.has(cell(18, 19)));
  for (const id of joined.keys()) assert.equal(blocked[id], 0);
});

test("concentrated traffic leaves one narrow path without paving its shoulders", () => {
  const wear = new Float32Array(COUNT);
  wear[cell(8, 8)] = 1;
  for (let x = 10; x <= 26; x++)
    for (let z = 20; z <= 22; z++) wear[cell(x, z)] = 1;
  const trail = planTrails(open, new Map(), wear);
  assert.ok(!trail.has(cell(8, 8)));
  assert.ok(trail.size >= 17 && trail.size <= 19);
  assert.equal([...trail.values()].filter((n) => n.length === 1).length, 2);
  assert.ok([...trail.values()].every((n) => n.length <= 2));
  assert.equal(edgeCount(trail), trail.size - 1);
  assert.ok([...trail.keys()].every((i) => wear[i] > 0));
});

test("parallel wear beside a road stays clear while a long feeder meets the street", () => {
  const streets = planStreets(open, [entrance(10, 10), entrance(26, 10)]);
  const wear = new Float32Array(COUNT);
  for (let x = 10; x <= 26; x++) wear[cell(x, 11)] = 1;
  assert.equal(planTrails(open, streets, wear).size, 0);
  for (let z = 11; z <= 19; z++) wear[cell(18, z)] = 1;
  const trail = planTrails(open, streets, wear);
  assert.equal(trail.size, 10);
  for (let z = 10; z <= 19; z++) assert.ok(trail.has(cell(18, z)));
});

test("both ends of a busy detour join the street without cutting through buildings", () => {
  const blocked = new Uint8Array(COUNT),
    wear = new Float32Array(COUNT);
  for (let z = 11; z <= 16; z++) {
    for (let x = 11; x <= 19; x++) blocked[cell(x, z)] = 1;
    wear[cell(10, z)] = wear[cell(20, z)] = 1;
  }
  for (let x = 10; x <= 20; x++) wear[cell(x, 17)] = 1;
  const grid = roadNeighbors(blocked);
  const streets = planStreets(grid, [entrance(10, 10), entrance(20, 10)]);
  const trail = planTrails(grid, streets, wear);
  assert.equal(trail.size, 25);
  for (const [id, n] of trail) {
    assert.equal(blocked[id], 0);
    assert.equal(n.length, streets.has(id) ? 1 : 2);
  }
  wear[cell(15, 17)] = 0;
  assert.ok(!planTrails(grid, streets, wear).has(cell(15, 17)));
});
