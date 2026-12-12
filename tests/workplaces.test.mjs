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
function tick(s, t) {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
}
function workplace(s, id = 1) {
  s.step(0);
  return Array.from(
    new Float32Array(s.memory.buffer, s.workplaces_ptr() + 28 * id, 7),
  );
}
const staff = (s) => workplace(s).filter((v, i) => i % 2 && v >= 0);
test("The lodge plants and harvests one tree per load and needs staff", async () => {
  const s = await setup();
  const wood = s.stock(0);
  assert.equal(s.build(0, 7, 4, 0), 1);
  assert.equal(s.stock(0), wood - 80);
  assert.ok(s.assign_workplace(1, 1) < 0);
  tick(s, 35);
  assert.deepEqual(staff(s), []);
  assert.equal(s.stock(0), wood - 80);
  assert.equal(s.assign_workplace(1, 1), 1);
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
  const carried = new Float32Array(s.memory.buffer, s.details_ptr(), 20)[7];
  assert.equal(s.stock(0) + carried, wood - 80 + cuts * 10);
  s.stop_unit(1);
  const saved = workplace(s)[4],
    total = s.stock(0);
  tick(s, 25);
  assert.equal(workplace(s)[4], saved);
  assert.equal(s.stock(0), total);
});
test("Iron Age miners deliver each selected mineral from underground, leaving surface nodes alone", async () => {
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
  assert.equal(s.stock(0), wood - 160);
  assert.equal(s.stock(1), stone - 120);
  tick(s, 35);
  assert.equal(s.set_mineral(1, 0), 0);
  assert.equal(s.set_mineral(1, 4), 0);
  assert.equal(s.assign_workplace(0, 1), 0);
  for (const mineral of [1, 2, 3]) {
    assert.equal(s.set_mineral(1, mineral), 1);
    assert.equal(workplace(s)[0], mineral);
    const start = s.stock(mineral);
    tick(s, 36);
    assert.ok(s.stock(mineral) >= start + 10);
  }
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 1)[0], 100);
});
test("A mineral change preserves loads already on their way to the storehouse", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.add_starting_building(8, 4, 0, 0);
  const stone = s.stock(1);
  assert.equal(s.assign_workplace(0, 1), 0);
  const phase = () => new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1];
  for (let i = 0; i < 450 && phase() !== 4; i++) tick(s, 1 / 30);
  assert.equal(phase(), 4);
  assert.equal(s.stock(1), stone);
  s.set_mineral(1, 3);
  tick(s, 40);
  assert.equal(s.stock(1), stone + 10);
  assert.ok(s.stock(3) >= 10);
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
