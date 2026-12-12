import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const wasm = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
const setup = (age = 0) => {
  const s = new WebAssembly.Instance(wasm).exports;
  s.init();
  for (let i = 0; i < age; i++) s.dev_advance();
  return s;
};
const run = (s, t) => {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
};
const floats = (s, fn, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[fn](), n));
const details = (s, id) =>
  floats(s, "details_ptr", s.unit_count() * 5).slice(id * 5, id * 5 + 5);
const stock = (s) => [0, 1, 2, 3].map((i) => s.stock(i));
const supply = (s) => {
  for (let i = 0; i < 4; i++) s.dev_grant(i, 1000);
};
const unlocked = (s) =>
  Array.from({ length: 13 }, (_, i) => i).filter((i) => s.unlocks() & (1 << i));
const pos = (s, id) =>
  floats(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 2);
const hp = (s, id) => floats(s, "unit_combat_ptr", s.unit_count() * 4)[4 * id];

test("a finished hall unlocks timber, research unlocks new producers only on completion", () => {
  const s = setup();
  supply(s);
  s.spawn_worker(0, 8);
  assert.deepEqual(unlocked(s), [0, 1, 2, 3, 4]);
  for (const kind of [5, 6, 7, 8, 9, 10, 11, 12]) {
    assert.equal(s.can_place(kind, 12, 12), 0);
    assert.ok(s.build(0, kind, 12, 12) < 0);
  }
  assert.deepEqual(stock(s), [1000, 1000, 1000, 1000]);
  assert.equal(s.build(0, 4, 0, 0), 0);
  run(s, 12);
  assert.equal(s.can_place(7, 12, 12), 0);
  run(s, 10);
  assert.equal(s.can_place(7, 12, 12), 1);
  assert.equal(s.advance_age(0), 1);
  run(s, 24);
  assert.equal(s.can_place(5, 12, 12), 0);
  run(s, 2);
  assert.deepEqual(unlocked(s), [0, 1, 2, 3, 4, 5, 6, 7, 9]);
  assert.equal(s.advance_age(0), 1);
  run(s, 39);
  assert.equal(s.can_place(10, 12, 12), 0);
  run(s, 2);
  assert.equal(unlocked(s).length, 13);
  assert.equal(s.advance_age(0), -4);
});

test("specialist producers, age metals, reservations, payment refunds and rally exits", () => {
  for (const [kind, b, age, price, seconds] of [
    [4, 2, 1, [25, 15, 15, 0], 10],
    [5, 9, 1, [40, 20, 15, 0], 12],
    [6, 6, 2, [65, 20, 0, 15], 14],
    [7, 12, 2, [100, 40, 0, 35], 18],
  ]) {
    const s = setup(age - 1);
    supply(s);
    s.add_starting_building(0, 25, 25, 0);
    assert.ok(s.dev_spawn(kind, -5, 0) < 0);
    s.dev_advance();
    const id = s.add_starting_building(b, 0, 0, 0);
    assert.equal(id, 1);
    assert.equal(s.train(0, kind), -2);
    assert.equal(s.set_rally(id, 0, 19), 1);
    assert.equal(s.train(id, kind), 1);
    assert.deepEqual(
      stock(s),
      price.map((n) => 1000 - n),
    );
    run(s, 1);
    if (age === 1) s.dev_advance();
    assert.equal(s.cancel_training(id), 1);
    assert.deepEqual(stock(s), [1000, 1000, 1000, 1000]);
    assert.equal(s.train(id, kind), 1);
    for (let i = 0; i < 7; i++) s.spawn(-35 + i * 2, -20);
    assert.equal(s.train(id, kind), -7);
    run(s, seconds - 1);
    assert.equal(s.unit_count(), 7);
    run(s, 10);
    assert.equal(details(s, 7)[0], kind);
    assert.ok(Math.hypot(pos(s, 7)[0], pos(s, 7)[1] - 19) < 1);
  }
});

test("healers tend one ally each, never stack, and can follow a ground unit", () => {
  const recover = (n) => {
    const s = setup(1);
    s.spawn_worker(0, 0);
    for (let i = 0; i < n; i++) s.spawn_kind(5, -3, i * 2 - 1);
    s.spawn_enemy_kind(3, 10, 0);
    run(s, 1.5);
    for (let i = 0; i < 6; i++) s.spawn_kind(3, 2, i * 1.6 - 4);
    run(s, 1);
    assert.ok(hp(s, 0) < 60);
    assert.equal(floats(s, "enemies_ptr", 8)[3], 0);
    const damaged = hp(s, 0);
    run(s, 8.5);
    assert.equal(
      new Uint8Array(s.memory.buffer, s.healing_ptr(), 1)[0],
      n ? 6 : 1,
    );
    return hp(s, 0) - damaged;
  };
  const normal = recover(0),
    one = recover(1),
    two = recover(2);
  assert.ok(one > normal + 2);
  assert.ok(Math.abs(two - one) < 0.05);
  const s = setup(1);
  s.spawn(0, 0);
  s.spawn_kind(5, -6, 0);
  assert.equal(s.assign_support(1, 0), 1);
  s.move_unit(0, 20, 0, 0);
  run(s, 9);
  assert.ok(Math.hypot(pos(s, 1)[0] - 20, pos(s, 1)[1]) < 5);
  s.stop_unit(1);
  s.step(0);
  assert.equal(details(s, 1)[4], -1);
});

