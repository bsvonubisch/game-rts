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
const array = (s, ptr, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[ptr](), n));
const unit = (s, id) =>
  array(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 4);
const detail = (s, id) =>
  array(s, "details_ptr", s.unit_count() * 5).slice(id * 5, id * 5 + 5);
const fight = (s) => array(s, "unit_combat_ptr", s.unit_count() * 4);
const enemies = (s) => array(s, "enemies_ptr", s.enemy_count() * 8);

test("six raiders sharing a spawn spread out around the same target", async () => {
  for (const kind of [0, 3]) {
    const s = await setup();
    s.add_starting_building(4, 0, 0, 0);
    for (let i = 0; i < 6; i++) s.spawn_enemy_kind(kind, 0, 18);
    run(s, 8);
    const e = enemies(s);
    for (let i = 0; i < 6; i++) {
      assert.ok(e[i * 8 + 6] > 0, `raider ${i} never attacked: ${e}`);
      for (let j = 0; j < i; j++)
        assert.ok(
          Math.hypot(e[i * 8] - e[j * 8], e[i * 8 + 1] - e[j * 8 + 1]) > 0.94,
          `overlapping raiders: ${e}`,
        );
    }
  }
});
test("ground defenders keep space between each other and their opponent", async () => {
  const s = await setup();
  for (let i = 0; i < 4; i++) s.spawn(1, 1);
  s.spawn_enemy(1, 1);
  run(s, 0.9);
  const positions = [
    ...Array.from({ length: 4 }, (_, i) => unit(s, i)),
    enemies(s),
  ];
  for (const [i, p] of positions.entries())
    for (const other of positions.slice(0, i))
      assert.ok(
        Math.hypot(p[0] - other[0], p[1] - other[1]) > 0.96,
        `overlap: ${positions}`,
      );
});

test("bows fire at range, Bronze Age crossbows gain reach and damage, and pause freezes combat", async () => {
  for (const age of [0, 1]) {
    const s = await setup();
    if (age) s.dev_advance();
    s.spawn_kind(3, 0, 0);
    s.spawn_enemy(age ? 13 : 11, 0);
    s.step(1 / 30);
    assert.equal(fight(s)[3], 1);
    assert.equal(enemies(s)[3], 110 - (age ? 22 : 14));
    assert.deepEqual(unit(s, 0).slice(0, 2), [0, 0]);
    const before = [...fight(s), ...enemies(s)];
    for (let i = 0; i < 50; i++) s.step(0);
    assert.deepEqual([...fight(s), ...enemies(s)], before);
  }
});
test("raiders damage and destroy buildings, raise an alert, and free the footprint", async () => {
  const s = await setup();
  s.add_starting_building(0, 0, 0, 0);
  s.spawn_enemy(0, 4);
  run(s, 2);
  assert.ok(array(s, "building_health_ptr", 2)[0] < 240);
  assert.ok(array(s, "battle_ptr", 5)[0] > 0);
  run(s, 30);
  assert.equal(array(s, "buildings_ptr", 4)[3], -1);
  assert.equal(s.spawn(0, 0), 0);
  s.step(0);
  assert.deepEqual(unit(s, 0).slice(0, 2), [0, 0]);
});
test("dead units leave selection eligibility and housing; their slots can be recruited into again", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  s.spawn_worker(0, 0);
  for (let i = 0; i < 7; i++) s.spawn(-40 + i * 2, -40);
  assert.equal(s.dev_spawn(0, -10, 10), -2);
  s.spawn_enemy(0, 1);
  run(s, 15);
  assert.equal(fight(s)[0], 0);
  assert.equal(s.move_unit(0, 1, 1, 0), 0);
  assert.equal(s.gather(0, 0), 0);
  assert.equal(s.dev_spawn(3, -10, 10), 0);
  s.step(0);
  assert.equal(fight(s)[0], 70);
  assert.equal(detail(s, 0)[0], 3);
  assert.equal(s.unit_count(), 8);
});
test("defenders automatically attack nearby enemies and resume their queued movement after victory", async () => {
  const s = await setup();
  s.spawn_kind(3, 0, 0);
  s.move_unit(0, 20, 0, 0);
  s.move_unit(0, 20, 12, 1);
  run(s, 3.1);
  s.spawn_enemy(20, 5);
  run(s, 30);
  assert.equal(enemies(s)[3], 0);
  assert.ok(array(s, "battle_ptr", 5)[4] >= 1);
  const p = unit(s, 0);
  assert.ok(Math.hypot(p[0] - 20, p[1] - 12) < 0.2);
  assert.equal(s.attack_enemy(0, 99), 0);
  assert.equal(s.attack_enemy(0, 0), 0);
});
test("automatic raids start on the opposite riverbank and can be disabled", async () => {
  const s = await setup();
  s.enable_raids(1);
  run(s, 119.9);
  assert.equal(s.enemy_count(), 0);
  run(s, 0.2);
  assert.equal(s.enemy_count(), 1);
  assert.equal(array(s, "enemy_info_ptr", 3)[0], 0);
  assert.ok(enemies(s)[0] >= 40);
  run(s, 120);
  assert.equal(
    s.raid_wave(),
    1,
    "no second wave while the first raider is alive",
  );
  s.enable_raids(0);
  run(s, 100);
  assert.equal(s.enemy_count(), 1);
});
test("automatic waves cap living enemies at four in Bronze and six in Iron", async () => {
  const s = await setup();
  s.dev_advance();
  s.enable_raids(1);
  run(s, 290);
  assert.equal(s.enemy_count(), 4);
  s.dev_advance();
  run(s, 80);
  assert.equal(s.enemy_count(), 6);
});
test("combat units respond when a building is attacked beyond their local sight range", async () => {
  const s = await setup();
  s.add_starting_building(0, 0, 0, 0);
  s.spawn_kind(3, -22, 4);
  s.spawn_enemy(0, 4);
  run(s, 14);
  assert.ok(fight(s)[3] > 0, "distant defender answered the building attack");
  assert.equal(enemies(s)[3], 0);
  assert.ok(array(s, "building_health_ptr", 2)[0] > 0);
});

