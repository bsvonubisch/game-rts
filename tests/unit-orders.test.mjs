import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  instance.exports.init();
  return instance.exports;
}
const run = (s, t) => {
  for (let i = 0; i < Math.round(t * 30); i++) s.step(1 / 30);
};
const data = (s, ptr, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[ptr](), n));
const unit = (s, id) =>
  data(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 4);
function routes(s) {
  const n = s.refresh_routes(),
    raw = data(s, "routes_ptr", n),
    result = [];
  for (let i = 0; i < n;) {
    const id = raw[i++],
      count = raw[i++],
      points = [];
    for (let j = 0; j < count; j++) points.push([raw[i++], raw[i++]]);
    result.push({ id, points });
  }
  return result;
}
const angleNear = (a, b) =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.01;

test("directed movement follows a real detour and faces the chosen direction on arrival", async () => {
  const s = await setup();
  s.spawn(-10, 0);
  for (let z = 0; z < GRID_SIZE; z++)
    if (z !== centerCell + 6 && z !== centerCell + 7)
      s.set_blocked(centerCell, z, 1);
  assert.equal(s.move_unit_facing(0, 12, 0, 0, -Math.PI / 2), 1);
  s.step(0);
  let r = routes(s);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].points[0], [-10, 0]);
  assert.deepEqual(r[0].points.at(-1), [12, 0]);
  assert.ok(
    r[0].points.some(([x, z]) => x >= 0 && x < 2 && z >= 12),
    "route goes through the wall opening",
  );
  run(s, 1);
  assert.notDeepEqual(routes(s)[0].points[0], r[0].points[0]);
  run(s, 20);
  assert.equal(unit(s, 0)[3], 0);
  assert.ok(angleNear(unit(s, 0)[2], -Math.PI / 2));
  assert.equal(routes(s).length, 0);
});

test("queued destinations retain the final facing; rejected orders are atomic and stop clears routes", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.move_unit_facing(0, 10, 0, 0, 0);
  s.move_unit_facing(0, 10, 10, 1, Math.PI);
  s.step(0);
  const r = routes(s);
  assert.ok(r[0].points.some(([x, z]) => x === 10 && z === 0));
  assert.deepEqual(r[0].points.at(-1), [10, 10]);
  assert.equal(s.move_unit_facing(0, 30, 30, 0, NaN), 0);
  assert.deepEqual(routes(s), r);
  run(s, 8);
  assert.ok(angleNear(unit(s, 0)[2], Math.PI));
  s.move_unit_facing(0, 40, 40, 0, 0);
  s.stop_unit(0);
  s.step(0);
  assert.equal(routes(s).length, 0);
  const stopped = unit(s, 0);
  run(s, 1);
  assert.deepEqual(unit(s, 0), stopped);
  s.move_unit_facing(0, 40, 40, 0, Math.PI);
  s.move_unit(0, 20, 10, 0);
  run(s, 5);
  assert.ok(
    !angleNear(unit(s, 0)[2], Math.PI),
    "normal move replaces old arrival facing",
  );
});

test("gathering replaces a worker movement route and reset removes all order lines", async () => {
  const s = await setup();
  s.spawn_worker(-12, 0);
  s.add_starting_building(1, -30, 20, 0);
  s.add_resource(0, 0, 0, 1, 100);
  s.move_unit_facing(0, -5, 10, 0, 1);
  s.step(0);
  assert.equal(routes(s).length, 1);
  assert.equal(s.gather(0, 0), 1);
  s.step(0);
  assert.equal(routes(s).length, 1, "gathering has a visible route");
  const goal = routes(s)[0].points.at(-1);
  assert.ok(Math.hypot(goal[0], goal[1]) < 3);
  s.init();
  assert.equal(routes(s).length, 0);
});

test("nearby combat units assist a fight, distant troops and workers stay put, then defenders return home", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn(-15, 0);
  s.spawn_kind(3, -16, 3);
  s.spawn(-40, 0);
  s.spawn_worker(-13, -3);
  s.spawn_enemy(0, 1.4);
  run(s, 0.2);
  const phases = data(s, "details_ptr", 25);
  assert.equal(phases[6], 7);
  assert.equal(phases[11], 7);
  assert.notEqual(phases[16], 7);
  assert.notEqual(phases[21], 7);
  run(s, 24);
  assert.equal(data(s, "enemies_ptr", 8)[3], 0);
  for (const [id, x, z] of [
    [0, 0, 0],
    [1, -15, 0],
    [2, -16, 3],
    [3, -40, 0],
    [4, -13, -3],
  ]) {
    const p = unit(s, id);
    assert.ok(
      Math.hypot(p[0] - x, p[1] - z) < 1,
      `unit ${id} returns to its position`,
    );
    assert.equal(p[3], 0);
  }
});

test("a fresh move command overrides combat return and directed orders survive an interruption", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_enemy(0, 7);
  run(s, 1);
  assert.equal(s.move_unit_facing(0, -25, -20, 0, 1), 1);
  run(s, 30);
  let p = unit(s, 0);
  assert.ok(Math.hypot(p[0] + 25, p[1] + 20) < 0.2);
  assert.ok(angleNear(p[2], 1));
  const t = await setup();
  t.spawn_kind(3, 0, 0);
  t.move_unit_facing(0, 20, 12, 0, -1);
  run(t, 3.1);
  t.spawn_enemy(20, 5);
  run(t, 30);
  p = unit(t, 0);
  assert.ok(Math.hypot(p[0] - 20, p[1] - 12) < 0.2);
  assert.ok(angleNear(p[2], -1));
  assert.equal(routes(t).length, 0);
});

test("returning defenders use a nearby free position when their original spot is now blocked", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_enemy(0, 8);
  run(s, 1.5);
  s.add_starting_building(0, 0, 0, 0);
  run(s, 25);
  const p = unit(s, 0);
  assert.ok(p[0] !== 1000, "defender survives");
  assert.ok(Math.max(Math.abs(p[0]), Math.abs(p[1])) > 3.5);
  assert.ok(Math.hypot(p[0], p[1]) < 8);
  assert.equal(p[3], 0);
});
