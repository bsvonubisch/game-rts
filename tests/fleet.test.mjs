import test from "node:test";
import assert from "node:assert/strict";
import { world, read, module } from "./support/battlefield.mjs";
import { coastal } from "./support/navy.mjs";
function row(s, key) {
  const n = read(s, "navy_ptr", s.navy_count());
  const i = n.findIndex((v, i) => i % 20 === 0 && v === key);
  return i < 0 ? undefined : n.slice(i, i + 20);
}
function duel({
  age = 1,
  armed = [true, false],
  researched = true,
  fog = false,
  passenger = false,
  battery = false,
} = {}) {
  const s = new WebAssembly.Instance(module).exports;
  const grid = world.GRID_SIZE;
  for (let side = 0; side < 2; side++) {
    s.init();
    for (let i = 0; i < age; i++) s.dev_advance();
    if (researched)
      assert.equal(
        s.restore_technologies(2 ** 47 + (age >= 3 ? 2 ** 48 : 0)),
        1,
      );
    for (let z = 0; z < grid; z++)
      for (let x = 0; x < grid; x++)
        if (Math.abs(x * 2 - grid + 1) < 18) s.set_blocked(x, z, 1);
    const sign = side ? 1 : -1;
    s.add_starting_building(1, sign * 42, 0, 0);
    s.set_fog(Number(fog));
    s.dev_grant_all();
    assert.equal(s.navy_order(1, 0, sign * 21, 1), 1);
    if (side && passenger) {
      s.spawn_kind(0, 22, 1);
      assert.equal(s.navy_order(2, 0, 0, 0), 1);
    }
    if (side && battery) {
      s.spawn_kind(3, 22, 1);
    }
    if (armed[side]) assert.equal(s.navy_order(15, 0, 0, 0), 1);
    s.step(0);
    s.duel_switch();
  }
  s.duel_start();
  let tick = 0;
  return {
    s,
    run: (n) => {
      for (let i = 0; i < n * 30; i++) assert.equal(s.duel_step(tick++), 0);
    },
  };
}
test("Duel escorts need research, one per dock, and cannot patrol over land", () => {
  const a = duel({ armed: [false, false], researched: false });
  assert.ok(a.s.navy_order(15, 0, 0, 0) < 0);
  const { s } = duel();
  assert.ok(s.navy_order(15, 0, 0, 0) < 0);
  assert.ok(s.navy_order(17, 0, 50, 5) < 0);
  assert.ok(s.navy_order(19, 0, 0, 0) < 0);
});
test("A duel transport can be intercepted in fog. Its actual boarding party is lost and the owner can buy one replacement", () => {
  const { s, run } = duel({ fog: true, passenger: true });
  run(2);
  assert.equal(row(s, 1), undefined);
  s.duel_switch();
  assert.equal(row(s, 0)[10], 1);
  s.duel_switch();
  assert.equal(s.navy_order(16, 0, 6, 1), 1);
  run(6);
  assert.ok(row(s, 8)[4] > 0);
  const ship = row(s, 1);
  assert.ok(ship[9] > 0 && ship[9] < 1);
  s.duel_switch();
  assert.equal(row(s, 0)[9], ship[9]);
  s.duel_switch();
  run(14);
  s.duel_switch();
  assert.equal(row(s, 0)[9], 0);
  assert.equal(row(s, 0)[10], 0);
  assert.ok(read(s, "state_ptr", 4)[0] > 500);
  assert.equal(s.navy_order(21, 0, 0, 0), 1);
  assert.ok(s.navy_order(21, 0, 0, 0) < 0);
  s.step(0);
  assert.equal(row(s, 0)[9], 1);
});
test("Two human fleets trade fire, can disengage and repair, with matching replay hashes", () => {
  function play() {
    const { s, run } = duel({ armed: [true, true] });
    for (const x of [-4, 4]) {
      assert.equal(s.navy_order(16, 0, x, 1), 1);
      s.duel_switch();
    }
    run(5);
    const a = row(s, 8)[9],
      b = row(s, 9)[9];
    assert.ok(a < 1 && b < 1);
    for (let i = 0; i < 2; i++) {
      assert.equal(s.navy_order(20, 0, 0, 0), 1);
      s.duel_switch();
    }
    run(30);
    assert.equal(row(s, 8)[9], 1);
    assert.equal(row(s, 9)[9], 1);
    return s.duel_hash();
  }
  assert.equal(play(), play());
});
test("An archer on shore can damage a passing vessel without a warship", () => {
  const { s, run } = duel({ armed: [false, false], battery: true });
  assert.equal(s.navy_order(6, 0, 13, 1), 1);
  run(7);
  assert.ok(row(s, 0)[9] < 1);
});
test("All three rivals commission escorts, protect their cargo, then fight other towns when raids start", async () => {
  const { s, advance } = await coastal(6, "crossroads", false);
  for (const a of [0, 10, 15]) assert.equal(s.navy_order(a, 0, 0, 0), 1);
  advance(10);
  const ids = [9, 10, 11];
  for (const key of ids) {
    assert.equal(row(s, key)[4], 0);
    assert.equal(row(s, key)[15], 0);
  }
  s.enable_raids(1);
  const fighters = new Set();
  let hitRival = false;
  for (let i = 0; i < 54; i++) {
    advance(1);
    for (const key of ids) {
      const e = row(s, key);
      if (e?.[4] > 0) fighters.add(key);
      if (row(s, key - 8)[9] < 1) hitRival = true;
    }
  }
  assert.equal(fighters.size, 3);
  assert.ok(hitRival);
});
test("Iron transports only fire when real ranged passengers are aboard", () => {
  const { s, run } = duel({ armed: [false, false], age: 2 });
  s.spawn_kind(3, -22, 1);
  assert.equal(s.navy_order(2, 0, 0, 0), 1);
  run(2);
  assert.equal(row(s, 0)[10], 1);
  assert.equal(s.navy_order(6, 0, 6, 1), 1);
  run(7);
  assert.ok(row(s, 1)[9] < 1 && row(s, 1)[9] > 0);
});