test("ranged training charges resources and reserves housing", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  const b = s.add_starting_building(2, 0, 0, 0);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  assert.equal(s.train(b, 3), 1);
  assert.equal(s.stock(0), 70);
  assert.equal(s.stock(1), 80);
  run(s, 9);
  assert.equal(s.unit_count(), 1);
  assert.equal(detail(s, 0)[0], 3);
});
test("nearest tasks skip unreachable resources and gate bronze until advancement", async () => {
  const s = await setup();
  const w = s.spawn_worker(-5, 0);
  s.add_resource(0, 8, 0, 1, 100);
  s.add_resource(0, -20, 0, 1, 100);
  s.add_resource(1, -10, 10, 1, 100);
  s.add_resource(2, -10, -10, 1, 100);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell, z, 1);
  assert.equal(s.work_nearest(w, 1), 1);
  s.step(0);
  assert.equal(detail(s, w)[4], 1);
  assert.equal(s.work_nearest(w, 2), 1);
  s.step(0);
  assert.equal(detail(s, w)[4], 2);
  assert.equal(s.work_nearest(w, 3), -3);
  s.dev_advance();
  assert.equal(s.work_nearest(w, 3), 1);
  s.step(0);
  assert.equal(detail(s, w)[4], 3);
  assert.equal(s.work_nearest(w, 0), -2);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  const b = s.build(w, 0, -20, 20);
  assert.ok(b >= 0);
  s.stop_unit(w);
  assert.equal(s.work_nearest(w, 0), 1);
  run(s, 30);
  assert.equal(array(s, "buildings_ptr", 4)[3], 1);
});
test("recruitment clears a crowd from the marked exit without teleporting blockers", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  const b = s.add_starting_building(1, 0, 0, 0);
  s.add_starting_building(0, -30, -20, 0);
  s.dev_grant(0, 100);
  for (const [x, z] of [
    [0, 7],
    [2, 7],
    [-2, 7],
    [0, 9],
    [2, 9],
    [-2, 9],
  ])
    s.spawn_worker(x, z);
  s.step(0);
  const before = Array.from({ length: 6 }, (_, i) => unit(s, i));
  assert.equal(s.train(b, 1), 1);
  run(s, 8.05);
  s.step(0);
  for (let i = 0; i < 6; i++) {
    const p = unit(s, i);
    assert.ok(
      Math.hypot(p[0] - before[i][0], p[1] - before[i][1]) < 2,
      "blocker walks away at normal speed",
    );
  }
  run(s, 8);
  assert.equal(s.unit_count(), 7);
  assert.equal(array(s, "training_ptr", s.building_count() * 7)[b * 7], 0);
  const p = unit(s, 6);
  assert.ok(Math.hypot(p[0], p[1] - 7) < 3);
  assert.ok(
    Array.from({ length: 6 }, (_, i) => unit(s, i)).some(
      (p, i) => Math.hypot(p[0] - before[i][0], p[1] - before[i][1]) > 2,
    ),
  );
});

