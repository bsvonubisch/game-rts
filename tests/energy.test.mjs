import test from "node:test";
import assert from "node:assert/strict";
import { module } from "./support/battlefield.mjs";
const near = (a, b) =>
  assert.ok(Math.abs(a - b) < 0.002, "expected " + b + " got " + a);
function grid(age = 6, control = true) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let n = 0; n < age; n++) s.dev_advance();
  assert.equal(
    s.restore_technologies(
      2 ** 21 + 2 ** 26 + 2 ** 45 + (age === 6 && control ? 2 ** 37 : 0),
    ),
    1,
  );
  s.enable_raids(0);
  return s;
}
function advance(s, seconds = 1) {
  for (let i = 0; i < Math.round(30 * seconds); i++) s.step(1 / 30);
}
function put(s, k, x, z = 0) {
  const id = s.add_starting_building(k, x, z, 0, 0);
  assert.ok(id >= 0);
  return id;
}
test("Placement previews and the city use the same power demand", () => {
  const s = grid();
  const sites = [
    [15, 4],
    [17, 4],
    [18, 4],
    [22, 12],
    [26, 6],
    [28, 2],
    [32, 0],
    [33, 16],
    [34, 6],
    [35, 10],
    [36, 3],
    [37, 0],
  ];
  for (const [kind, mw] of sites) assert.equal(s.grid_demand(kind), mw);
  assert.equal(s.grid_demand(0), 0);
  assert.equal(s.grid_demand(29), 0);
});

test("Each sector shares exactly the supplied power and keeps its fallback service", () => {
  const s = grid();
  put(s, 32, 70);
  put(s, 22, 10);
  put(s, 33, -20, 35);
  put(s, 28, 40);
  put(s, 15, -40);
  put(s, 34, 10, 26);
  for (const mode of [0, 1, 2, 3, 0]) {
    assert.equal(s.grid_policy(mode), 1);
    advance(s);
    assert.equal(s.grid_info(14), mode);
    assert.equal(s.grid_info(1), 24);
    assert.equal(s.grid_info(2), 40);
    let consumed = 0;
    for (const [idx, demand] of [6, 28, 4, 2].entries()) {
      const share = s.grid_info([21, 22, 23, 19][idx]);
      assert.equal(s.grid_info(15 + idx), demand);
      if (!mode) near(share, 0.6);
      if (idx === mode && mode) near(share, Math.min(1, 24 / demand));
      consumed += share * demand;
    }
    near(consumed, 24);
    assert.ok(
      s.grid_info(7) >= 0.65 - 0.0001 && s.grid_info(8) >= 0.65 - 0.0001,
    );
    assert.equal(s.grid_info(20), 0);
  }
  assert.equal(s.grid_policy(4), 0);
  assert.equal(s.grid_policy(99999), 0);
});
test("A priority command changes an active order and even distribution restores the original rate", () => {
  const s = grid();
  put(s, 32, 60);
  const factory = put(s, 22, -12);
  put(s, 25, -36);
  put(s, 33, -18, 28);
  put(s, 15, 12);
  s.dev_grant_all();
  advance(s);
  assert.equal(s.train(factory, 13), 1);
  const progress = () =>
    new Float32Array(s.memory.buffer, s.training_ptr() + 28 * factory, 7)[1];
  function speed(mode) {
    const t = progress();
    assert.equal(s.grid_policy(mode), 1);
    advance(s, 1);
    return progress() - t;
  }
  const base = speed(0);
  assert.ok(speed(1) > base);
  assert.ok(speed(2) < base);
  near(speed(0), base);
});
test("Grid control boosts the chosen circuit at 48 oil, backs down at 12 and never boosts a blackout", () => {
  for (const research of [false, true]) {
    const s = grid(6, research);
    put(s, 37, 0);
    const plant = put(s, 32, 20);
    put(s, 15, 40);
    assert.equal(s.grid_policy(2), 1);
    advance(s, 75);
    assert.equal(s.grid_info(20), 0);
    advance(s, 10);
    near(s.grid_info(8), research ? 1.2 : 1);
    near(s.grid_info(4), research ? 0.8 : 0);
    if (research) {
      assert.ok(s.grid_info(0) < 48 && s.grid_info(0) > 12);
      advance(s, 180);
      assert.equal(s.grid_info(20), 0);
      assert.ok(s.grid_info(0) > 11.8 && s.grid_info(0) < 18);
    }
    assert.equal(s.demolish(plant), 1);
    advance(s);
    assert.equal(s.grid_info(20), 0);
    near(s.grid_info(8), 0.65);
  }
});
test("Express shipping takes 12 real lots, honors the reserve and settles once after a priority change", () => {
  const s = grid();
  const depot = put(s, 28, -10);
  put(s, 32, 20);
  put(s, 37, 40);
  advance(s, 90);
  assert.equal(s.grid_policy(3), 1);
  s.dev_grant(0, 660);
  s.dev_grant(1, 60);
  assert.equal(s.freight_order(depot, 0, 6, 300, 0), 1);
  advance(s, 5);
  assert.equal(s.freight_info(6), 12);
  assert.equal(s.stock(0), 300);
  assert.equal(s.freight_info(9), 15);
  s.grid_policy(0);
  advance(s, 20);
  assert.equal(s.stock(6), 48);
  advance(s, 60);
  assert.equal(s.stock(6), 48);
});
test("Coal-first steam preserves oil for the next age but cannot strand a train", () => {
  const s = grid(5);
  put(s, 28, 0);
  put(s, 37, 45);
  s.dev_grant(0, 820);
  s.dev_grant(1, 60);
  s.dev_grant(7, 2);
  assert.equal(s.grid_policy(1), 0);
  assert.equal(s.grid_policy(4), 1);
  advance(s, 20);
  assert.equal(s.freight_order(0, 0, 3, 300, 0), 1);
  advance(s, 6);
  assert.equal(s.freight_info(9), 24);
  assert.equal(s.stock(7), 0);
  assert.equal(s.grid_info(11), 0);
  advance(s, 60);
  assert.equal(s.freight_info(9), 20);
  assert.equal(s.grid_info(11), 8);
  s.dev_advance();
  advance(s);
  assert.equal(s.grid_info(14), 0);
});
