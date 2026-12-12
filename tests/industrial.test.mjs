import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const compiled = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
const game = (tech = 2 ** 37 - 1, age = 5) => {
  const s = new WebAssembly.Instance(compiled).exports;
  s.init();
  for (let i = 0; i < age; i++) s.dev_advance();
  assert.equal(s.restore_technologies(tech), 1);
  return s;
};
const run = (s, t) => {
  for (let i = 0; i < Math.round(30 * t); i++) s.step(1 / 30);
};
const building = (s, k, x = 0, z = 0) => s.add_starting_building(k, x, z, 0);
const staff = (s, site, n, x = 0, z = 5) => {
  for (let i = 0; i < n; i++)
    assert.ok(
      s.assign_workplace(s.spawn_worker(x + i * 1.6 - 2, z), site) >= 0,
    );
};
const fund = (s) => {
  for (let i = 0; i < 8; i++) s.dev_grant(i, 2000);
};
test("Surface coal stays locked until Industrial and is delivered as coal", () => {
  const s = game(0, 4);
  building(s, 1, -10, 0);
  const node = s.add_resource(5, 2, 0, 1.3, 40);
  const worker = s.spawn_worker(2, 2);
  assert.equal(s.gather(worker, node), 0);
  assert.equal(s.dev_grant(7, 50), 0);
  s.dev_advance();
  assert.equal(s.gather(worker, node), 1);
  run(s, 32);
  assert.ok(s.stock(7) > 0);
  assert.equal(s.stock(1), 0);
});
test("Coal mine and level five mine both deliver coal with four slots", () => {
  for (const k of [8, 23]) {
    const s = game();
    const site = building(s, k);
    building(s, 1, -12, 0);
    if (k === 8) {
      fund(s);
      for (let i = 2; i <= 5; i++) assert.equal(s.upgrade_mine(site), i);
      assert.equal(s.upgrade_mine(site), -2);
    }
    const coal = s.stock(7);
    staff(s, site, 4);
    assert.equal(s.assign_workplace(s.spawn_worker(4, 5), site), -2);
    run(s, 32);
    assert.ok(s.stock(7) > coal);
    assert.equal(s.stock(5) > coal, k === 8);
  }
});
test("Steam power gates factories and only complete batches debit fuel", () => {
  assert.equal(game(0).unlocks() & (1 << 22), 0);
  const s = game(2 ** 21);
  assert.ok(s.unlocks() & (1 << 22));
  const b = building(s, 22);
  staff(s, b, 4);
  s.dev_grant(7, 20);
  run(s, 12);
  assert.equal(s.stock(7), 20);
  s.dev_grant(3, 10);
  run(s, 11);
  assert.equal(s.stock(7), 18);
  assert.equal(s.stock(6), 8);
  assert.equal(s.stock(3), 0);
});
test("Coal can be imported and exported including the last trade pair", () => {
  const s = game();
  const post = building(s, 16);
  staff(s, post, 1);
  s.dev_grant(7, 12);
  assert.equal(s.set_trade(post, 7, 6), 1);
  run(s, 16);
  assert.equal(s.stock(6), 4);
  assert.equal(s.set_trade(post, 6, 7), 1);
  run(s, 16);
  assert.equal(s.stock(7), 12);
});
