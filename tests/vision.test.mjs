import { GRID_SIZE, cellIndex } from "./support/map.mjs";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";

const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
function valley() {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  const sight = (x, z) =>
    new Uint8Array(s.memory.buffer, s.vision_ptr(), GRID_SIZE ** 2)[
      cellIndex(x, z)
    ];
  const walk = (id, x, z) => {
    assert.equal(s.move_unit(id, x, z, 0), 1);
    for (let i = 0; i < 600; i++) s.step(1 / 30);
  };
  return { s, sight, walk };
}

test("Industrial radar requires completion, survives upgrades, and fades to explored ground after the last station is lost", () => {
  const { s, sight } = valley();
  s.set_fog(1);
  for (let i = 0; i < 4; i++) s.dev_advance();
  assert.equal(s.restore_building(34, 0, 0, 0, 1, 1), -1);
  s.dev_advance();
  const unfinished = s.restore_building(34, 0, 0, 0, 0.5, 1);
  assert.ok(unfinished >= 0);
  s.step(0);
  assert.equal(sight(90, -90), 0);
  const first = s.restore_building(34, 20, 0, 0, 1, 1);
  assert.ok(first >= 0);
  s.step(0);
  assert.ok(
    new Uint8Array(s.memory.buffer, s.vision_ptr(), GRID_SIZE ** 2).every(
      (v) => v === 2,
    ),
  );
  s.dev_advance();
  const backup = s.restore_building(34, -20, 0, 0, 1, 1);
  assert.equal(s.demolish(first), 1);
  s.step(0);
  assert.equal(sight(-90, 90), 2);
  assert.equal(s.demolish(backup), 1);
  s.step(0);
  assert.equal(sight(90, -90), 1);
});
test("Only a Modern airport can launch strike drones, including across impassable terrain", () => {
  const { s, sight } = valley();
  for (let i = 0; i < 5; i++) s.dev_advance();
  s.add_starting_building(0, -40, -20, 0);
  assert.equal(s.dev_spawn(18, 0, 0), -1);
  assert.equal(s.restore_building(33, -40, 0, 0, 1, 1), -1);
  s.dev_advance();
  s.add_starting_building(32, -80, -80, 0);
  const airport = s.add_starting_building(33, -40, 0, 0);
  const campus = s.add_starting_building(15, -40, 20, 0);
  s.dev_grant_all();
  for (let z = 0; z < GRID_SIZE; z++) s.set_blocked(GRID_SIZE / 2, z, 1);
  s.set_fog(1);
  assert.equal(sight(83, 0), 0);
  assert.equal(s.train(campus, 18), -2);
  assert.equal(s.set_rally(airport, 1, 0), 1);
  assert.equal(s.set_rally(airport, 40, 0), 1);
  assert.equal(s.train(airport, 18), 1);
  for (let i = 0; i < 660; i++) s.step(1 / 30);
  assert.equal(s.unit_count(), 1);
  assert.equal(sight(83, 0), 2);
  assert.equal(sight(92, 0), 0);
  const pos = () =>
    Array.from(new Float32Array(s.memory.buffer, s.state_ptr(), 2));
  const arrived = (x, z) => Math.hypot(pos()[0] - x, pos()[1] - z) < 0.06;
  assert.ok(arrived(40, 0));
  const enemy = s.spawn_enemy_kind(0, 40, 3);
  assert.equal(s.attack_enemy(0, enemy), 1);
  assert.equal(s.move_unit(0, 1, 0, 0), 1);
  assert.equal(s.move_unit(0, -40, 20, 1), 1);
  assert.equal(s.refresh_routes(), 8);
  for (let i = 0; i < 225; i++) s.step(1 / 30);
  assert.ok(arrived(-40, 20));
  assert.equal(sight(83, 0), 1);
});
test("Runway ends respect minerals, terrain and building clearances at every angle", () => {
  for (const a of [0, Math.PI / 2, Math.PI / 4]) {
    const x = 14 * Math.cos(a),
      z = -14 * Math.sin(a);
    for (const blocker of ["mineral", "water", "building"]) {
      const { s } = valley();
      for (let i = 0; i < 6; i++) s.dev_advance();
      s.dev_grant_all();
      const place = () => s.can_place_rotated(33, 0, 0, a, 0);
      assert.equal(place(), 1);
      if (blocker === "mineral") s.add_resource(1, x, z, 1.5, 300);
      else if (blocker === "water") {
        const cell = cellIndex(x, z);
        s.set_blocked(cell % GRID_SIZE, Math.floor(cell / GRID_SIZE), 1);
      } else s.add_starting_building(0, x, z, 0);
      assert.equal(place(), 0, blocker + " at " + a);
    }
  }
});
test("Airport launch pads rotate, reserve airspace and separate incoming drones", () => {
  const { s } = valley();
  for (let i = 0; i < 6; i++) s.dev_advance();
  s.dev_grant_all();
  s.add_starting_building(0, 0, -44, 0);
  s.add_starting_building(32, -80, -80, 0);
  const airport = s.add_starting_building(33, 0, 0, Math.PI / 2);
  assert.equal(s.can_place(0, 10, 0), 0);
  assert.equal(s.can_place(0, 16, 0), 1);
  assert.equal(s.can_place(0, 0, 14), 0);
  assert.equal(s.can_place(0, 0, 22), 1);
  assert.equal(s.train(airport, 18), 1);
  for (let i = 0; i < 480; i++) s.step(1 / 30);
  const state = () =>
    new Float32Array(s.memory.buffer, s.state_ptr(), s.unit_count() * 4);
  assert.ok(Math.hypot(state()[0] - 3, state()[1] - 2) < 0.01);
  assert.equal(s.set_rally(airport, 60, 10), 1);
  assert.equal(s.train(airport, 18), 1);
  assert.equal(s.train(airport, 18), 1);
  for (let i = 0; i < 1200; i++) s.step(1 / 30);
  const p = state();
  assert.equal(s.unit_count(), 3);
  assert.ok(Math.hypot(p[4] - 60, p[5] - 10) < 0.06);
  assert.ok(Math.hypot(p[8] - 60, p[9] - 10) < 5);
  assert.ok(Math.hypot(p[8] - p[4], p[9] - p[5]) > 3.7);
});
test("An existing scout gains drone sight at Modern without an extra housing slot", () => {
  const { s, sight } = valley();
  for (let i = 0; i < 5; i++) s.dev_advance();
  s.spawn_kind(17, 0, 0);
  s.set_fog(1);
  assert.equal(sight(30, 0), 2);
  assert.equal(sight(38, 0), 0);
  s.dev_advance();
  s.step(0);
  assert.equal(s.unit_count(), 1);
  assert.equal(sight(38, 0), 2);
  assert.equal(sight(45, 0), 0);
});
test("exploration follows units, remembers ground and resets independently of the dev reveal", () => {
  const { s, sight, walk } = valley();
  const id = s.spawn(0, 0);
  s.set_fog(1);
  assert.equal(sight(0, 0), 2);
  assert.equal(sight(50, 0), 0);
  assert.equal(s.can_place(0, 50, 0), 0);
  walk(id, 50, 0);
  assert.equal(sight(0, 0), 1);
  assert.equal(sight(50, 0), 2);
  assert.equal(s.can_place(0, 0, 0), 1);
  s.set_fog(0);
  assert.equal(s.can_place(0, -70, 0), 1);
  s.set_fog(1);
  assert.equal(sight(-70, 0), 0);
  assert.equal(s.can_place(0, -70, 0), 0);
  s.init();
  s.set_fog(1);
  assert.equal(sight(0, 0), 0);
  assert.equal(sight(50, 0), 0);
});

