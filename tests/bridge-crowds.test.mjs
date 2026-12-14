import { GRID_SIZE, EDGE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
const bundle = await build({
  entryPoints: ["src/world/world.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const world = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
async function simulation(realWorld = false, angle = 0) {
  const { instance } = await WebAssembly.instantiate(
    await readFile(process.env.SIMULATION_WASM || "public/simulation.wasm"),
  );
  const s = instance.exports;
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++) {
      const lx =
        (x * 2 - EDGE) * Math.cos(angle) - (z * 2 - EDGE) * Math.sin(angle);
      if (
        realWorld ? world.terrainBlocked[z * GRID_SIZE + x] : Math.abs(lx) < 3.6
      )
        s.set_blocked(x, z, 1);
    }
  if (realWorld) {
    for (const r of world.resources)
      s.add_resource(
        world.resourceKind(r.kind),
        r.x,
        r.z,
        r.radius,
        world.RESOURCE_CAPACITY[r.kind],
      );
    for (const b of world.startingBuildings)
      s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
  } else s.add_starting_building(3, 0, 0, angle);
  return s;
}
const state = (s) =>
  new Float32Array(s.memory.buffer, s.state_ptr(), s.unit_count() * 4).slice();
function run(s, seconds, check = () => {}) {
  for (let tick = 0; tick < seconds * 30; tick++) {
    s.step(1 / 30);
    if (tick % 3 === 0) check(state(s));
  }
}
for (const opposing of [false, true])
  test(`200 mixed units cross the actual river ${opposing ? "in opposing flows" : "together"} without stranded bank units`, async () => {
    const s = await simulation(true),
      sides = [];
    for (let i = 0; i < 200; i++) {
      const side = opposing && i >= 100 ? 1 : -1,
        k = opposing ? i % 100 : i;
      const bank = world.startingBuildings[2].span / 2 + 5;
      const west = [-bank - (k % 10) * 1.7, -18 + Math.floor(k / 10) * 1.7],
        east = [bank + (k % 7) * 1.7, -13 + Math.floor(k / 7) * 1.7];
      const start = side < 0 ? west : east,
        goal = side < 0 ? east : west;
      const id = s.spawn_kind(i % 10 === 0 ? 2 : i % 3 === 0 ? 3 : 0, ...start);
      sides.push(side);
      assert.equal(s.move_unit(id, ...goal, 0), 1);
    }
    const crossed = new Set(),
      bridge = world.riverX(13);
    run(s, 70, (p) => {
      for (let i = 0; i < 200; i++) {
        if (
          (p[i * 4] - bridge) * sides[i] <
          -world.startingBuildings[2].span / 2 - 0.5
        )
          crossed.add(i);
        // The opened bridge cells must never make water outside its rails walkable.
        const x = p[i * 4],
          z = p[i * 4 + 1],
          cell =
            Math.floor(Math.fround(Math.fround(z + GRID_SIZE) / 2)) *
              GRID_SIZE +
            Math.floor(Math.fround(Math.fround(x + GRID_SIZE) / 2));
        if (world.terrainBlocked[cell])
          assert.ok(
            Math.abs(x - bridge) < world.startingBuildings[2].span / 2 + 0.21 &&
              Math.abs(z - 13) < 2.2,
            `unit ${i} left bridge into water: ${x},${z}`,
          );
      }
    });
    assert.equal(
      crossed.size,
      200,
      `stranded IDs: ${sides.map((_, i) => i).filter((i) => !crossed.has(i))}`,
    );
    const p = state(s);
    for (let i = 0; i < 200; i++)
      assert.ok(
        (p[i * 4] - world.riverX(p[i * 4 + 1])) * sides[i] < 0,
        `unit ${i} returned to the wrong bank`,
      );
  });
test("crowds finish crossing rotated bridges and retain queued destinations and facing", async () => {
  for (const angle of [0, 0.37, Math.PI / 2]) {
    const s = await simulation(false, angle),
      goals = [],
      finished = new Set();
    const point = (x, z) => [
      x * Math.cos(angle) + z * Math.sin(angle),
      -x * Math.sin(angle) + z * Math.cos(angle),
    ];
    for (let i = 0; i < 80; i++) {
      const sign = i < 40 ? 1 : -1,
        k = i % 40,
        z = -7 + (k % 8) * 2,
        x = 12 + Math.floor(k / 8) * 2;
      const start = point(-sign * x, z),
        goal = point(sign * x, z),
        next = point(sign * (x + 3), z + 14);
      goals.push(next);
      s.spawn_kind(k % 7 === 0 ? 2 : k % 4 === 0 ? 1 : 0, ...start);
      assert.equal(s.move_unit(i, ...goal, 0), 1);
      assert.equal(s.move_unit_facing(i, ...next, 1, 1.2), 1);
    }
    run(s, 90, (p) => {
      for (let i = 0; i < 80; i++) {
        const x = p[i * 4] * Math.cos(angle) - p[i * 4 + 1] * Math.sin(angle),
          z = p[i * 4] * Math.sin(angle) + p[i * 4 + 1] * Math.cos(angle);
        const cx =
            Math.floor(Math.fround(Math.fround(p[i * 4] + GRID_SIZE) / 2)) * 2 -
            EDGE,
          cz =
            Math.floor(Math.fround(Math.fround(p[i * 4 + 1] + GRID_SIZE) / 2)) *
              2 -
            EDGE;
        if (Math.abs(cx * Math.cos(angle) - cz * Math.sin(angle)) < 3.6)
          assert.ok(
            Math.abs(x) < 6.21 && Math.abs(z) < 2.2,
            `crossed into water at rotation ${angle}: ${x},${z}`,
          );
        if (
          !p[i * 4 + 3] &&
          Math.hypot(p[i * 4] - goals[i][0], p[i * 4 + 1] - goals[i][1]) <
            1.2 &&
          Math.abs(p[i * 4 + 2] - 1.2) < 0.01
        )
          finished.add(i);
      }
    });
    assert.equal(
      finished.size,
      80,
      `rotation ${angle} unfinished: ${goals.map((_, i) => i).filter((i) => !finished.has(i))}`,
    );
  }
});
test("units beside rail corners can walk out and resume their route", async () => {
  for (const start of [
    [55.19, 15.98],
    [25.97, 9.47],
    [56.1, 16.09],
  ]) {
    const s = await simulation(true);
    s.spawn(...start);
    assert.equal(s.move_unit(0, 65, 13, 0), 1);
    run(s, 12);
    const p = state(s);
    assert.ok(
      Math.hypot(p[0] - 65, p[1] - 13) < 0.1,
      `corner ${start} remained trapped: ${p}`,
    );
  }
});
test("worker deliveries continue across a crowded bridge without losing jobs or cargo", async () => {
  const s = await simulation();
  s.add_starting_building(1, -19, 0, 0);
  const nodes = [
    s.add_resource(1, 18, -6, 1.8, 5000),
    s.add_resource(1, 18, 6, 1.8, 5000),
  ];
  for (let i = 0; i < 24; i++) {
    s.spawn_worker(-13 - (i % 4) * 2, -7 + Math.floor(i / 4) * 2);
    assert.equal(s.gather(i, nodes[i % 2]), 1, `worker ${i}`);
  }
  run(s, 100);
  const first = s.stock(1);
  assert.ok(first > 80, "workers deliver through the crossing");
  run(s, 60);
  assert.ok(s.stock(1) > first + 80, "deliveries keep flowing");
  const details = new Float32Array(
    s.memory.buffer,
    s.details_ptr(),
    s.unit_count() * 5,
  );
  for (let i = 0; i < 24; i++)
    assert.notEqual(details[i * 5 + 1], 0, `worker ${i} lost its task`);
});
