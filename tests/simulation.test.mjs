import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function simulation() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  return s;
}
function state(s) {
  s.step(0);
  return new Float32Array(
    s.memory.buffer,
    s.state_ptr(),
    s.unit_count() * 4,
  ).slice();
}
function run(s, seconds, check = () => {}) {
  for (let i = 0; i < seconds * 30; i++) {
    s.step(1 / 30);
    check(new Float32Array(s.memory.buffer, s.state_ptr(), s.unit_count() * 4));
  }
}
test("a warrior reaches an exact destination", async () => {
  const s = await simulation();
  s.spawn(-8, 0);
  assert.equal(s.move_unit(0, 12, 8, 0), 1);
  run(s, 10);
  const p = state(s);
  assert.ok(Math.hypot(p[0] - 12, p[1] - 8) < 0.1);
  assert.equal(p[3], 0);
});

test("workers approaching head-on pass each other without a permanent traffic jam", async () => {
  const s = await simulation();
  s.spawn_worker(-12, 1);
  s.spawn_worker(12, 1);
  s.move_unit(0, 12, 1, 0);
  s.move_unit(1, -12, 1, 0);
  run(s, 12);
  const p = state(s);
  assert.ok(
    p[0] > 11.8 && p[4] < -11.8,
    "both workers pass and reach their destinations",
  );
  assert.equal(p[3], 0);
  assert.equal(p[7], 0);
});

test("opposing workers can pass in a narrow corridor without crossing walls", async () => {
  const s = await simulation();
  for (let x = 0; x < GRID_SIZE; x++)
    for (let z = 0; z < GRID_SIZE; z++) {
      if (z !== centerCell && z !== centerCell + 1) s.set_blocked(x, z, 1);
    }
  s.spawn_worker(-12, 1);
  s.spawn_worker(12, 1);
  s.move_unit(0, 12, 1, 0);
  s.move_unit(1, -12, 1, 0);
  run(s, 15, (p) => {
    assert.ok(p[1] >= 0 && p[1] < 4);
    assert.ok(p[5] >= 0 && p[5] < 4);
  });
  const p = state(s);
  assert.ok(p[0] > 11.8 && p[4] < -11.8, "both workers leave the passage");
});
test("pathfinding takes a gap instead of crossing a blocked wall", async () => {
  const s = await simulation();
  for (let z = 0; z < GRID_SIZE; z++)
    if (z !== centerCell + 6 && z !== centerCell + 7)
      s.set_blocked(centerCell, z, 1);
  s.spawn(-10, 0);
  s.move_unit(0, 10, 0, 0);
  let usedGap = false;
  run(s, 20, (p) => {
    const gx = Math.floor((p[0] + GRID_SIZE) / 2),
      gz = Math.floor((p[1] + GRID_SIZE) / 2);
    if (gx === centerCell) {
      assert.ok(gz === centerCell + 6 || gz === centerCell + 7);
      usedGap = true;
    }
  });
  assert.ok(usedGap);
  const p = state(s);
  assert.ok(Math.hypot(p[0] - 10, p[1]) < 0.1);
});
test("unreachable destinations are rejected", async () => {
  const s = await simulation();
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell, z, 1);
  s.spawn(-10, 0);
  assert.equal(s.move_unit(0, 10, 0, 0), 0);
  run(s, 3);
  assert.equal(state(s)[0], -10);
});
test("queued orders visit the first destination before the second", async () => {
  const s = await simulation();
  s.spawn(0, 0);
  s.move_unit(0, 10, 0, 0);
  s.move_unit(0, 10, 10, 1);
  let first = false;
  run(s, 10, (p) => {
    if (Math.hypot(p[0] - 10, p[1]) < 0.2) first = true;
  });
  assert.ok(first);
  const p = state(s);
  assert.ok(Math.hypot(p[0] - 10, p[1] - 10) < 0.1);
});
test("stop cancels the entire movement queue", async () => {
  const s = await simulation();
  s.spawn(0, 0);
  s.move_unit(0, 40, 0, 0);
  s.move_unit(0, 40, 40, 1);
  run(s, 1);
  s.stop_unit(0);
  const p = state(s);
  run(s, 5);
  assert.deepEqual(state(s), p);
});
test("out-of-map orders are clamped and invalid input is rejected", async () => {
  const s = await simulation();
  s.spawn(0, 0);
  assert.equal(s.move_unit(0, NaN, 0, 0), 0);
  assert.equal(s.move_unit(999, 0, 0, 0), 0);
  s.move_unit(0, 500, 500, 0);
  run(s, GRID_SIZE / 3);
  const p = state(s);
  assert.ok(p[0] <= GRID_SIZE - 3 && p[1] <= GRID_SIZE - 3);
  assert.equal(p[3], 0);
});
test("200 warriors finish a formation move without overlapping", async () => {
  const s = await simulation();
  for (let i = 0; i < 200; i++) {
    const x = -30 + (i % 20) * 2,
      z = -30 + Math.floor(i / 20) * 2;
    s.spawn(x, z);
    s.move_unit(i, x + 10, z + 20, 0);
  }
  run(s, 30);
  const p = state(s);
  for (let i = 0; i < 200; i++) {
    assert.equal(p[i * 4 + 3], 0, `unit ${i} still moving`);
    assert.ok(Number.isFinite(p[i * 4]));
    for (let j = i + 1; j < 200; j++)
      assert.ok(
        Math.hypot(p[i * 4] - p[j * 4], p[i * 4 + 1] - p[j * 4 + 1]) > 0.65,
      );
  }
  s.init();
  assert.equal(s.unit_count(), 0);
});
test("a rotated formation clears shared intermediate waypoints", async () => {
  const s = await simulation();
  const units = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    x: -8 + (i % 6) * 2,
    z: 5 + Math.floor(i / 6) * 2,
  }));
  for (const p of units) s.spawn(p.x, p.z);
  const remaining = new Set(units);
  const a = Math.atan2(8, 14),
    cos = Math.cos(a),
    sin = Math.sin(a);
  for (let i = 0; i < 24; i++) {
    const sx = ((i % 5) - 2) * 1.85,
      sz = (Math.floor(i / 5) - 2) * 1.85;
    const x = 5 + sx * cos + sz * sin,
      z = 22 - sx * sin + sz * cos;
    const u = [...remaining].sort(
      (a, b) =>
        (a.x - x) ** 2 + (a.z - z) ** 2 - ((b.x - x) ** 2 + (b.z - z) ** 2),
    )[0];
    remaining.delete(u);
    s.move_unit(u.id, x, z, 0);
  }
  run(s, 25);
  const p = state(s);
  for (let i = 0; i < 24; i++)
    assert.equal(p[i * 4 + 3], 0, `unit ${i} stuck at a shared waypoint`);
});