test("hidden targets and uncharted resources cannot be selected by direct or nearest orders", () => {
  const { s, walk, sight } = valley();
  s.add_starting_building(1, -10, 0, 0);
  const wood = s.add_resource(0, 57, 0, 1.25, 300);
  const worker = s.spawn_worker(0, 0);
  const soldier = s.spawn(2, 0);
  s.set_fog(1);
  assert.equal(s.gather(worker, wood), 0);
  assert.equal(s.work_nearest(worker, 1), -2);
  walk(soldier, 45, 0);
  assert.equal(sight(57, 0), 2);
  walk(soldier, 2, 0);
  assert.equal(sight(57, 0), 1);
  assert.equal(s.gather(worker, wood), 1);
  const enemy = s.spawn_enemy(57, 4);
  assert.ok(enemy >= 0);
  assert.equal(s.attack_enemy(soldier, enemy), 0);
  const scout = s.spawn(48, 4);
  s.step(0);
  assert.equal(s.attack_enemy(soldier, enemy), 1);
  assert.equal(s.attack_enemy(scout, enemy), 1);
});

test("a completed tower reveals its surroundings until removed", () => {
  const { s, sight } = valley();
  s.dev_advance();
  const tower = s.add_starting_building(5, 70, 80, 0);
  assert.ok(tower >= 0);
  s.set_fog(1);
  assert.equal(sight(90, 80), 2);
  assert.equal(s.demolish(tower), 1);
  s.step(0);
  assert.equal(sight(90, 80), 1);
});
