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
