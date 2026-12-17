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

test("bows fire at range, Bronze Age archers gain reach and damage, and pause freezes combat", async () => {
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
test("after a storehouse falls workers can haul a paid replacement without free stock", async () => {
  const s = await setup();
  s.add_starting_building(1, 0, 0, 0);
  s.spawn_worker(-36, -30);
  s.spawn_enemy(0, 5);
  run(s, 40);
  assert.equal(s.recovery_state(), 1);
  assert.equal(s.stock(0) + s.stock(1), 0);
  for (let i = 0; i < 5; i++) s.spawn_kind(3, 5 + i, 4);
  run(s, 6);
  assert.equal(enemies(s)[3], 0);
  s.add_resource(0, -18, 0, 1.25, 300);
  s.add_resource(1, -16, 10, 1.8, 800);
  assert.equal(s.gather(0, 0), 1);
  run(s, 120);
  assert.ok(s.stock(0) >= 60);
  assert.equal(s.gather(0, 1), 1);
  run(s, 120);
  assert.equal(s.recovery_state(), 2);
  const wood = s.stock(0);
  assert.ok(s.build(0, 1, -7, -12) >= 0);
  assert.equal(s.stock(0), wood - 60);
  run(s, 50);
  assert.equal(s.recovery_state(), 0);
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
function enableSettlement(s, raids = true, supplies = 10000) {
  s.add_resource(0, 120, -4, 1.25, supplies);
  s.add_resource(1, 102, 20, 1.8, supplies);
  s.add_resource(2, 112, -30, 1.8, 3500);
  s.add_resource(3, 111, 62, 1.8, 3500);
  s.enable_raids(Number(raids));
}
const rival = (s) => array(s, "enemy_town_ptr", 7 + s.enemy_count() * 4);
const enemyKinds = (s) =>
  array(s, "enemy_info_ptr", s.enemy_count() * 3).filter((_, i) => i % 3 === 0);
function startTraining(s) {
  enableSettlement(s, false, 1200);
  for (let t = 0; t < 300; t++) {
    run(s, 1);
    if (rival(s)[5] === 0) return;
  }
  assert.fail("The yard did not start training a recruit");
}
test("both sides start housed with eight units and no free income or reinforcements", async () => {
  const s = await setup();
  s.enable_raids(0);
  run(s, 150);
  assert.deepEqual(enemyKinds(s), [8, 10, 1, 1, 1, 0, 0, 3, 3, 2]);
  assert.deepEqual(rival(s).slice(0, 7), [2, 0, 0, 3, 5, -1, 0]);
  s.add_resource(0, 120, -4, 1.25, 39);
  s.add_resource(1, 102, 20, 1.8, 20);
  run(s, 90);
  assert.ok(Math.abs(s.enemy_stock(0) - 39) < 0.01);
  assert.equal(s.enemy_count(), 10, "one timber short of a house");
  assert.equal(s.stock(0), 0);
  s.add_resource(0, 120, -8, 1.25, 1);
  run(s, 65);
  assert.equal(s.enemy_count(), 11);
  assert.equal(enemyKinds(s)[10], 10);
  assert.ok(s.enemy_stock(0) < 0.01 && s.enemy_stock(1) < 0.01);
  assert.equal(s.raid_wave(), 0);
});
test("rival pays full prices for housing, workers, training yard, troops and Bronze advancement", async () => {
  const s = await setup();
  startTraining(s);
  const t = rival(s);
  assert.equal(t[3], 7);
  assert.equal(t[4], 5);
  assert.equal(t[6], 0);
  const remaining = array(s, "resources_ptr", 2);
  // The first extra house, four workers, one yard and one paid melee order.
  const accounted = [t[1] + 40 + 4 * 30 + 100 + 20, t[2] + 20 + 60 + 10];
  for (const [i, kind] of enemyKinds(s).entries()) {
    if (kind !== 1) continue;
    const at = 7 + i * 4;
    assert.ok(t[at + 1] <= 10);
    accounted[t[at + 2]] += t[at + 1];
  }
  for (const k of [0, 1]) {
    assert.ok(
      Math.abs(1200 - remaining[k] - accounted[k]) < 0.2,
      JSON.stringify({ remaining, accounted }),
    );
    assert.equal(s.stock(k), 0);
  }
  // Wait for the first hall payment. The worker's hand-in may be on that tick.
  for (let i = 0; i < 300 * 30; i++) {
    const prev = [s.enemy_stock(0), s.enemy_stock(1)];
    s.step(1 / 30);
    const hall = enemyKinds(s).indexOf(12);
    if (hall < 0 || rival(s)[7 + hall * 4] !== 16) continue;
    assert.ok(Math.abs(prev[0] - s.enemy_stock(0) - 300) < 0.01);
    assert.ok(Math.abs(prev[1] - s.enemy_stock(1) - 200) < 0.01);
    assert.equal(s.raid_wave(), 0);
    run(s, 26);
    assert.equal(rivalAge(s), 1);
    return;
  }
  assert.fail("missing Bronze payment");
});
function destroySite(s, kind, shots) {
  for (let i = 0; i < 3; i++) s.dev_advance();
  const id = enemyKinds(s).indexOf(kind);
  const x = enemies(s)[id * 8],
    z = enemies(s)[id * 8 + 1];
  for (let i = 0; i < shots; i++) {
    // Approach from the west so only the yard is in autonomous range.
    const unit =
      kind === 11
        ? s.spawn_kind(9, x - 20, z + (i - 1) * 1.6)
        : s.spawn_kind(9, x + (i - 1) * 1.6, z + 20);
    assert.equal(s.attack_enemy(unit, id), 1);
  }
  s.step(1 / 30);
  assert.equal(enemies(s)[id * 8 + 3], 0);
}
test("destroying the training yard cancels the paid recruit", async () => {
  const s = await setup();
  startTraining(s);
  destroySite(s, 11, 4);
  assert.equal(rival(s)[5], -1);
  assert.equal(rival(s)[0], 2);
  for (let i = 0; i < 4; i++) s.move_unit(i, 0, 10 + i * 2, 0);
  run(s, 9);
  assert.equal(rival(s)[4], 5, "the lost recruit never emerged");
  run(s, 125);
  assert.ok(enemyKinds(s).includes(11));
  assert.ok(rival(s)[4] >= 6, "the rebuilt yard can train again");
});
test("surviving workers pay to rebuild the storehouse and resume development with raids off", async () => {
  const s = await setup();
  startTraining(s);
  destroySite(s, 8, 4);
  for (let i = 0; i < 4; i++) s.move_unit(i, 0, 10 + i * 2, 0);
  const stores = () =>
    enemyKinds(s).flatMap((kind, id) =>
      kind === 8 && enemies(s)[id * 8 + 3] > 0 ? [id] : [],
    );
  run(s, 7);
  assert.deepEqual(stores(), []);
  assert.equal(rival(s)[0], 2);
  let construction = false;
  for (let second = 0; second < 150; second++) {
    run(s, 1);
    const live = stores();
    if (!live.length) continue;
    assert.equal(live.length, 1);
    if (rival(s)[7 + live[0] * 4] === 6) construction = true;
    else if (construction && rival(s)[4] > 5) return;
  }
  assert.fail("storehouse was not rebuilt or production stalled");
});
test("After simultaneous housing and store loss, surviving workers rebuild both from zero stock", async () => {
  for (const survivors of [true, false]) {
    const s = await setup();
    if (survivors) {
      s.add_resource(0, 86, -23, 1.25, 5000);
      s.add_resource(1, 91, 36, 1.8, 5000);
    }
    s.enable_raids(0);
    for (let i = 0; i < 6; i++) s.dev_advance();
    const silo = s.add_starting_building(35, -90, 0, 0);
    run(s, 1);
    const [x, z] = enemies(s);
    assert.equal(s.launch(silo, x, z), 1);
    run(s, 7);
    const livingTown = () =>
      enemyKinds(s).filter(
        (k, id) => [8, 10].includes(k) && enemies(s)[8 * id + 3] > 0,
      );
    assert.deepEqual(livingTown(), []);
    assert.deepEqual(rival(s).slice(1, 3), [0, 0]);
    assert.equal(rival(s)[0], survivors ? 2 : -1);
    run(s, 182);
    assert.deepEqual(
      livingTown().sort((a, b) => a - b),
      survivors ? [8, 10] : [],
    );
    if (survivors) assert.ok(rival(s)[3] > 3);
    else {
      s.enable_raids(1);
      run(s, 30);
      assert.equal(rival(s)[0], -1);
      assert.equal(s.raid_wave(), 0);
    }
  }
});
test("guards stand down on Raids off even with a worker beside the rival house", async () => {
  const s = await setup();
  s.enable_raids(0);
  s.spawn_worker(106, 12);
  run(s, 20);
  assert.equal(fight(s)[0], 60);
  s.enable_raids(1);
  run(s, 0.3);
  const hurt = fight(s)[0];
  assert.ok(hurt < 60 && hurt > 0);
  s.enable_raids(0);
  run(s, 4);
  assert.equal(fight(s)[0], hurt);
  assert.equal(deployed(s).length, 0);
  assert.equal(s.raid_wave(), 0);
});
function deployed(s) {
  const info = array(s, "enemy_info_ptr", s.enemy_count() * 3);
  const town = array(s, "enemy_town_ptr", 7 + s.enemy_count() * 4);
  const all = enemies(s);
  return Array.from({ length: s.enemy_count() }, (_, i) => i).filter(
    (i) =>
      all[8 * i + 3] > 0 &&
      [0, 2, 3, 7, 9].includes(info[3 * i]) &&
      town[7 + 4 * i] !== 14,
  );
}
test("automatic raids march out of the eastern town after the opening respite and can be disabled", async () => {
  const s = await setup();
  enableSettlement(s);
  run(s, 119.9);
  assert.equal(deployed(s).length, 0);
  run(s, 0.2);
  assert.equal(deployed(s).length, 1);
  const id = deployed(s)[0];
  assert.equal(array(s, "enemy_info_ptr", s.enemy_count() * 3)[id * 3], 0);
  assert.ok(enemies(s)[id * 8] >= 40);
  run(s, 120);
  assert.equal(
    s.raid_wave(),
    1,
    "no second wave while the first raider is alive",
  );
  s.enable_raids(0);
  run(s, 100);
  assert.equal(deployed(s).length, 0);
  assert.equal(s.raid_wave(), 1);
});
test("disabling a live attack recalls the attacker and resumes the raid countdown only on request", async () => {
  const s = await setup();
  s.add_starting_building(0, 0, 0, 0);
  enableSettlement(s);
  run(s, 149);
  const id = deployed(s)[0];
  const hp = () => array(s, "building_health_ptr", 2)[0];
  const injured = hp();
  assert.ok(injured > 0 && injured < 240);
  assert.equal(enemies(s)[8 * id + 7], 1);
  s.enable_raids(0);
  s.step(0);
  assert.equal(array(s, "battle_ptr", 5)[0], 0);
  assert.equal(enemies(s)[8 * id + 7], 0);
  run(s, 330);
  assert.ok(enemies(s)[8 * id] > 40);
  assert.equal(hp(), injured);
  assert.equal(s.raid_wave(), 1);
  assert.ok(rivalAge(s) >= 1);
  s.enable_raids(1);
  run(s, 74);
  assert.equal(s.raid_wave(), 1);
  run(s, 23);
  assert.equal(s.raid_wave(), 2);
});
test("the expedition grows with the rival workforce even when the player stops advancing", async () => {
  const s = await setup();
  s.dev_advance();
  enableSettlement(s);
  run(s, 560);
  assert.equal(deployed(s).length, 4);
  s.dev_advance();
  // Research takes time and does not reset the prior wave cooldown.
  run(s, 670);
  assert.equal(rival(s)[3], 17);
  assert.equal(deployed(s).length, 7);
});
const rivalAge = (s) =>
  array(s, "enemy_town_ptr", 8 + 4 * s.enemy_count()).at(-1);
test("rival advances through all six ages with its own workforce, institutions and defenders", async () => {
  const s = await setup();
  for (let i = 0; i < 4; i++) s.dev_advance();
  enableSettlement(s);
  const ages = new Set();
  // Count actual deposits from both surface gatherers and the staffed shaft.
  const delivered = [0, 0];
  for (let sec = 0; sec < 2250; sec += 5) {
    for (let i = 0; i < 5; i++) {
      const before = [s.enemy_stock(2), s.enemy_stock(3)];
      run(s, 1);
      before.forEach(
        (v, j) => (delivered[j] += Math.max(0, s.enemy_stock(2 + j) - v)),
      );
    }
    ages.add(rivalAge(s));
    if (sec < 45) assert.equal(rivalAge(s), 0);
  }
  assert.deepEqual([...ages], [0, 1, 2, 3, 4, 5]);
  const [, , bronze, iron] = array(s, "resources_ptr", 4);
  assert.ok(bronze < 3500 && iron < 3500);
  assert.ok(delivered[0] >= 650 && delivered[1] >= 700);
  assert.equal(s.stock(2) + s.stock(3), 0);
  assert.ok(rival(s)[3] >= 17);
  for (const k of [8, 10, 11, 12, 13, 14, 15])
    assert.ok(enemyKinds(s).includes(k));
  assert.ok(deployed(s).length >= 10);
  assert.ok(rival(s)[4] >= 7, "the town keeps its own army");
});
test("rival advances independently but opening raids stay small and supplies are mandatory", async () => {
  const s = await setup();
  enableSettlement(s);
  run(s, 1000);
  assert.ok(rivalAge(s) >= 2);
  assert.equal(deployed(s).length, 1);
  const poor = await setup();
  poor.dev_advance();
  poor.enable_raids(1);
  run(poor, 400);
  assert.equal(rivalAge(poor), 0);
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
test("withdrawals finish a long queued route, keep facing and resume defense after regrouping", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.spawn_kind(3, 0, 0);
  s.spawn_enemy_kind(8, 7, 0);
  s.step(1 / 30);
  assert.equal(fight(s)[3], 1);
  // All points on both segments stay in range of the outpost.
  assert.equal(s.move_unit(0, 0, -11, 0), 1);
  assert.equal(s.move_unit_facing(0, 0, 9, 1, 0.6), 1);
  run(s, 2.2);
  assert.ok(unit(s, 0)[1] < -10);
  assert.equal(fight(s)[3], 1);
  run(s, 4.8);
  const [x, z, facing] = unit(s, 0);
  assert.ok(Math.hypot(x, z - 9) < 0.15);
  assert.ok(Math.abs(facing - 0.6) < 0.01);
  assert.equal(fight(s)[3], 1);
  run(s, 1.5);
  assert.ok(fight(s)[3] > 1, "automatic defense resumes");
});
test("reinforcements keep advancing when the ally calling for help backs out of range", async () => {
  const s = await setup();
  s.spawn(-14, 0);
  s.spawn_kind(3, 0, 0);
  s.spawn_enemy(11, 0);
  run(s, 8 / 30);
  assert.ok(unit(s, 0)[0] > -14);
  s.move_unit(1, -21, 4, 0);
  run(s, 2);
  assert.ok(unit(s, 0)[0] > -6, "still closing on the visible enemy");
  run(s, 4);
  assert.ok(fight(s)[3] > 0, "engaged the original attacker");
});

test("a retreat cancels pursuit and ignores nearby allies calling for help", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.spawn(0, 0);
  s.spawn_kind(3, 0, 4);
  s.spawn_enemy_kind(8, 8, 0);
  assert.equal(s.attack_enemy(0, 0), 1);
  run(s, 0.3);
  assert.ok(unit(s, 0)[0] > 0.4);
  assert.equal(s.move_unit(0, -18, 0, 0), 1);
  s.step(0);
  run(s, 0.45);
  assert.ok(unit(s, 0)[0] < 0);
  assert.equal(s.move_unit(0, -22, 0, 0), 1);
  run(s, 4.7);
  assert.ok(unit(s, 0)[0] < -21.8);
  assert.equal(fight(s)[3], 0);
  assert.ok(fight(s)[7] > 1, "the unselected ally keeps fighting");
});
test("a formation retreat covers unengaged members until a direct attack overrides it", async () => {
  const s = await setup();
  s.spawn_kind(3, 0, 0);
  s.spawn_enemy(9, 0);
  assert.equal(s.move_unit(0, -32, 0, 2), 1);
  run(s, 0.5);
  assert.ok(unit(s, 0)[0] < -2);
  assert.equal(fight(s)[3], 0);
  assert.equal(s.attack_enemy(0, 0), 1);
  run(s, 0.1);
  assert.equal(fight(s)[3], 1);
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
test("Defenders engage visible garrison reserves after stopping a raid", async () => {
  const s = await setup();
  s.enable_raids(0);
  run(s, 1);
  const [x, z] = enemies(s);
  s.spawn_kind(3, x - 8, z);
  s.spawn_kind(3, x - 9, z);
  const practice = s.spawn_enemy(x - 10, z);
  run(s, 15);
  const state = enemies(s);
  assert.equal(state[practice * 8 + 3], 0);
  assert.ok(
    state
      .slice(5 * 8, practice * 8)
      .some((hp, i) => i % 8 === 3 && hp < state[5 * 8 + i + 1]),
    "home troops also draw fire",
  );
  for (let i = 0; i < 5; i++)
    assert.equal(
      state[i * 8 + 3],
      state[i * 8 + 4],
      "troops take priority over town and workers",
    );
});
test("Melee closes on a ranged attacker beyond normal pursuit and can still withdraw", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_enemy_kind(3, 11, 0);
  run(s, 2.5);
  assert.ok(fight(s)[0] < 100);
  assert.ok(fight(s)[3] > 0);
  const shots = fight(s)[3];
  assert.equal(s.move_unit(0, -12, 0, 0), 1);
  run(s, 5);
  assert.ok(unit(s, 0)[0] < -11.8);
  assert.equal(fight(s)[3], shots);
});
test("Idle defenders hold through a lull, stop the next attacker and then return home", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn(0, 1.3);
  s.spawn_enemy_kind(3, 11, 0);
  for (let i = 0; i < 360 && (i === 0 || enemies(s)[3] > 0); i++)
    s.step(1 / 30);
  assert.equal(enemies(s)[3], 0);
  const x = unit(s, 0)[0];
  assert.ok(x > 7 && x < 12);
  run(s, 4);
  assert.ok(Math.abs(unit(s, 0)[0] - x) < 0.4);
  s.spawn_enemy(x + 1.5, 0);
  const shots = fight(s)[3];
  run(s, 1.5);
  assert.ok(fight(s)[3] > shots);
  run(s, 18);
  assert.ok(Math.abs(unit(s, 0)[0]) < 0.5);
});
test("A town takes a hit and calls idle soldiers across the district before a building falls", async () => {
  const s = await setup();
  s.add_starting_building(4, 0, 0, 0);
  for (let i = 0; i < 8; i++) s.spawn_kind(3, -80, i * 1.6 - 6);
  s.spawn_enemy(0, 6);
  run(s, 5);
  const hp = array(s, "building_health_ptr", 2)[0];
  assert.ok(hp > 0 && hp < 600);
  const x = Array.from({ length: 8 }, (_, id) => unit(s, id)[0]);
  assert.equal(x.filter((v) => v > -75).length, 2);
  run(s, 15);
  assert.equal(enemies(s)[3], 0);
  assert.ok(array(s, "building_health_ptr", 2)[0] > 0);
});
test("A breach draws only a nearby detachment and a player can pull a guard out", async () => {
  const s = await setup();
  s.dev_advance();
  s.dev_advance();
  s.restore_building(10, 0, 0, 0, 1, 0.005, 0);
  for (let i = 0; i < 8; i++) s.spawn_kind(3, -40, i * 1.5 - 6);
  s.spawn_enemy(0, 2);
  run(s, 14);
  assert.equal(array(s, "building_health_ptr", 2)[0], 0);
  const ids = Array.from({ length: 8 }, (_, i) => i);
  const guards = ids.filter((i) => Math.abs(unit(s, i)[0]) < 5);
  assert.equal(guards.length, 2);
  assert.equal(ids.filter((i) => unit(s, i)[0] < -39).length, 6);
  assert.equal(s.move_unit(guards[0], -21, 10, 0), 1);
  run(s, 7);
  assert.ok(Math.abs(unit(s, guards[0])[0] + 21) < 0.5);
  assert.ok(Math.abs(unit(s, guards[1])[0]) < 5);
  run(s, 32);
  assert.ok(unit(s, guards[1])[0] < -39);
});

test("The rival cannot skip metal deliveries to advance", async () => {
  const s = await setup();
  for (let i = 0; i < 4; i++) s.dev_advance();
  s.add_resource(0, 120, -4, 1.25, 3000);
  s.add_resource(1, 102, 20, 1.8, 3000);
  s.enable_raids(1);
  run(s, 360);
  assert.equal(rivalAge(s), 1);
  s.add_resource(2, 112, -30, 1.8, 900);
  run(s, 520);
  assert.equal(rivalAge(s), 2);
});
