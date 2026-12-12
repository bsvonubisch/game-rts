import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  s.add_starting_building(1, -10, 0, 0);
  s.dev_grant(0, 500);
  s.dev_grant(1, 500);
  for (let i = 0; i < 4; i++) s.spawn_worker(i * 2, 9);
  return s;
}
function upgradeIron(s) {
  s.dev_grant(0, 180);
  s.dev_grant(1, 120);
  assert.equal(s.upgrade_mine(1), 2);
  assert.equal(s.upgrade_mine(1), 3);
}
function tick(s, t) {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
}
function workplace(s, id = 1) {
  s.step(0);
  return Array.from(
    new Float32Array(s.memory.buffer, s.workplaces_ptr() + 40 * id, 9),
  );
}
const staff = (s) => workplace(s).filter((v, i) => i % 2 && v >= 0);
test("An idle builder staffs the lodge and harvests one tree per load", async () => {
  const s = await setup();
  const wood = s.stock(0);
  assert.equal(s.build(0, 7, 4, 0), -1);
  s.dev_advance();
  assert.equal(s.build(0, 7, 4, 0), 1);
  assert.equal(s.stock(0), wood - 80);
  assert.ok(s.assign_workplace(1, 1) < 0);
  until(s, () => staff(s).includes(0));
  assert.deepEqual(staff(s), [0]);
  assert.equal(s.stock(0), wood - 80);
  until(s, () => workplace(s)[4] > 0);
  tick(s, 6);
  assert.ok(workplace(s)[4] > 0 && workplace(s)[4] < 0.51);
  let cuts = 0,
    previous = workplace(s)[4];
  for (let i = 0; i < 90; i++) {
    tick(s, 1);
    const now = workplace(s)[4];
    if (now < previous) cuts++;
    previous = now;
  }
  assert.ok(cuts >= 3);
  const carried = new Float32Array(s.memory.buffer, s.details_ptr(), 20)[2];
  assert.equal(s.stock(0) + carried, wood - 80 + cuts * 10);
  s.stop_unit(0);
  const saved = workplace(s)[4],
    total = s.stock(0);
  tick(s, 25);
  assert.equal(workplace(s)[4], saved);
  assert.equal(s.stock(0), total);
});
const minerals = (s) => [s.stock(1), s.stock(2), s.stock(3)];
function until(s, condition, seconds = 40) {
  for (let i = 0; i < seconds * 30; i++) {
    s.step(1 / 30);
    if (condition()) return;
  }
  assert.fail("Worker did not reach expected state");
}
test("One Iron Age miner delivers all three minerals in each load without using surface nodes", async () => {
  const s = await setup();
  s.add_resource(1, 30, 30, 1, 100);
  assert.ok(s.restore_building(8, 4, 0, 0, 1, 1) < 0);
  assert.ok(s.build(0, 8, 4, 0) < 0);
  s.dev_advance();
  assert.ok(s.build(0, 8, 4, 0) < 0);
  s.dev_advance();
  const wood = s.stock(0),
    stone = s.stock(1);
  assert.equal(s.build(0, 8, 4, 0), 1);
  until(s, () => staff(s).includes(0));
  upgradeIron(s);
  assert.equal(s.stock(0), wood - 160);
  assert.deepEqual(minerals(s), [stone - 120, 0, 0]);
  assert.deepEqual(staff(s), [0]);
  for (let trip = 1; trip <= 3; trip++) {
    const before = minerals(s);
    until(
      s,
      () => new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1] === 4,
    );
    assert.deepEqual(minerals(s), before, "credit only at the storehouse");
    assert.deepEqual(
      Array.from(new Float32Array(s.memory.buffer, s.details_ptr(), 5)).slice(
        2,
        4,
      ),
      [10, 7],
    );
    until(s, () => minerals(s).some((amount, i) => amount !== before[i]));
    assert.deepEqual(minerals(s), [stone - 120 + 4 * trip, 3 * trip, 3 * trip]);
  }
  assert.equal(s.stock(0), wood - 160);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 1)[0], 100);
});
test("Reassignment preserves a mixed load and subsequent surface loads stay separate", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.add_starting_building(8, 4, 0, 0);
  upgradeIron(s);
  s.add_resource(1, 3, 14, 1, 6);
  const stone = s.stock(1);
  assert.equal(s.assign_workplace(0, 1), 0);
  until(
    s,
    () => new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1] === 4,
  );
  s.stop_unit(0);
  assert.equal(s.gather(0, 0), 1);
  until(s, () => s.stock(1) > stone);
  assert.deepEqual(minerals(s), [stone + 4, 3, 3]);
  tick(s, 40);
  assert.deepEqual(minerals(s), [stone + 10, 3, 3]);
});
test("Idle co-builders take up to three stations, while borrowed workers return to the original workplace", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.dev_advance();
  s.add_starting_building(7, 4, 0, 0);
  assert.equal(s.assign_workplace(0, 1), 0);
  tick(s, 3);
  assert.equal(s.build(0, 14, 14, 0), 2);
  for (let i = 1; i < 4; i++) assert.equal(s.assign_build(i, 2), 1);
  tick(s, 32);
  assert.deepEqual(staff(s), [0]);
  assert.equal(s.sawyers(2), 3);
  assert.equal(s.sawyers(1), 3);
  assert.equal(s.assign_workplace(0, 2), -2);
});
test("A full yard waits for the assigned cart on long routes, then workers take over when it leaves", async () => {
  for (const kind of [7, 8]) {
    const s = await setup();
    s.dev_advance();
    s.dev_advance();
    // Cross nearly the full width of the bank to saturate even the slower lodge.
    assert.ok(s.relocate_building(0, 9, 44, Math.PI) >= 0);
    s.add_starting_building(kind, -47, -42, 0);
    if (kind === 8) upgradeIron(s);
    for (let id = 0; id < 3; id++) assert.equal(s.assign_workplace(id, 1), id);
    s.spawn_kind(6, -47, -36);
    assert.equal(s.assign_support(4, 1), 1);
    let full = false,
      loaded = false;
    for (let i = 0; i < 30 * 145; i++) {
      s.step(1 / 30);
      const d = new Float32Array(s.memory.buffer, s.details_ptr(), 25);
      for (let id = 0; id < 3; id++)
        assert.equal(d[id * 5 + 2], 0, "worker took a delivery");
      if (s.buffered_loads(1) === 6) full = true;
      if (d[22] > 0) loaded = true;
    }
    assert.ok(loaded, "cart collected cargo from " + kind);
    assert.ok(full, "six-load buffer filled at " + kind);
    assert.ok(s.stock(kind === 7 ? 0 : 1) > 500);
    s.stop_unit(4);
    until(
      s,
      () => new Float32Array(s.memory.buffer, s.details_ptr(), 5)[2] === 10,
    );
  }
});
test("Filling all three mine slots scales the same mixed output", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.add_starting_building(8, 4, 0, 0);
  upgradeIron(s);
  const stone = s.stock(1);
  for (let i = 0; i < 3; i++) assert.equal(s.assign_workplace(i, 1), i);
  until(s, () => s.stock(1) >= stone + 12);
  assert.deepEqual(minerals(s), [stone + 12, 9, 9]);
});
test("Foresters return to their reserved beds after a temporary construction job", async () => {
  const s = await setup();
  s.add_starting_building(7, 4, 0, 0);
  assert.equal(s.assign_workplace(0, 1), 0);
  tick(s, 6);
  assert.equal(s.build(0, 0, 14, 0), 2);
  const previous = workplace(s)[4];
  tick(s, 6);
  assert.equal(workplace(s)[4], previous);
  assert.deepEqual(staff(s), [0]);
  const wood = s.stock(0);
  tick(s, 55);
  assert.deepEqual(staff(s), [0]);
  assert.ok(s.stock(0) >= wood + 10);
});
test("Workplaces reserve three distinct stations through relocation, then free workers on demolition", async () => {
  const s = await setup();
  s.add_starting_building(7, 4, 0, 0);
  assert.ok(s.assign_workplace(s.spawn(9, 9), 1) < 0);
  for (let i = 0; i < 3; i++) assert.ok(s.assign_workplace(0xffffffff, 1) >= 0);
  assert.equal(new Set(staff(s)).size, 3);
  assert.equal(s.assign_workplace(0xffffffff, 1), -2);
  const original = staff(s);
  tick(s, 6);
  const stock = s.stock(0);
  assert.ok(s.relocate_building(1, 17, 0, Math.PI / 2) >= 0);
  tick(s, 60);
  assert.deepEqual(staff(s), original);
  assert.ok(s.stock(0) >= stock + 30);
  assert.ok(s.demolish(1) > 0);
  assert.deepEqual(staff(s), []);
  const wood = s.stock(0);
  tick(s, 32);
  assert.equal(s.stock(0), wood);
});
