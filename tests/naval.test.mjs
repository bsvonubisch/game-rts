import test from "node:test";
import assert from "node:assert/strict";
import { coastal } from "./support/navy.mjs";
import { read } from "./support/battlefield.mjs";
test("Harbor requires Bronze and a valid shoreline", async () => {
  const { s } = await coastal(0);
  assert.ok(s.navy_order(0, 0, 0, 0) < 0);
  s.dev_advance();
  s.dev_grant_all();
  assert.ok(s.navy_order(1, 0, NaN, 1) < 0);
  assert.ok(s.navy_order(1, 0, 0, 0) < 0);
  assert.equal(s.navy_order(0, 0, 0, 0), 1);
  assert.ok(s.navy_order(0, 0, 0, 0) < 0);
});
test("A Bronze ferry boards real troops, rejects open sea from the lagoon, and preserves seats on advancement", async () => {
  const { s, nav, advance } = await coastal();
  assert.equal(s.navy_order(0, 0, 0, 0), 1);
  s.step(0);
  const home = nav();
  assert.ok(s.navy_order(6, 0, -169, -169) < 0);
  const crew = [];
  for (let i = 0; i < s.unit_count() && crew.length < 4; i++)
    if (s.navy_order(2, i, 0, 0) > 0) crew.push(i);
  assert.equal(crew.length, 4);
  advance(28);
  assert.equal(nav()[10], 4);
  assert.equal(nav()[12], 0);
  assert.ok(s.navy_order(8, 0, 0, 0) < 0);
  s.dev_advance();
  advance(1);
  assert.equal(nav()[11], 6);
  assert.equal(s.navy_order(9, 0, 0, 0), 1);
  assert.equal(s.navy_order(3, 0, -17, 25), 1);
  advance(15);
  const now = nav();
  assert.equal(now[16], 1);
  assert.equal(now[10], 0);
  assert.equal(now[6], home[6]);
  assert.equal(now[7], home[7]);
  const units = read(s, "state_ptr", s.unit_count() * 4);
  for (const id of crew)
    assert.ok(Math.hypot(units[id * 4] + 17, units[id * 4 + 1] - 25) < 12);
});
test("Rivals commission a transport while peaceful and only land a paid raid when enabled", async () => {
  const { s, nav, advance } = await coastal(1);
  s.navy_order(0, 0, 0, 0);
  advance(25);
  assert.equal(nav()[20], 1);
  assert.equal(nav()[36], 0);
  s.enable_raids(1);
  let underway = false;
  for (let i = 0; i < 270 && !nav()[36]; i++) {
    advance(1);
    if (nav()[30] > 0 && nav()[33]) underway = true;
  }
  assert.ok(underway);
  assert.ok(nav()[36] > 0);
});
function vessel(nav, key) {
  const n = nav(),
    i = n.findIndex((v, i) => i % 20 === 0 && v === key);
  assert.ok(i >= 0, "Expected vessel " + key);
  return n.slice(i, i + 20);
}
test("Only Iron and up can trade. Cargo stays aboard until docking and a paused service cannot credit it twice", async () => {
  const { s, nav, advance } = await coastal(1);
  s.navy_order(0, 0, 0, 0);
  assert.ok(s.navy_order(10, 0, 0, 0) < 0);
  s.dev_advance();
  assert.equal(s.navy_order(10, 0, 0, 0), 1);
  advance(1);
  for (let i = 0; i < 60 && !vessel(nav, 4)[10]; i++) advance(1);
  const manifest = vessel(nav, 4);
  assert.ok(manifest[10] > 0);
  assert.equal(manifest[14], 0);
  assert.ok(s.navy_order(10, 0, 0, 0) < 0);
  assert.equal(s.navy_order(14, 0, 0, 0), 1);
  advance(60);
  const paused = vessel(nav, 4);
  assert.equal(paused[14], manifest[10]);
  assert.equal(paused[16], 1);
  assert.equal(paused[12], 0);
});
test("Manual cargo detours preserve the manifest until delivery and credit it once", async () => {
  const { s, nav, advance } = await coastal(2);
  assert.equal(s.navy_order(0, 0, 0, 0), 1);
  assert.equal(s.navy_order(10, 0, 0, 0), 1);
  advance(1);
  for (let i = 0; i < 60 && !vessel(nav, 4)[10]; i++) advance(1);
  const loaded = vessel(nav, 4);
  assert.ok(loaded[10] > 0);
  assert.equal(s.navy_order(22, 0, 0, 1), 1);
  assert.equal(s.navy_order(22, 0, -169, -169), -9);
  advance(15);
  const held = vessel(nav, 4);
  assert.equal(held[12], 9);
  assert.ok(Math.hypot(held[6], held[7] - 1) < 0.2);
  assert.equal(held[10], loaded[10]);
  assert.equal(held[14], 0);
  assert.equal(s.navy_order(14, 0, 0, 0), 1);
  for (let i = 0; i < 25 && !vessel(nav, 4)[16]; i++) advance(1);
  assert.equal(vessel(nav, 4)[14], loaded[10]);
  assert.equal(s.navy_order(23, 0, 0, 0), 1);
  advance(20);
  assert.equal(vessel(nav, 4)[12], 0);
  assert.equal(vessel(nav, 4)[16], 1);
});
test("All three ships steer to navigable water along the outer map edge", async () => {
  const { s, nav, advance } = await coastal(6);
  for (const action of [0, 10, 15])
    assert.equal(s.navy_order(action, 0, 0, 0), 1);
  const orders = [
    [6, 0, 19],
    [16, 8, 29],
    [22, 4, 9],
  ];
  for (const [action, , z] of orders) {
    assert.equal(s.navy_order(action, 0, -175, z), 1);
    assert.equal(s.navy_order(action, 0, -50, -15), -9);
  }
  advance(10);
  for (const [, key, z] of orders) {
    const row = vessel(nav, key);
    assert.ok(
      Math.hypot(row[6] + 175, row[7] - z) < 4.5,
      "Ship " + key + " should reach the coast",
    );
  }
});
test("Steam Junction stages timber for rail while peaceful rivals run their own cargo routes", async () => {
  const { s, nav, advance } = await coastal(5, "river");
  assert.equal(s.navy_order(0, 0, 0, 0), 1);
  assert.equal(s.navy_order(10, 0, 0, 0), 1);
  advance(75);
  const boat = vessel(nav, 4);
  assert.ok(boat[17] > 0 && boat[17] <= boat[14]);
  assert.ok(vessel(nav, 5)[16] > 0);
});
test("Rail City can collect oil from a working drill near the remote landing", async () => {
  const { s, nav, advance } = await coastal(6, "coast");
  s.navy_order(0, 0, 0, 0);
  s.navy_order(10, 0, 0, 0);
  advance(1);
  const [x, z] = vessel(nav, 4).slice(2, 4);
  s.restore_building(37, x + 9, z, 0, 1, 1, 0);
  s.dev_staff_layout(1);
  for (let i = 0; i < 65 && vessel(nav, 4)[11] !== 6; i++) advance(1);
  const oil = vessel(nav, 4);
  assert.equal(oil[11], 6);
  assert.ok(oil[10] > 0);
  advance(12);
  assert.ok(vessel(nav, 4)[14] >= oil[14] + oil[10] - 0.01);
});
