import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  instance.exports.init();
  return instance.exports;
}
const run = (s, t) => {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
};
const data = (s, ptr, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[ptr](), n));
const position = (s, id) =>
  data(s, "state_ptr", s.unit_count() * 4).slice(id * 4, id * 4 + 2);
const detail = (s, id) =>
  data(s, "details_ptr", s.unit_count() * 5).slice(id * 5, id * 5 + 5);
test("Iron research needs all three resources, costs once, pauses, refunds and caps advancement", async () => {
  const s = await setup(),
    hall = s.add_starting_building(4, 0, 0, 0);
  s.dev_advance();
  s.dev_grant(0, 500);
  s.dev_grant(1, 400);
  assert.equal(s.advance_age(hall), -4);
  assert.equal(s.stock(0), 500);
  s.dev_grant(2, 200);
  assert.equal(s.advance_age(hall), 1);
  assert.equal(s.advance_age(hall), -3);
  assert.deepEqual([s.stock(0), s.stock(1), s.stock(2)], [0, 0, 0]);
  run(s, 10);
  const progress = s.age_progress();
  s.step(0);
  assert.equal(s.age_progress(), progress);
  s.demolish(hall);
  assert.deepEqual([s.stock(0), s.stock(1), s.stock(2)], [500, 400, 200]);
  const second = s.add_starting_building(4, 0, 0, 0);
  assert.equal(s.advance_age(second), 1);
  run(s, 39);
  assert.equal(s.age(), 1);
  run(s, 2);
  assert.equal(s.age(), 2);
  assert.equal(s.advance_age(second), -4);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 3);
});
test("only Iron Age workers can mine iron; cargo is conserved and deposits stay depleted", async () => {
  const s = await setup();
  s.add_starting_building(1, -12, 0, 0);
  const worker = s.spawn_worker(0, 5),
    soldier = s.spawn(4, 5),
    ore = s.add_resource(3, 0, 12, 1.8, 25);
  assert.ok(ore >= 0);
  assert.equal(s.gather(worker, ore), 0);
  assert.equal(s.work_nearest(worker, 5), -3);
  s.dev_advance();
  assert.equal(s.gather(worker, ore), 0);
  s.dev_advance();
  assert.equal(s.gather(soldier, ore), 0);
  assert.equal(s.work_nearest(worker, 5), 1);
  run(s, 60);
  assert.ok(Math.abs(s.stock(3) - 25) < 0.02);
  assert.equal(data(s, "resources_ptr", 1)[0], 0);
  run(s, 90);
  assert.equal(data(s, "resources_ptr", 1)[0], 0);
});
test("mounted units train at stables with housing reservations, rally, refunds and age upgrades", async () => {
  const s = await setup();
  s.add_starting_building(0, -25, -25, 0);
  const stable = s.add_starting_building(6, 0, 0, Math.PI / 2),
    army = s.add_starting_building(2, -20, 0, 0);
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  assert.equal(s.train(army, 2), -2);
  assert.equal(s.train(stable, 0), -2);
  assert.equal(s.set_rally(stable, 20, 20), 1);
  assert.equal(s.train(stable, 2), -2);
  s.dev_advance();
  s.dev_grant(2, 20);
  assert.equal(s.train(stable, 2), 1);
  s.dev_advance();
  run(s, 30);
  assert.equal(s.unit_count(), 1);
  assert.equal(detail(s, 0)[0], 2);
  assert.ok(Math.hypot(position(s, 0)[0] - 20, position(s, 0)[1] - 20) < 8);
  s.dev_grant(3, 100);
  for (let i = 0; i < 5; i++) assert.equal(s.train(stable, 2), 1);
  const stock = s.stock(0);
  assert.equal(s.train(stable, 2), -3);
  assert.equal(s.cancel_training(stable), 1);
  assert.equal(s.stock(0), stock + 40);
  s.demolish(stable);
  assert.equal(s.stock(0), 960);
  run(s, 40);
  assert.equal(s.unit_count(), 1);
});
test("gatherers work close to wood, stone and metals and deliver at rotated storehouse front doors", async () => {
  for (const rotation of [0, Math.PI / 2, 0.63]) {
    const s = await setup();
    s.dev_advance();
    s.dev_advance();
    s.add_starting_building(1, 0, 0, rotation);
    const nodes = [
      s.add_resource(0, -14, 0, 1.25, 200),
      s.add_resource(1, 14, 0, 1.8, 200),
      s.add_resource(2, 0, 17, 1.8, 200),
      s.add_resource(3, 0, -17, 1.8, 200),
    ];
    for (let id = 0; id < 4; id++) {
      s.spawn_worker(-9 + id * 3, 9);
      assert.equal(s.gather(id, nodes[id]), 1);
    }
    let delivered = 0;
    const last = Array(4).fill(0),
      worked = new Set();
    for (let frame = 0; frame < 55 * 30; frame++) {
      s.step(1 / 30);
      for (let id = 0; id < 4; id++) {
        const d = detail(s, id),
          p = position(s, id);
        if (d[1] === 3) {
          const target = [
            [-14, 0],
            [14, 0],
            [0, 17],
            [0, -17],
          ][id];
          assert.ok(
            Math.hypot(p[0] - target[0], p[1] - target[1]) <
              (id === 0 ? 2.8 : 4.1),
          );
          worked.add(id);
        }
        if (last[id] > 9.9 && d[2] < 0.01) {
          const x = p[0] * Math.cos(rotation) - p[1] * Math.sin(rotation),
            z = p[0] * Math.sin(rotation) + p[1] * Math.cos(rotation);
          assert.ok(
            Math.abs(x) < 4 && z > 4.35 && z < 6.5,
            `delivery ${p} must be at front`,
          );
          delivered++;
        }
        last[id] = d[2];
      }
    }
    assert.equal(worked.size, 4);
    assert.ok(delivered >= 8, `deliveries ${delivered}`);
  }
});
test("temporary construction resumes the original gather job; stop cancels the return", async () => {
  const s = await setup();
  s.add_starting_building(1, -15, 0, 0);
  const node = s.add_resource(0, 0, 0, 1.25, 300),
    w = s.spawn_worker(0, 5);
  s.gather(w, node);
  run(s, 3);
  s.dev_grant(0, 500);
  s.dev_grant(1, 500);
  const before = s.stock(0),
    hut = s.build(w, 0, 10, 10);
  assert.ok(hut >= 0);
  run(s, 35);
  assert.equal(
    data(s, "buildings_ptr", s.building_count() * 4)[hut * 4 + 3],
    1,
  );
  assert.ok([2, 3, 4].includes(detail(s, w)[1]));
  assert.equal(detail(s, w)[4], node);
  run(s, 20);
  assert.ok(s.stock(0) > before - 40);
  const next = s.build(w, 0, 10, 23);
  assert.ok(next >= 0);
  s.stop_unit(w);
  run(s, 35);
  assert.equal(detail(s, w)[1], 0);
});
test("manual test raids grow from two to six, never exceed six living enemies, and reset progression", async () => {
  const s = await setup();
  assert.equal(s.spawn_raid(), 2);
  assert.equal(s.raid_wave(), 1);
  assert.equal(s.spawn_raid(), 3);
  assert.equal(s.spawn_raid(), 1);
  assert.equal(s.spawn_raid(), 0);
  assert.equal(s.spawn_enemy(40, 0), -1);
  assert.equal(s.enemy_count(), 6);
  s.step(0);
  assert.ok(
    data(s, "enemy_info_ptr", 18)
      .filter((_, i) => i % 3 === 0)
      .includes(3),
  );
  s.init();
  assert.equal(s.raid_wave(), 0);
  assert.equal(s.spawn_raid(), 2);
});
