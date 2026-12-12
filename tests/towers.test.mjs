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
const roster = (s) => data(s, "towers_ptr", s.building_count() * 8);
const hp = (s, id) => data(s, "unit_combat_ptr", s.unit_count() * 4)[id * 4];
const pos = (s, id) =>
  data(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 2);
async function crew(n = 4, age = 0) {
  const s = await setup();
  if (age) s.dev_advance();
  s.add_starting_building(5, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    s.spawn_kind(3, -9 + i * 2, -8);
    assert.equal(s.garrison_unit(i, 0), 1);
  }
  run(s, 8);
  return s;
}
test("compact towers start empty, cost resources and require construction", async () => {
  const s = await setup();
  s.spawn_worker(-12, -12);
  assert.equal(s.build(0, 5, 0, 0), -1);
  s.dev_advance();
  assert.equal(s.build(0, 5, 0, 0), -3);
  s.dev_grant(0, 160);
  s.dev_grant(1, 100);
  assert.equal(s.build(0, 5, 0, 0), 0);
  assert.equal(s.stock(0), 0);
  assert.equal(s.stock(1), 0);
  const a = s.spawn_kind(3, -10, -10);
  assert.equal(s.garrison_unit(a, 0), -1);
  run(s, 26);
  assert.deepEqual(roster(s), [-1, 0, -1, 0, -1, 0, -1, 0]);
  assert.equal(s.unit_count(), 2);
  assert.equal(s.can_place(0, 6.8, 0), 1);
  assert.equal(s.can_place(0, 5.9, 0), 0);
  assert.equal(s.garrison_unit(0, 0), -2);
});
test("four real archers reserve slots, keep housing, and release with identity and health intact", async () => {
  const s = await crew();
  assert.deepEqual(roster(s), [0, 1, 1, 1, 2, 1, 3, 1]);
  assert.equal(s.unit_count(), 4);
  const extra = s.spawn_kind(3, -9, -9);
  assert.equal(s.garrison_unit(extra, 0), -3);
  s.add_starting_building(0, 20, 20, 0);
  for (let i = 0; i < 3; i++) s.spawn_kind(0, 25 + i * 2, 10);
  assert.equal(
    s.dev_spawn(3, 25, 15),
    -2,
    "tower occupants still fill housing",
  );
  const before = [0, 1, 2, 3].map((id) => hp(s, id));
  s.dev_advance();
  s.step(0);
  assert.deepEqual(roster(s).slice(0, 8), [0, 1, 1, 1, 2, 1, 3, 1]);
  assert.equal(s.demolish(0), 1);
  s.step(0);
  assert.deepEqual(
    [0, 1, 2, 3].map((id) => hp(s, id)),
    before,
  );
  assert.equal(s.unit_count(), 8);
  const g = data(s, "garrison_ptr", s.unit_count() * 2);
  assert.ok(g.every((v, i) => (i % 2 === 0 ? v === -1 : v === 0)));
  for (let i = 0; i < 4; i++) {
    const p = pos(s, i);
    assert.ok(Math.hypot(...p) < 15);
    assert.equal(s.move_unit(i, -20, 10 + i * 2, 0), 1);
  }
  run(s, 12);
  assert.ok(pos(s, 0)[0] < -19);
});
test("entry reservations cancel on new orders and release commands clear occupied or pending slots", async () => {
  const s = await setup();
  s.add_starting_building(5, 0, 0, 0);
  for (let i = 0; i < 5; i++) s.spawn_kind(3, -30, -20 + i * 2);
  for (let i = 0; i < 4; i++) assert.equal(s.garrison_unit(i, 0), 1);
  assert.equal(s.garrison_unit(4, 0), -3);
  s.stop_unit(0);
  assert.equal(s.garrison_unit(4, 0), 1);
  s.move_unit(1, -25, 0, 0);
  s.step(0);
  assert.equal(roster(s).filter((v, i) => i % 2 === 0 && v >= 0).length, 3);
  run(s, 15);
  assert.equal(s.ungarrison(0, 2), 1);
  assert.equal(s.ungarrison(0, 0xffffffff), 2);
  s.step(0);
  assert.ok(roster(s).every((v, i) => v === (i % 2 === 0 ? -1 : 0)));
});
test("garrison archers fire beyond ground range in both ages and remain on their platform", async () => {
  for (const age of [0, 1]) {
    const s = await crew(4, age),
      positions = [0, 1, 2, 3].map((id) => pos(s, id));
    s.spawn_enemy(0, age ? 16 : 14);
    run(s, 0.2);
    assert.ok(
      data(s, "unit_combat_ptr", 16)
        .filter((v, i) => i % 4 === 3)
        .some((v) => v > 0),
    );
    assert.ok(data(s, "enemies_ptr", 8)[3] < 110);
    for (let i = 0; i < 4; i++) assert.deepEqual(pos(s, i), positions[i]);
    const before = data(s, "unit_combat_ptr", 16);
    s.step(0);
    assert.deepEqual(data(s, "unit_combat_ptr", 16), before);
    run(s, 5);
    assert.equal(data(s, "enemies_ptr", 8)[3], 0);
    assert.deepEqual(
      [0, 1, 2, 3].map((id) => hp(s, id)),
      [70, 70, 70, 70],
    );
  }
});
test("enemy archers can kill occupants and the vacant slot accepts a replacement", async () => {
  const s = await crew(1);
  for (let i = 0; i < 3; i++) s.spawn_enemy_kind(3, 5 + i, 5);
  run(s, 5);
  assert.equal(hp(s, 0), 0);
  assert.equal(data(s, "buildings_ptr", 4)[3], 1);
  assert.deepEqual(roster(s), [-1, 0, -1, 0, -1, 0, -1, 0]);
  const replacement = s.spawn_kind(3, -25, -25);
  assert.equal(replacement, 0, "dead unit ID can be reused safely");
  assert.equal(s.garrison_unit(replacement, 0), 1);
  s.step(0);
  assert.deepEqual(roster(s).slice(0, 2), [0, 0]);
});
test("tower destruction releases surviving archers and clears reservations", async () => {
  const s = await crew(1);
  for (let i = 0; i < 8; i++) s.spawn_enemy(0, 5 + i * 0.1);
  for (let i = 0; i < 600 && data(s, "buildings_ptr", 4)[3] >= 0; i++)
    s.step(1 / 30);
  assert.equal(data(s, "buildings_ptr", 4)[3], -1);
  const g = data(s, "garrison_ptr", 2);
  assert.deepEqual(g, [-1, 0]);
  assert.ok(hp(s, 0) > 0);
  assert.equal(s.garrison_unit(0, 0), -1);
});
test("melee enemies cannot hit distant people or buildings, while archers have a bounded ranged attack", async () => {
  const s = await setup();
  s.spawn_worker(0, 0);
  s.spawn_enemy(0, 8);
  run(s, 1);
  assert.equal(hp(s, 0), 60);
  run(s, 2);
  assert.ok(hp(s, 0) < 60);
  const b = await setup();
  b.add_starting_building(0, 0, 0, 0);
  b.spawn_enemy(0, 12);
  run(b, 1);
  assert.equal(data(b, "building_health_ptr", 2)[0], 240);
  const r = await setup();
  r.add_starting_building(0, 0, -10, 0);
  r.spawn_worker(0, 0);
  r.spawn_enemy_kind(3, 0, 20);
  run(r, 1);
  assert.equal(hp(r, 0), 60);
  run(r, 3);
  assert.ok(hp(r, 0) < 60);
});
