import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  s.add_resource(0, 0, 10, 1, 1000);
  s.add_resource(1, 10, 10, 1, 1000);
  return s;
}
function run(s, seconds) {
  for (let i = 0; i < seconds * 30; i++) s.step(1 / 30);
}
function details(s, id) {
  s.step(0);
  return Array.from(
    new Float32Array(s.memory.buffer, s.details_ptr() + id * 20, 5),
  );
}
async function funded() {
  const s = await setup();
  for (let i = 0; i < 6; i++) {
    s.spawn_worker(-4 + i * 2, -2);
    assert.equal(s.gather(i, i < 3 ? 0 : 1), 1);
  }
  run(s, 50);
  for (let i = 0; i < 6; i++) s.stop_unit(i);
  assert.ok(s.stock(0) >= 60 && s.stock(1) >= 30);
  return s;
}
test("only workers can harvest, with stock credited after delivery", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_worker(-3, 0);
  assert.equal(s.gather(0, 0), 0);
  assert.equal(s.gather(1, 0), 1);
  run(s, 2.5);
  assert.equal(s.stock(0), 0);
  run(s, 20);
  assert.ok(s.stock(0) >= 10);
  assert.equal(s.stock(1), 0);
  assert.equal(details(s, 1)[0], 1);
});
test("both resources are conserved between deposit, cargo, and nodes", async () => {
  const s = await funded();
  const remaining = new Float32Array(s.memory.buffer, s.resources_ptr(), 2);
  for (let kind = 0; kind < 2; kind++) {
    let carried = 0;
    for (let i = 0; i < 6; i++) {
      const d = details(s, i);
      if (d[3] === kind) carried += d[2];
    }
    assert.ok(Math.abs(s.stock(kind) + carried + remaining[kind] - 1000) < 0.1);
  }
});
test("building requires resources and a worker, with atomic placement validation", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_worker(-3, 0);
  assert.equal(s.build(0, 0, 20, 0), -2);
  assert.equal(s.build(1, 0, 20, 0), -3);
  assert.equal(s.building_count(), 0);
  const rich = await funded();
  const wood = rich.stock(0),
    stone = rich.stock(1);
  rich.set_blocked(38, 28, 1);
  assert.equal(rich.build(0, 0, 20, 0), -4);
  assert.equal(rich.stock(0), wood);
  assert.equal(rich.stock(1), stone);
  assert.equal(rich.can_place(0, NaN, 0), 0);
});
test("workers construct a building, resources are spent once, foundations block movement", async () => {
  const s = await funded();
  const wood = s.stock(0),
    stone = s.stock(1);
  assert.equal(s.build(0, 1, 20, 0), 0);
  assert.ok(Math.abs(s.stock(0) - (wood - 60)) < 0.001);
  assert.ok(Math.abs(s.stock(1) - (stone - 30)) < 0.001);
  for (let i = 1; i < 6; i++) s.assign_build(i, 0);
  assert.equal(s.can_place(0, 20, 0), 0);
  run(s, 30);
  const b = new Float32Array(s.memory.buffer, s.buildings_ptr(), 4);
  assert.equal(b[3], 1);
  assert.equal(s.stock(0), wood - 60);
});
test("stop interrupts gathering and construction, which can be resumed", async () => {
  const s = await funded();
  assert.equal(s.build(0, 0, 20, 0), 0);
  run(s, 5);
  s.stop_unit(0);
  s.step(0);
  const progress = new Float32Array(s.memory.buffer, s.buildings_ptr(), 4)[3];
  run(s, 5);
  assert.equal(
    new Float32Array(s.memory.buffer, s.buildings_ptr(), 4)[3],
    progress,
  );
  assert.equal(s.assign_build(0, 0), 1);
  run(s, 30);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 4)[3], 1);
});
test("resource depletion delivers the last partial load without inventing resources", async () => {
  const s = await setup();
  s.add_resource(0, -20, 0, 1, 3);
  s.spawn_worker(-16, 0);
  s.gather(0, 2);
  run(s, 15);
  assert.ok(s.stock(0) >= 2.99);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 3)[2], 0);
});
test("completed storehouses are used as closer drop-off points", async () => {
  const s = await funded();
  assert.equal(s.build(0, 1, 20, 0), 0);
  run(s, 30);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 4)[3], 1);
  s.add_resource(0, 30, 5, 1, 50);
  const worker = s.spawn_worker(28, 5),
    before = s.stock(0);
  assert.equal(s.gather(worker, 2), 1);
  run(s, 5);
  assert.ok(
    s.stock(0) >= before + 9.99,
    "the nearby storehouse should receive a load before a trip back to camp is possible",
  );
});
