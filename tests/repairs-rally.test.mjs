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
const hp = (s, id) =>
  data(s, "building_health_ptr", s.building_count() * 2)[id * 2];
const detail = (s, id) =>
  data(s, "details_ptr", s.unit_count() * 5).slice(id * 5, id * 5 + 5);
const unit = (s, id) =>
  data(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 4);
async function damaged() {
  const s = await setup();
  for (const x of [0, 14, 44]) {
    s.add_starting_building(0, x, 0, 0);
    s.spawn_enemy(x, 4);
  }
  run(s, 4);
  for (const x of [0, 14, 44])
    for (const offset of [-2, 0, 2]) s.spawn_kind(3, x + offset, 12);
  run(s, 12);
  assert.ok(
    data(s, "enemies_ptr", s.enemy_count() * 8)
      .filter((_, i) => i % 8 === 3)
      .every((v) => v === 0),
  );
  for (let i = 0; i < 3; i++) assert.ok(hp(s, i) > 0 && hp(s, i) < 240);
  return s;
}
test("only workers repair completed damaged buildings, with travel, pause, capped health and no resource cost", async () => {
  const s = await damaged(),
    w = s.spawn_worker(-14, -10);
  s.step(0);
  const initial = hp(s, 0);
  assert.equal(s.assign_repair(0, 0), 0);
  assert.equal(s.assign_repair(w, 99), 0);
  assert.equal(s.assign_repair(w, 0), 1);
  run(s, 0.1);
  assert.equal(hp(s, 0), initial);
  assert.equal(detail(s, w)[1], 8);
  for (let i = 0; i < 30 && detail(s, w)[1] !== 9; i++) run(s, 0.25);
  assert.equal(detail(s, w)[1], 9);
  const before = hp(s, 0);
  run(s, 1);
  assert.ok(Math.abs(hp(s, 0) - before - 12) < 0.02);
  for (let i = 0; i < 100; i++) s.step(0);
  assert.ok(Math.abs(hp(s, 0) - before - 12) < 0.02);
  run(s, 30);
  assert.equal(hp(s, 0), 240);
  assert.equal(hp(s, 1), 240);
  assert.ok(hp(s, 2) < 240, "distant building is not auto selected");
  assert.equal(detail(s, w)[1], 0);
  assert.deepEqual([s.stock(0), s.stock(1), s.stock(2)], [0, 0, 0]);
  assert.equal(s.assign_repair(w, 0), 0);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  const foundation = s.build(w, 0, -20, -20);
  assert.ok(foundation >= 0);
  assert.equal(s.assign_repair(w, foundation), 0);
  s.stop_unit(w);
});
test("nearby idle workers automatically repair while gathering, moving, stopped and distant workers keep their orders", async () => {
  const s = await damaged();
  s.add_starting_building(1, -30, 20, 0);
  s.add_resource(0, -12, 12, 1, 300);
  const idle = s.spawn_worker(-9, -7),
    busy = s.spawn_worker(-14, 12),
    far = s.spawn_worker(-40, -40),
    moving = s.spawn_worker(-10, -12),
    stopped = s.spawn_worker(-12, -5);
  assert.equal(s.gather(busy, 0), 1);
  assert.equal(s.move_unit(moving, -35, -35, 0), 1);
  s.stop_unit(stopped);
  s.step(0);
  const before = hp(s, 0);
  for (let i = 0; i < 30; i++) s.step(0);
  assert.equal(detail(s, idle)[1], 0, "pause does not assign work");
  run(s, 0.6);
  assert.ok([8, 9].includes(detail(s, idle)[1]));
  assert.ok([2, 3, 4].includes(detail(s, busy)[1]));
  assert.equal(detail(s, moving)[1], 1);
  assert.equal(detail(s, far)[1], 0);
  assert.equal(detail(s, stopped)[1], 0);
  run(s, 12);
  assert.ok(hp(s, 0) > before);
  assert.equal(hp(s, 0), 240);
  assert.ok([2, 3, 4].includes(detail(s, busy)[1]));
  assert.equal(detail(s, stopped)[1], 0, "an explicit Stop remains respected");
});
test("nearest repair skips inaccessible buildings and Stop prevents automatic resumption", async () => {
  const s = await damaged(),
    w = s.spawn_worker(-8, 0);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell + 3, z, 1);
  assert.equal(s.work_nearest(w, 4), 1);
  s.step(0);
  assert.equal(detail(s, w)[4], 0);
  run(s, 15);
  assert.equal(hp(s, 0), 240);
  assert.ok(hp(s, 1) < 240);
  assert.equal(detail(s, w)[1], 0);
  assert.equal(s.work_nearest(w, 4), -2);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell + 3, z, 0);
  assert.equal(s.work_nearest(w, 4), 1);
  s.stop_unit(w);
  run(s, 1);
  const before = hp(s, 1);
  run(s, 25);
  assert.equal(hp(s, 1), before);
  assert.equal(detail(s, w)[1], 0);
});
test("repair orders survive combat interruption and cannot revive demolished or destroyed buildings", async () => {
  const s = await damaged(),
    w = s.spawn_worker(-5, 4);
  s.assign_repair(w, 0);
  run(s, 3.1);
  const p = unit(s, w);
  s.spawn_enemy(p[0], p[1] + 1);
  run(s, 0.1);
  assert.equal(detail(s, w)[1], 7);
  run(s, 25);
  assert.equal(hp(s, 0), 240);
  s.assign_repair(w, 2);
  assert.equal(s.demolish(2), 1);
  run(s, 1);
  assert.equal(s.assign_repair(w, 2), 0);
  assert.equal(detail(s, w)[1], 0);
  const t = await setup();
  t.add_starting_building(0, 0, 0, 0);
  t.spawn_enemy(0, 4);
  run(t, 30);
  const fresh = t.spawn_worker(-20, -20);
  assert.equal(t.assign_repair(fresh, 0), 0);
  assert.equal(hp(t, 0), 0);
});
test("additional workers increase repair speed and cargo is retained", async () => {
  const s = await damaged();
  s.add_starting_building(1, -30, 20, 0);
  const a = s.spawn_worker(-12, -10),
    b = s.spawn_worker(-12, -6);
  s.add_resource(1, -12, -12, 1, 100);
  s.gather(a, 0);
  run(s, 1);
  s.stop_unit(a);
  s.step(0);
  const cargo = detail(s, a)[2];
  assert.ok(cargo > 0);
  s.assign_repair(a, 0);
  s.assign_repair(b, 0);
  for (
    let i = 0;
    i < 40 && !(detail(s, a)[1] === 9 && detail(s, b)[1] === 9);
    i++
  )
    run(s, 0.1);
  assert.equal(detail(s, a)[1], 9);
  assert.equal(detail(s, b)[1], 9);
  const before = hp(s, 0);
  run(s, 0.5);
  assert.ok(Math.abs(hp(s, 0) - before - 12) < 0.03);
  assert.equal(detail(s, a)[2], cargo);
});
test("production buildings send every recruit type through their exit to separate rally destinations", async () => {
  const s = await setup();
  s.add_starting_building(0, -30, -20, 0);
  s.add_starting_building(0, -40, -20, 0);
  const store = s.add_starting_building(1, -20, 0, 0),
    army = s.add_starting_building(2, 0, 0, 0);
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  assert.equal(s.set_rally(0, 10, 10), 0);
  assert.equal(s.set_rally(army, NaN, 10), 0);
  assert.equal(s.set_rally(army, 0, 0), 0);
  assert.equal(s.set_rally(army, 18, 18), 1);
  assert.equal(s.set_rally(store, -30, 15), 1);
  for (const kind of [0, 3, 0]) assert.equal(s.train(army, kind), 1);
  assert.equal(s.train(store, 1), 1);
  run(s, 8.05);
  assert.equal(s.unit_count(), 2);
  for (let i = 0; i < 2; i++)
    assert.ok(
      Math.abs(unit(s, i)[1] - 7) < 1,
      "recruits begin at the marked exit",
    );
  run(s, 34);
  assert.equal(s.unit_count(), 4);
  for (let i = 0; i < 4; i++) {
    const p = unit(s, i),
      target = detail(s, i)[0] === 1 ? [-30, 15] : [18, 18];
    assert.ok(Math.hypot(p[0] - target[0], p[1] - target[1]) < 8);
    assert.equal(p[3], 0);
  }
  const saved = data(s, "rally_ptr", s.building_count() * 3);
  s.dev_advance();
  s.step(0);
  assert.deepEqual(data(s, "rally_ptr", s.building_count() * 3), saved);
  assert.equal(s.clear_rally(army), 1);
  s.dev_grant(2, 10);
  assert.equal(s.train(army, 3), 1);
  run(s, 9);
  assert.equal(unit(s, 4)[3], 0);
  assert.ok(Math.hypot(unit(s, 4)[0], unit(s, 4)[1] - 7) < 3);
  s.demolish(army);
  s.step(0);
  assert.equal(data(s, "rally_ptr", s.building_count() * 3)[army * 3], 0);
  s.init();
  s.step(0);
  assert.equal(s.building_count(), 0);
});
test("unreachable rally changes are rejected and a later obstruction does not trap new recruits", async () => {
  const s = await setup();
  s.add_starting_building(0, -30, -20, 0);
  const b = s.add_starting_building(2, 0, 0, 0);
  s.dev_grant(0, 200);
  s.dev_grant(1, 200);
  s.set_rally(b, 18, 18);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell + 3, z, 1);
  assert.equal(s.set_rally(b, 20, 20), 0);
  s.step(0);
  assert.deepEqual(data(s, "rally_ptr", 6).slice(3), [1, 18, 18]);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell + 3, z, 0);
  s.add_starting_building(0, 18, 18, 0);
  s.train(b, 0);
  run(s, 20);
  const p = unit(s, 0);
  assert.equal(p[3], 0);
  assert.ok(Math.max(Math.abs(p[0] - 18), Math.abs(p[1] - 18)) > 3.5);
  assert.ok(Math.hypot(p[0] - 18, p[1] - 18) < 8);
});
test("units recover slowly after eight seconds out of combat, pause freezes healing, and death is permanent", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_enemy(0, 1.4);
  for (let i = 0; i < 400; i++) {
    s.step(1 / 30);
    if (data(s, "enemies_ptr", 8)[3] === 0) break;
  }
  assert.equal(data(s, "enemies_ptr", 8)[3], 0);
  const getHP = () => data(s, "unit_combat_ptr", 4)[0],
    injured = getHP();
  assert.ok(injured > 0 && injured < 100);
  const healing = () => new Uint8Array(s.memory.buffer, s.healing_ptr(), 1)[0];
  assert.equal(healing(), 0);
  run(s, 7);
  assert.equal(getHP(), injured);
  run(s, 3);
  assert.ok(getHP() > injured + 1 && getHP() < injured + 3);
  assert.equal(healing(), 1);
  const recovering = getHP();
  for (let i = 0; i < 100; i++) s.step(0);
  assert.equal(getHP(), recovering);
  run(s, 120);
  assert.equal(getHP(), 100);
  assert.equal(healing(), 0);
  const t = await setup();
  t.spawn_worker(0, 0);
  t.spawn_enemy(0, 1);
  run(t, 20);
  assert.equal(data(t, "unit_combat_ptr", 4)[0], 0);
  run(t, 120);
  assert.equal(data(t, "unit_combat_ptr", 4)[0], 0);
});
