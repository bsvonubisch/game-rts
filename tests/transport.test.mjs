import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
function game() {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  s.enable_raids(0);
  for (let i = 0; i < 6; i++) s.dev_advance();
  const car = s.spawn_kind(15, 0, 0);
  const tick = (n) => {
    for (let i = 0; i < n; i++) s.step(1 / 30);
  };
  const seat = (id) =>
    Array.from(new Int32Array(s.memory.buffer, s.transport_ptr() + id * 8, 2));
  const pos = (id) =>
    Array.from(new Float32Array(s.memory.buffer, s.state_ptr() + id * 16, 2));
  const combat = (id) =>
    new Float32Array(s.memory.buffer, s.unit_combat_ptr() + id * 16, 4);
  return { s, car, tick, seat, pos, combat };
}
test("Seat reservations stop at four, passengers move as one and disembark on clear ground", () => {
  const { s, car, tick, seat, pos } = game();
  const ids = [3, 4, 19, 5, 10].map((k, i) => s.spawn_kind(k, -9, 2 * i - 4));
  for (const id of ids.slice(0, 4)) assert.equal(s.board_unit(id, car), 1);
  assert.equal(s.board_unit(ids[4], car), -3);
  assert.equal(s.board_unit(s.spawn_kind(1, 4, 3), car), -2);
  assert.equal(s.move_unit(car, 18, 0, 0), 1);
  tick(210);
  assert.ok(
    pos(car)[0] > 16,
    JSON.stringify(ids.map((i) => [seat(i), pos(i)])),
  );
  for (const id of ids.slice(0, 4)) {
    assert.deepEqual(seat(id), [car, 1]);
    assert.deepEqual(pos(id), pos(car));
    assert.equal(s.move_unit(id, 0, 44, 0), 0);
  }
  assert.equal(s.unload_unit(car, ids[0]), 1);
  assert.equal(s.unload_at(car, 32, 8), 1);
  tick(160);
  assert.ok(pos(car)[0] > 30);
  for (const id of ids.slice(1, 4)) {
    assert.deepEqual(seat(id), [-1, 0]);
    const d = Math.hypot(pos(id)[0] - pos(car)[0], pos(id)[1] - pos(car)[1]);
    assert.ok(d > 1 && d < 6);
  }
  assert.equal(new Set(ids.map((i) => pos(i).join(","))).size, ids.length);
});
test("Passenger fire is separate from the carrier, without a tower range bonus", () => {
  const { s, car, tick, seat, combat } = game();
  const id = s.spawn_kind(3, -1, 0);
  assert.equal(s.board_unit(id, car), 1);
  tick(3);
  assert.deepEqual(seat(id), [car, 1]);
  const other = s.spawn_enemy_kind(0, 19, 0);
  tick(4);
  assert.equal(combat(id)[3], 0);
  const near = s.spawn_enemy_kind(0, 13, 0);
  tick(3);
  assert.equal(combat(id)[2], near);
  assert.ok(combat(id)[3] > 0);
  assert.equal(combat(car)[3], 0);
  assert.ok(other >= 0);
});
test("Move, cancel, and vehicle destruction free seats without stale links or duplicate units", () => {
  const { s, car, tick, seat, combat } = game();
  const guard = s.spawn_kind(4, 0, 6);
  assert.equal(s.board_unit(guard, car), 1);
  assert.equal(s.move_unit(guard, 0, 10, 0), 1);
  tick(5);
  assert.deepEqual(seat(guard), [-1, 0]);
  s.board_unit(guard, car);
  assert.equal(s.unload_unit(car, guard), 1);
  s.board_unit(guard, car);
  tick(80);
  assert.equal(seat(guard)[1], 1);
  const silo = s.add_starting_building(35, -90, 0, 0);
  assert.equal(s.launch(silo, 0, 0), 1);
  tick(190);
  assert.equal(combat(guard)[0], 0);
  assert.equal(combat(car)[0], 0);
  assert.deepEqual(seat(guard), [-1, 0]);
});