test("a cart batches complete workplace loads and spends nothing from a yard in transit", () => {
  for (const kind of [7, 8]) {
    const s = setup(2);
    s.add_starting_building(1, -30, 0, 0);
    s.add_starting_building(kind, 20, 0, 0);
    if (kind === 8) {
      s.dev_grant(0, 180);
      s.dev_grant(1, 120);
      assert.equal(s.upgrade_mine(1), 2);
      assert.equal(s.upgrade_mine(1), 3);
    }
    for (let i = 0; i < 3; i++) {
      s.spawn_worker(18 + 2 * i, 5);
      assert.equal(s.assign_workplace(i, 1), i);
    }
    s.spawn_kind(6, 20, 8);
    s.spawn_kind(6, 30, 8);
    assert.equal(s.assign_support(3, 1), 1);
    assert.equal(s.assign_support(4, 1), 0);
    for (let i = 0; i < 30 * 30; i++) {
      s.step(1 / 30);
      if (details(s, 3)[2] > 0) break;
    }
    assert.equal(details(s, 3)[2], 30);
    assert.deepEqual(stock(s), [0, 0, 0, 0]);
    for (let i = 0; i < 15 * 30; i++) {
      s.step(1 / 30);
      if (!details(s, 3)[2]) break;
    }
    assert.deepEqual(stock(s), kind === 7 ? [30, 0, 0, 0] : [0, 12, 9, 9]);
    s.stop_unit(3);
    run(s, 35);
    assert.ok(stock(s)[kind === 7 ? 0 : 3] > (kind === 7 ? 30 : 9));
    assert.equal(s.buffered_loads(1), 0);
  }
});

test("a contiguous wall with an open friendly gate still blocks raiders", () => {
  const s = setup(2);
  supply(s);
  s.spawn_worker(0, 10);
  assert.equal(s.build(0, 10, -4, 0), 0);
  assert.equal(s.build(0, 11, 0, 0), 1);
  assert.equal(s.build(0, 10, 4, 0), 2);
  assert.equal(s.can_place(10, 2, 0), 0);
  s.assign_build(0, 1);
  run(s, 42);
  assert.equal(floats(s, "buildings_ptr", 12)[7], 1);
  const nav = new Uint8Array(
    s.memory.buffer,
    s.navigation_ptr(),
    GRID_SIZE * GRID_SIZE,
  );
  assert.equal(nav[centerCell * GRID_SIZE + centerCell], 0);
  assert.equal(nav[centerCell * GRID_SIZE + centerCell + 2], 1);
  s.spawn(0, 7);
  s.move_unit(1, 0, -8, 0);
  run(s, 5);
  assert.ok(pos(s, 1)[1] < -6);
  s.move_unit(1, -30, -24, 0);
  run(s, 10);
  s.spawn_enemy_kind(7, 0, -10);
  run(s, 4);
  assert.ok(floats(s, "building_health_ptr", 6)[2] < 450);
  assert.ok(floats(s, "enemies_ptr", 8)[1] < -2);
});
test("spearmen counter mounted raiders and rams attack only the enemy outpost", () => {
  const damage = (kind, enemy) => {
    const s = setup(1);
    s.spawn_kind(kind, 0, 0);
    s.spawn_enemy_kind(enemy, 0, 1.35);
    s.step(1 / 30);
    const state = floats(s, "enemies_ptr", 8);
    return state[4] - state[3];
  };
  assert.ok(damage(4, 2) > damage(0, 2) * 2);
  assert.ok(damage(4, 0) < damage(0, 0));
  const s = setup(2);
  s.spawn_kind(7, 0, -12);
  const target = s.spawn_enemy_kind(8, 0, 0);
  assert.equal(s.can_place(10, 0, 0), 0);
  assert.equal(s.attack_enemy(0, target), 1);
  run(s, 12);
  assert.equal(floats(s, "enemies_ptr", 8)[3], 0);
  assert.equal(s.can_place(10, 0, 0), 1);
  const foot = s.spawn_enemy_kind(0, 0, 1);
  assert.equal(s.attack_enemy(0, foot), 0);
  run(s, 2);
  assert.equal(floats(s, "enemies_ptr", 8)[3], 110);
});
test("wall drag previews run along either local axis with four units per section", async () => {
  const bundle = await build({
    entryPoints: ["src/game/walls.ts"],
    bundle: true,
    format: "esm",
    write: false,
  });
  const { wallLine } = await import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].text).toString("base64")
  );
  for (const [x, z] of [
    [12, 0],
    [0, -12],
    [-12, 0],
    [0, 12],
  ]) {
    const { points } = wallLine({ x: 0, z: 0 }, { x, z }, 0);
    assert.equal(points.length, 4);
    assert.ok(Math.hypot(points[3].x - x, points[3].z - z) < 0.001);
  }
});