test("builders continue nearby construction, leave distant sites alone and obey stop", async () => {
  const s = await setup();
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  const w = s.spawn_worker(0, -12);
  const a = s.build(w, 0, 0, 0),
    b = s.build(w, 0, 12, 0),
    far = s.build(w, 0, 40, 0);
  assert.ok(a >= 0 && b >= 0 && far >= 0);
  s.assign_build(w, a);
  run(s, 48);
  const buildings = array(s, "buildings_ptr", 12);
  assert.equal(buildings[a * 4 + 3], 1);
  assert.equal(buildings[b * 4 + 3], 1);
  assert.equal(buildings[far * 4 + 3], 0);
  assert.equal(detail(s, w)[1], 0);
  const next = s.build(w, 0, 12, 14);
  run(s, 3);
  s.stop_unit(w);
  s.step(0);
  const progress = array(s, "buildings_ptr", 16)[next * 4 + 3];
  run(s, 30);
  assert.equal(array(s, "buildings_ptr", 16)[next * 4 + 3], progress);
  assert.equal(detail(s, w)[1], 0);
});

test("builders skip unreachable nearby sites and continue with a reachable one", async () => {
  const s = await setup();
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  const left = s.spawn_worker(-8, -10),
    right = s.spawn_worker(10, -10);
  const a = s.build(left, 0, -8, 0),
    b = s.build(right, 0, 8, 0),
    c = s.build(left, 0, -8, 14);
  s.stop_unit(right);
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(centerCell, z, 1);
  s.assign_build(left, a);
  run(s, 48);
  const all = array(s, "buildings_ptr", 12);
  assert.equal(all[a * 4 + 3], 1);
  assert.equal(all[b * 4 + 3], 0);
  assert.equal(all[c * 4 + 3], 1);
});

test("wood, stone and bronze gatherers finish delivery then continue the same resource nearby", async () => {
  for (const kind of [0, 1, 2]) {
    const s = await setup();
    s.dev_advance();
    s.add_starting_building(1, -20, 0, 0);
    const w = s.spawn_worker(-5, 5);
    s.add_resource(kind, 0, 10, 1, 4);
    s.add_resource(kind, 10, 10, 1, 4);
    s.add_resource(kind, 40, 35, 1, 50);
    s.add_resource((kind + 1) % 3, -5, 10, 1, 50);
    assert.equal(s.gather(w, 0), 1);
    run(s, 55);
    assert.ok(Math.abs(s.stock(kind) - 8) < 0.001);
    const r = array(s, "resources_ptr", 4);
    assert.deepEqual(r, [0, 0, 50, 50]);
    assert.equal(detail(s, w)[1], 0);
  }
});

test("move orders engage immediately and retain queued destinations", async () => {
  const s = await setup();
  s.spawn_kind(3, 0, 0);
  s.spawn_enemy(10, 0);
  assert.equal(s.move_unit(0, -20, 0, 0), 1);
  assert.equal(s.move_unit(0, -20, 12, 1), 1);
  s.step(1 / 30);
  assert.equal(fight(s)[3], 1);
  assert.ok(enemies(s)[3] < 110);
  run(s, 35);
  assert.equal(enemies(s)[3], 0);
  const p = unit(s, 0);
  assert.ok(Math.hypot(p[0] + 20, p[1] - 12) < 0.2);
});
test("new recruits defend on the way to their rally point", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  s.add_starting_building(2, 0, 0, 0);
  s.dev_grant(0, 200);
  s.dev_grant(1, 100);
  s.set_rally(1, 0, 35);
  s.train(1, 3);
  while (s.unit_count() === 0) s.step(1 / 30);
  const p = unit(s, 0);
  s.spawn_enemy(p[0] + 10, p[1]);
  s.step(1 / 30);
  assert.equal(fight(s)[3], 1);
  run(s, 35);
  assert.equal(enemies(s)[3], 0);
  assert.ok(Math.hypot(unit(s, 0)[0], unit(s, 0)[1] - 35) < 0.2);
});
