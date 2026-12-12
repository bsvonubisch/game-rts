import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const setup = async () => {
  const { instance } = await WebAssembly.instantiate(
    await readFile("public/simulation.wasm"),
  );
  const s = instance.exports;
  s.init();
  return s;
};
const run = (s, t) => {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
};
const data = (s, key, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[key](), n));
const buildings = (s) => data(s, "buildings_ptr", s.building_count() * 4);
const units = (s) => data(s, "state_ptr", s.unit_count() * 4);

test("moving a producer retains exact queue, progress, paid stock, health and rally", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  s.add_starting_building(2, 0, 0, 0);
  s.dev_grant(0, 500);
  s.dev_grant(1, 500);
  assert.equal(s.train(1, 0), 1);
  assert.equal(s.train(1, 3), 1);
  assert.equal(s.set_rally(1, 15, 12), 1);
  run(s, 2);
  const queue = data(s, "training_ptr", 14),
    health = data(s, "building_health_ptr", 4),
    rally = data(s, "rally_ptr", 6),
    stock = [s.stock(0), s.stock(1)];
  const ids = Array.from(
    new Uint32Array(s.memory.buffer, s.training_ids_ptr(), 10),
  );
  assert.equal(s.can_relocate(1, 10, -10, 0.6), 1);
  assert.equal(s.relocate_building(1, 10, -10, 0.6), 1);
  s.step(0);
  assert.deepEqual(data(s, "training_ptr", 14), queue);
  assert.deepEqual(data(s, "building_health_ptr", 4), health);
  assert.deepEqual(data(s, "rally_ptr", 6), rally);
  assert.deepEqual([s.stock(0), s.stock(1)], stock);
  assert.deepEqual(
    Array.from(new Uint32Array(s.memory.buffer, s.training_ids_ptr(), 10)),
    ids,
  );
  assert.deepEqual(buildings(s).slice(5, 7), [10, -10]);
  run(s, 35);
  assert.equal(s.unit_count(), 2);
  assert.equal(data(s, "training_ptr", 14)[7], 0);
});
test("government research and single-hall rule survive relocation and rejected placement", async () => {
  const s = await setup();
  s.add_starting_building(4, 0, 0, 0);
  s.add_starting_building(0, 18, 0, 0);
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  assert.equal(s.advance_age(0), 1);
  run(s, 3);
  const progress = s.age_progress(),
    before = buildings(s);
  assert.equal(s.relocate_building(0, 18, 0, 0), -2);
  assert.deepEqual(buildings(s), before);
  assert.equal(s.relocate_building(0, -15, 0, 1.2), 1);
  s.step(0);
  assert.equal(s.age_progress(), progress);
  assert.equal(s.age_hall(), 0);
  assert.equal(s.can_place(4, 35, 35), 0);
  assert.equal(s.relocate_building(0, NaN, 0, 0), -2);
  run(s, 45);
  assert.equal(s.age(), 1);
});
test("moving the only storehouse reroutes carried loads and gathering continues", async () => {
  const s = await setup();
  s.add_starting_building(1, 0, 0, 0);
  s.add_resource(0, 14, 0, 1.25, 300);
  s.spawn_worker(10, 4);
  assert.equal(s.gather(0, 0), 1);
  for (let i = 0; i < 600; i++) {
    s.step(1 / 30);
    if (data(s, "details_ptr", 5)[1] === 4) break;
  }
  assert.equal(data(s, "details_ptr", 5)[1], 4);
  const cargo = data(s, "details_ptr", 5)[2];
  assert.ok(cargo > 0);
  assert.equal(s.relocate_building(0, -12, 6, Math.PI / 2), 1);
  s.step(0);
  assert.equal(data(s, "details_ptr", 5)[2], cargo);
  run(s, 30);
  assert.ok(s.stock(0) >= 10);
  assert.ok(data(s, "details_ptr", 5)[1] > 0);
});
test("construction and displaced workers retain their jobs when a building moves", async () => {
  const s = await setup();
  s.add_starting_building(1, -22, -12, 0);
  s.add_resource(0, 15, 12, 1.25, 300);
  s.spawn_worker(-8, 0);
  s.spawn_worker(10, 12);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  const b = s.build(0, 0, 0, 0);
  assert.ok(b >= 0);
  run(s, 4);
  const progress = buildings(s)[b * 4 + 3];
  assert.ok(progress > 0 && progress < 1);
  assert.equal(s.gather(1, 0), 1);
  assert.equal(s.relocate_building(b, 6, 2, 0), 1);
  s.step(0);
  assert.equal(buildings(s)[b * 4 + 3], progress);
  run(s, 35);
  assert.equal(buildings(s)[b * 4 + 3], 1);
  // Put a gathering worker under the destination; the same work resumes after clearing.
  for (let i = 0; i < 1200; i++) {
    s.step(1 / 30);
    const u = units(s);
    if (data(s, "details_ptr", 10)[6] === 4 && u[4] > -5 && u[4] < 2) break;
  }
  const u = units(s);
  assert.equal(data(s, "details_ptr", 10)[6], 4);
  assert.equal(s.relocate_building(b, u[4], u[5], 0), 1);
  s.step(0);
  assert.ok(
    new Uint8Array(s.memory.buffer, s.building_flags_ptr(), s.building_count())[
      b
    ] & 2,
  );
  run(s, 20);
  assert.ok(data(s, "details_ptr", 10)[6] > 0);
  assert.equal(
    new Uint8Array(s.memory.buffer, s.building_flags_ptr(), s.building_count())[
      b
    ] & 2,
    0,
  );
});
test("moving a garrisoned tower moves its real archers and preserves slots and health", async () => {
  const s = await setup();
  s.add_starting_building(5, 0, 0, 0);
  s.spawn_kind(3, -8, -8);
  assert.equal(s.garrison_unit(0, 0), 1);
  run(s, 8);
  const before = data(s, "towers_ptr", 8),
    hp = data(s, "unit_combat_ptr", 4)[0];
  assert.equal(before[1], 1);
  assert.equal(s.relocate_building(0, 18, 5, Math.PI / 2), 1);
  s.step(0);
  assert.deepEqual(data(s, "towers_ptr", 8), before);
  assert.equal(data(s, "unit_combat_ptr", 4)[0], hp);
  assert.ok(Math.hypot(units(s)[0] - 18, units(s)[1] - 5) < 2);
  assert.equal(s.ungarrison(0, 0), 1);
  run(s, 2);
  assert.equal(data(s, "garrison_ptr", 2)[1], 0);
});
test("occupied bridges cannot move, while an empty bridge can relocate to another crossing", async () => {
  const s = await setup();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = centerCell - 2; x <= centerCell + 1; x++)
      s.set_blocked(x, z, 1);
  s.add_starting_building(3, 0, 0, 0);
  s.spawn(0, 0);
  s.step(0);
  assert.equal(s.relocate_building(0, 0, 16, 0), -3);
  assert.equal(s.move_unit(0, -10, 0, 0), 1);
  run(s, 5);
  assert.equal(s.relocate_building(0, 0, 16, 0), 1);
  s.step(0);
  assert.deepEqual(buildings(s).slice(1, 3), [0, 16]);
  assert.equal(s.move_unit(0, 10, 16, 0), 1);
  run(s, 15);
  assert.ok(units(s)[0] > 5);
});
