import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const compiled = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
function game(age = 3) {
  const s = new WebAssembly.Instance(compiled).exports;
  s.init();
  for (let i = 0; i < age; i++) assert.equal(s.dev_advance(), 1);
  return s;
}
const run = (s, t) => {
  for (let i = 0; i < Math.round(t * 30); i++) s.step(1 / 30);
};
const stock = (s) => [0, 1, 2, 3].map((i) => s.stock(i));
const grant = (s, amount = 1000) =>
  [0, 1, 2, 3].forEach((i) => s.dev_grant(i, amount));
const read = (s, key, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[key + "_ptr"](), n));
const building = (s, k, x, z) => s.add_starting_building(k, x, z, 0);
test("paid Medieval research checks all four resources, refunds, pauses and upgrades in place", () => {
  const s = game(2),
    hall = building(s, 4, 0, 0);
  const prices = [750, 600, 200, 300];
  prices.forEach((v, i) => {
    assert.equal(s.advance_age(hall), -4);
    s.dev_grant(i, v);
  });
  assert.equal(s.advance_age(hall), 1);
  assert.deepEqual(stock(s), [0, 0, 0, 0]);
  run(s, 22);
  const p = s.age_progress();
  s.step(0);
  assert.equal(s.age_progress(), p);
  assert.equal(s.demolish(hall), 1);
  assert.deepEqual(stock(s), prices);
  const h = building(s, 4, 0, 0);
  assert.equal(s.advance_age(h), 1);
  s.spawn_kind(4, 8, 8);
  run(s, 59.9);
  for (const k of [13, 14]) assert.equal(s.can_place(k, -20, 12), 0);
  assert.equal(s.age(), 2);
  const before = read(s, "state", 4).slice(0, 2);
  run(s, 0.2);
  assert.equal(s.age(), 3);
  assert.equal(s.unit_count(), 1);
  assert.deepEqual(read(s, "state", 4).slice(0, 2), before);
  assert.equal(read(s, "details", 5)[0], 4);
  assert.equal(s.unlocks(), ((1 << 16) - 1) | (7 << 19));
  assert.equal(
    s.advance_age(h),
    -4,
    "Gunpowder research still requires payment",
  );
  assert.equal(s.dev_advance(), 1);
});
test("knights and trebuchets require Medieval producers, payment and housing", () => {
  for (const [kind, producer, cost, time] of [
    [8, 13, [60, 35, 0, 45], 18],
    [9, 12, [150, 80, 0, 50], 24],
  ]) {
    const s = game(2);
    grant(s);
    building(s, 0, -15, 0);
    assert.ok(s.dev_spawn(kind, -5, 0) < 0);
    assert.ok(s.restore_building(13, 0, 0, 0, 1, 1) < 0);
    assert.ok(s.restore_building(14, 0, 0, 0, 1, 1) < 0);
    s.dev_advance();
    const b = building(s, producer, 0, 0);
    assert.equal(s.train(0, kind), -2);
    assert.equal(s.set_rally(b, 0, 18), 1);
    assert.equal(s.train(b, kind), 1);
    assert.deepEqual(
      stock(s),
      cost.map((v) => 1000 - v),
    );
    assert.equal(s.cancel_training(b), 1);
    assert.deepEqual(stock(s), [1000, 1000, 1000, 1000]);
    assert.equal(s.train(b, kind), 1);
    run(s, time - 0.1);
    assert.equal(s.unit_count(), 0);
    run(s, 9);
    assert.equal(read(s, "details", 5)[0], kind);
    assert.ok(read(s, "state", 4)[1] > 16);
    for (let i = 0; i < 7; i++) s.spawn(-40 + i * 2, 0);
    assert.equal(s.train(b, kind), -7);
  }
});
test("a keep trains while garrisoned and moves its guards safely", () => {
  const s = game();
  grant(s);
  building(s, 0, -16, 0);
  const keep = building(s, 13, 0, 0);
  for (let i = 0; i < 4; i++) {
    s.spawn_kind(3, -3 + i * 2, 8);
    assert.equal(s.garrison_unit(i, keep), 1);
  }
  run(s, 5);
  const crew = () =>
    read(s, "garrison", 8).filter((v, i) => i % 2 === 1 && v === 1).length;
  assert.equal(crew(), 4);
  assert.equal(s.train(keep, 8), 1);
  assert.equal(s.relocate_building(keep, 15, 0, 0), 1);
  run(s, 20);
  assert.equal(crew(), 4);
  assert.equal(s.unit_count(), 5);
  assert.equal(s.demolish(keep), 1);
  s.step(0);
  assert.equal(crew(), 0);
});
test("sawyers accelerate nearby lodges only while staffed, preserve ten-wood deliveries and never create timber alone", () => {
  const s = game();
  building(s, 1, 0, -18);
  const lodge = building(s, 7, 0, 0),
    mill = building(s, 14, 12, 0);
  for (let i = 0; i < 3; i++) {
    s.spawn_worker(10 + i * 2, 6);
    assert.ok(s.assign_workplace(i, mill) >= 0);
  }
  run(s, 25);
  assert.equal(s.sawyers(lodge), 3);
  assert.equal(stock(s)[0], 0);
  s.spawn_kind(6, 0, 9);
  assert.equal(s.assign_support(3, mill), 0);
  s.spawn_worker(0, 5);
  assert.ok(s.assign_workplace(4, lodge) >= 0);
  run(s, 8.5);
  assert.equal(read(s, "details", 25)[22], 10);
  run(s, 6);
  assert.equal(stock(s)[0], 10);
  assert.equal(s.relocate_building(mill, 34, 0, 0), 1);
  run(s, 8);
  assert.equal(s.sawyers(lodge), 0);
  s.relocate_building(mill, 12, 0, 0);
  run(s, 9);
  assert.equal(s.sawyers(lodge), 3);
  s.stop_unit(1);
  run(s, 1);
  assert.equal(s.sawyers(lodge), 2);
  s.demolish(mill);
  run(s, 1);
  assert.equal(s.sawyers(lodge), 0);
});
test("trebuchets can engage outposts from a distance and leave moving raiders to the army", () => {
  const s = game();
  s.spawn_kind(9, -19, 0);
  const outpost = s.spawn_enemy_kind(8, 0, 0);
  assert.equal(s.attack_enemy(0, outpost), 1);
  run(s, 13);
  assert.equal(read(s, "enemies", 8)[3], 0);
  assert.ok(read(s, "state", 4)[0] < -18);
  assert.equal(s.attack_enemy(0, s.spawn_enemy_kind(0, 3, 2)), 0);
});
test("Medieval pikemen gain reach and knights retain their own health and speed", () => {
  const s = game();
  s.spawn_kind(4, 0, 0);
  s.spawn_enemy_kind(2, 2.1, 0);
  s.step(1 / 30);
  assert.equal(read(s, "enemies", 8)[3], 135 - 48);
  s.spawn_kind(8, 12, 20);
  s.spawn_kind(2, 12, 26);
  s.move_unit(1, 35, 20, 0);
  s.move_unit(2, 35, 26, 0);
  run(s, 1);
  const pos = read(s, "state", 12),
    hp = read(s, "unit_combat", 12);
  assert.ok(pos[4] < pos[8]);
  assert.ok(hp[5] > hp[9]);
});
