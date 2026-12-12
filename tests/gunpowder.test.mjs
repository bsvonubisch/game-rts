import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const compiled = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
function game(age = 4) {
  const s = new WebAssembly.Instance(compiled).exports;
  s.init();
  for (let i = 0; i < age; i++) assert.equal(s.dev_advance(), 1);
  return s;
}
const run = (s, t) => {
  for (let i = 0; i < Math.round(t * 30); i++) s.step(1 / 30);
};
const stock = (s) => [0, 1, 2, 3, 4].map((i) => s.stock(i));
const grant = (s, amount = 1000) =>
  [0, 1, 2, 3, 4].forEach((i) => s.dev_grant(i, amount));
const read = (s, key, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[key + "_ptr"](), n));
const building = (s, k, x, z) => s.add_starting_building(k, x, z, 0);

test("Gunpowder research gates sites and stock, refunds on demolition and preserves a paid queue", () => {
  const s = game(3);
  assert.equal(s.dev_grant(4, 40), 0);
  for (const k of [15, 16])
    assert.ok(s.restore_building(k, 15, 0, 0, 1, 1) < 0);
  for (const k of [10, 11]) assert.ok(s.dev_spawn(k, -10, 0) < 0);
  const old = building(s, 4, 0, 0);
  const cost = [1000, 800, 250, 400];
  cost.forEach((v, i) => {
    assert.equal(s.advance_age(old), -4);
    s.dev_grant(i, v);
  });
  assert.equal(s.advance_age(old), 1);
  assert.deepEqual(stock(s), [0, 0, 0, 0, 0]);
  run(s, 10);
  assert.equal(s.demolish(old), 1);
  assert.deepEqual(stock(s), [...cost, 0]);
  const hall = building(s, 4, 0, 0);
  const yard = building(s, 2, 12, 0);
  building(s, 0, -12, 0);
  s.spawn_kind(3, -5, 9);
  assert.equal(s.advance_age(hall), 1);
  grant(s, 100);
  run(s, 74.9);
  assert.equal(s.age(), 3);
  assert.equal(s.train(yard, 3), 1);
  assert.equal(s.train(yard, 3), 1);
  run(s, 0.2);
  assert.equal(s.age(), 4);
  assert.equal(s.unlocks(), (1 << 17) - 1);
  assert.equal(s.advance_age(hall), -5);
  assert.equal(s.dev_advance(), 0);
  assert.equal(s.cancel_training(yard), 1);
  assert.deepEqual(stock(s), [70, 80, 100, 90, 0]);
  assert.equal(s.train(yard, 3), -5);
  run(s, 9);
  assert.equal(s.unit_count(), 2);
  assert.equal(s.stock(4), 0);
});

test("Trading posts debit each full lot exactly once, pause for bronze and reserve space, then resume", () => {
  const s = game(),
    post = building(s, 16, 0, 0);
  building(s, 0, -15, 0);
  const yard = building(s, 2, 15, 0);
  s.dev_grant(2, 5);
  run(s, 15);
  assert.equal(s.stock(4), 0);
  for (let i = 0; i < 3; i++) {
    s.spawn_worker((i - 1) * 2, 5);
    assert.equal(s.assign_workplace(i, post), i);
  }
  run(s, 11.9);
  assert.equal(s.stock(4), 0);
  run(s, 3);
  assert.deepEqual(stock(s), [0, 0, 0, 0, 10]);
  s.dev_grant(2, 80);
  run(s, 35);
  assert.deepEqual(stock(s), [0, 0, 55, 0, 60]);
  for (const k of [0, 1, 3]) s.dev_grant(k, 100);
  assert.equal(s.train(yard, 3), 1);
  run(s, 15);
  assert.equal(s.stock(4), 55, "a partial lot would exceed 60");
  assert.equal(s.train(yard, 3), 1);
  run(s, 15);
  assert.equal(s.stock(4), 60);
  assert.equal(s.stock(2), 50);
  assert.equal(s.demolish(post), 1);
  run(s, 0.1);
  assert.deepEqual(
    [0, 5, 10].map((i) => read(s, "details", 15)[i + 1]),
    [0, 0, 0],
  );
});

test("Each Age V recruit reserves housing, uses the right producer and refunds its original price", () => {
  for (const [type, site, cost, seconds] of [
    [11, 12, [140, 70, 0, 65, 20], 26],
    [10, 15, [45, 20, 0, 20, 0], 12],
    [3, 2, [30, 20, 0, 10, 5], 8],
  ]) {
    const s = game(),
      id = building(s, site, 0, 0);
    for (const k of [0, 1, 2, 3]) s.dev_grant(k, 1000);
    if (cost[4]) assert.equal(s.train(id, type), -5);
    s.dev_grant(4, 1000);
    assert.equal(s.train(id, type), -7);
    const house = building(s, 0, -16, 0);
    assert.equal(s.train(house, type), -2);
    assert.equal(s.train(id, type), 1);
    assert.deepEqual(
      stock(s),
      cost.map((v) => 1000 - v),
    );
    assert.equal(s.cancel_training(id), 1);
    assert.deepEqual(stock(s), [1000, 1000, 1000, 1000, 1000]);
    assert.equal(s.train(id, type), 1);
    run(s, seconds - 0.1);
    assert.equal(s.unit_count(), 0);
    run(s, 0.3);
    assert.equal(read(s, "details", 5)[0], type);
    assert.equal(s.train(id, type), 1);
    assert.equal(s.demolish(id), 1);
    assert.deepEqual(
      stock(s),
      cost.map((v) => 1000 - v),
    );
  }
});

test("Engineers automatically repair nearby damage and accept direct repair orders", () => {
  for (const [kind, hpRate] of [
    [0, 24],
    [5, 36],
  ]) {
    const s = game(),
      id = s.restore_building(kind, 0, 0, 0, 1, 0.2);
    assert.ok(id >= 0);
    s.spawn_kind(10, 0, 5);
    if (kind === 5) assert.equal(s.assign_repair(0, id), 1);
    run(s, 2);
    assert.equal(read(s, "details", 5)[1], 9);
    const before = read(s, "building_health", 2)[0];
    run(s, 1);
    assert.ok(
      Math.abs(read(s, "building_health", 2)[0] - before - hpRate) < 0.01,
    );
    run(s, 13);
    const [health, max] = read(s, "building_health", 2);
    assert.equal(health, max);
  }
});

test("Musketeer upgrades reach beyond crossbows and cannons engage distant rival sites", () => {
  for (const [kind, range, target, damage] of [
    [3, 15, 2, 30],
    [11, 22, 8, 145],
  ]) {
    const s = game();
    s.spawn_kind(kind, 0, 0);
    s.spawn_enemy_kind(target, range, 0);
    s.step(0);
    const start = read(s, "enemies", 8)[3];
    run(s, 0.1);
    assert.equal(read(s, "enemies", 8)[3], start - damage);
  }
});
