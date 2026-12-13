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
  for (const k of [16, 17])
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
  assert.equal(s.unlocks(), ((1 << 22) - 1) ^ (1 << 16));
  assert.equal(s.advance_age(hall), -4);
  s.dev_advance();
  assert.equal(s.advance_age(hall), -4);
  s.dev_advance();
  assert.equal(s.advance_age(hall), -5);
  assert.equal(s.dev_advance(), 0);
  assert.equal(s.cancel_training(yard), 1);
  assert.deepEqual(stock(s), [70, 80, 100, 90, 0]);
  assert.equal(s.train(yard, 3), -5);
  run(s, 9);
  assert.equal(s.unit_count(), 2);
  assert.equal(s.stock(4), 0);
});

test("Every trade pair needs a worker and a full lot. No overdraft or unrequested exchanges", () => {
  const lots = [20, 15, 10, 8, 5, 12, 4];
  const imports = [20, 15, 10, 6, 5, 9, 4];
  for (let from = 0; from < lots.length; from++)
    for (let to = 0; to < lots.length; to++) {
      const s = game();
      s.restore_technologies(1);
      const post = building(s, 16, 0, 0);
      s.dev_grant(from, lots[from]);
      assert.equal(s.set_trade(post, from, to), Number(from !== to));
      if (from === to) continue;
      run(s, 14);
      assert.equal(s.stock(to), 0);
      for (let i = 0; i < 3; i++) {
        s.spawn_worker(-2 + i * 2, 5);
        assert.equal(s.assign_workplace(i, post), i);
      }
      run(s, 11.9);
      assert.equal(s.stock(to), 0);
      run(s, 2);
      assert.equal(s.stock(from), 0);
      assert.equal(s.stock(to), imports[to]);
      assert.equal(s.set_trade(post, -1, -1), 1);
      s.dev_grant(from, lots[from]);
      run(s, 14);
      assert.equal(s.stock(from), lots[from]);
    }
});
test("Research requires staff, retains progress on switch and unlocks the selected benefits", () => {
  const s = game();
  grant(s);
  building(s, 0, -12, 0);
  const academy = building(s, 15, 0, 0),
    foundry = building(s, 12, 16, 0);
  assert.equal(s.train(academy, 10), -2);
  assert.equal(s.train(foundry, 11), -2);
  assert.equal(s.unlocks() & (1 << 16), 0);
  assert.equal(s.select_research(academy, 0), 1);
  run(s, 10);
  assert.equal(s.research_info(3), 0);
  assert.equal(s.train(academy, 12), 1);
  run(s, 13);
  assert.equal(s.research_info(2), 1);
  const work = s.research_info(3);
  assert.ok(work > 0);
  assert.equal(s.select_research(academy, 1), 1);
  assert.equal(s.edit_research(academy, 0, 0), 1);
  run(s, 181);
  assert.equal(s.research_info(3), work);
  assert.equal(s.train(academy, 10), 1);
  assert.equal(s.research_info(0), 2);
  for (const i of [0, 2, 3]) {
    assert.equal(s.select_research(academy, i), 1);
    run(s, 211);
  }
  assert.equal(s.research_info(0), 15);
  assert.ok(s.unlocks() & (1 << 16));
  assert.equal(s.train(foundry, 11), 1);
  assert.equal(s.select_research(academy, 3), 0);
});
test("Sulfur stays raw until a staffed powder mill finishes a batch", () => {
  const s = game(3);
  building(s, 1, -10, 0);
  s.spawn_worker(0, 5);
  assert.equal(s.add_resource(4, 4, 0, 1.8, 10), 0);
  assert.equal(s.gather(0, 0), 0);
  assert.ok(s.work_nearest(0, 6) < 0);
  s.dev_advance();
  assert.ok(s.work_nearest(0, 6) > 0);
  run(s, 20);
  assert.equal(s.stock(5), 10);
  assert.equal(s.stock(4), 0);
  const mill = building(s, 17, 12, 10);
  run(s, 12);
  assert.equal(s.stock(4), 0);
  for (let i = 0; i < 3; i++) {
    s.spawn_worker(10 + 2 * i, 15);
    assert.equal(s.assign_workplace(i + 1, mill), i + 1);
  }
  run(s, 9);
  assert.equal(s.stock(4), 0);
  run(s, 15);
  assert.equal(s.stock(4), 5);
  assert.equal(s.stock(5), 0);
  s.dev_grant(5, 30);
  run(s, 12);
  assert.equal(s.stock(4), 20);
  assert.equal(s.stock(5), 0);
});
test("Four mine levels add one worker and ore at a time. Existing loads keep their contents", () => {
  const s = game(2);
  building(s, 1, -10, 0);
  const mine = building(s, 8, 4, 0);
  for (let i = 0; i < 4; i++) s.spawn_worker(i * 2, 6);
  assert.equal(s.assign_workplace(0, mine), 0);
  assert.equal(s.assign_workplace(1, mine), -2);
  assert.equal(s.upgrade_mine(mine), -4);
  grant(s);
  for (let i = 0; i < 600; i++) {
    s.step(1 / 30);
    if (read(s, "details", 5)[2] === 10) break;
  }
  assert.equal(read(s, "details", 5)[3], 5);
  assert.equal(s.upgrade_mine(mine), 2);
  assert.equal(s.assign_workplace(1, mine), 1);
  assert.equal(s.assign_workplace(2, mine), -2);
  assert.equal(s.upgrade_mine(mine), 3);
  assert.equal(s.assign_workplace(2, mine), 2);
  assert.equal(s.assign_workplace(3, mine), -2);
  assert.equal(s.upgrade_mine(mine), -3);
  run(s, 6);
  assert.deepEqual(stock(s), [820, 890, 1000, 1000, 0]);
  s.dev_advance();
  s.dev_advance();
  assert.equal(s.upgrade_mine(mine), 4);
  assert.equal(s.assign_workplace(3, mine), 3);
  assert.equal(s.upgrade_mine(mine), -3);
  run(s, 18);
  assert.ok(s.stock(5) >= 12);
  assert.equal(s.stock(4), 0);
  assert.ok(s.stock(1) > 770 && s.stock(2) > 1000 && s.stock(3) > 940);
});
test("Each Age V recruit reserves housing, uses the right producer and refunds its original price", () => {
  for (const [type, site, cost, seconds] of [
    [11, 12, [140, 70, 0, 65, 20], 26],
    [10, 15, [45, 20, 0, 20, 0], 12],
    [12, 15, [40, 15, 0, 10, 0], 10],
    [3, 2, [30, 20, 0, 10, 5], 8],
  ]) {
    const s = game();
    s.restore_technologies(15);
    const id = building(s, site, 0, 0);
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
test("Smelters refine only supplied iron, with three workers sharing a stockpile", () => {
  const earlier = game(3);
  assert.equal(earlier.dev_grant(6, 5), 0);
  assert.equal(earlier.can_place(18, 0, 0), 0);
  for (const knowledge of [0, 1 << 20]) {
    const s = game();
    s.restore_technologies(knowledge);
    const b = building(s, 18, 0, 0);
    assert.ok(b >= 0);
    for (let i = 0; i < 3; i++) {
      s.spawn_worker(-2 + i * 2, 5);
      assert.equal(s.assign_workplace(i, b), i);
    }
    s.dev_grant(3, 29);
    run(s, 9);
    assert.equal(s.stock(6), knowledge ? 10 : 0);
    run(s, 5);
    assert.equal(s.stock(6), 10);
    assert.equal(s.stock(3), 9);
    assert.equal(s.stock(4), 0);
  }
});
test("no refining cycle can buy back its entire input, even through an intermediary", () => {
  // Every export buys one import lot. Even the most efficient process must
  // return less than one export lot for each imported lot of raw material.
  for (const [raw, goods, yieldPerTen, lot] of [
    [5, 4, 5, 5],
    [3, 6, 6.5, 4],
  ]) {
    const s = game();
    s.restore_technologies(1);
    const post = building(s, 16, 0, 0);
    s.spawn_worker(0, 5);
    s.assign_workplace(0, post);
    s.dev_grant(0, 20);
    s.set_trade(post, 0, raw);
    run(s, 18);
    assert.ok(s.stock(raw) > 0);
    assert.ok((s.stock(raw) * yieldPerTen) / 10 < lot, "refined good " + goods);
  }
});
test("Three trades can run at one post and be stopped independently", () => {
  const s = game();
  s.restore_technologies(1 | (1 << 19));
  const site = building(s, 16, 0, 0);
  const routes = [
    [0, 1],
    [2, 4],
    [3, 6],
  ];
  for (const [i, [from, to]] of routes.entries()) {
    s.dev_grant(from, [40, 20, 16][i]);
    assert.equal(s.set_trade_route(site, i, from, to), 1);
    s.spawn_worker(-2 + i * 2, 5);
    assert.equal(s.assign_workplace(i, site), i);
  }
  assert.equal(s.set_trade_route(site, 3, 1, 3), 0);
  assert.equal(s.set_trade_route(site, 2, 0, 1), 0);
  run(s, 10);
  assert.deepEqual([s.stock(1), s.stock(4), s.stock(6)], [15, 5, 4]);
  assert.equal(s.set_trade_route(site, 1, -1, -1), 1);
  run(s, 12);
  assert.deepEqual([s.stock(1), s.stock(4), s.stock(6)], [30, 5, 8]);
  assert.equal(s.stock(2), 10);
});
test("Industrial advancement requires refined metal and takes two minutes", () => {
  const s = game(),
    hall = building(s, 4, 0, 0);
  [1500, 1200, 400, 600, 25, 30, 199].forEach((v, i) => s.dev_grant(i, v));
  assert.equal(s.advance_age(hall), -4);
  s.dev_grant(6, 1);
  assert.equal(s.advance_age(hall), 1);
  assert.equal(s.stock(6), 0);
  assert.equal(s.stock(4), 25);
  assert.equal(s.stock(5), 30);
  run(s, 119);
  assert.equal(s.age(), 4);
  run(s, 1.1);
  assert.equal(s.age(), 5);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 6);
});
test("Decoration prices and ages are enforced at placement, including the bronze casting", () => {
  const s = game(0);
  const worker = s.spawn_worker(0, 4);
  for (const kind of [19, 20, 21]) assert.equal(s.can_place(kind, 0, 0), 0);
  s.dev_advance();
  for (const kind of [19, 20, 21]) assert.equal(s.can_place(kind, 0, 0), 1);
  s.dev_grant(1, 20);
  s.dev_grant(2, 29);
  assert.equal(s.build(worker, 20, 0, 0), -3);
  assert.equal(s.stock(1), 20);
  s.dev_grant(2, 1);
  assert.equal(s.build(worker, 20, 0, 0), 0);
  run(s, 8);
  assert.equal(read(s, "buildings", 4)[3], 1);
  assert.deepEqual(stock(s), [0, 0, 0, 0, 0]);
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
