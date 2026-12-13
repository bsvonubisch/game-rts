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
