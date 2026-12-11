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
const stock = (s) => [0, 1, 2, 3].map((k) => s.stock(k));
const step = (s, t) => {
  for (let i = 0; i < t * 30; i++) s.step(1 / 30);
};
test("all recruits charge only their current age metal, reject insufficient metal atomically and refund exactly", async () => {
  for (const age of [0, 1, 2])
    for (const kind of [0, 1, 2, 3]) {
      const s = await setup();
      for (let i = 0; i < age; i++) s.dev_advance();
      s.add_starting_building(0, -20, -20, 0);
      const producer = s.add_starting_building(
        kind === 1 ? 1 : kind === 2 ? 6 : 2,
        0,
        0,
        0,
      );
      s.dev_grant(0, 100);
      s.dev_grant(1, 100);
      const metal = kind === 1 ? 5 : kind === 2 ? 20 : 10;
      if (age) {
        s.dev_grant(age === 1 ? 3 : 2, 100);
        s.dev_grant(age + 1, metal - 1);
        const before = stock(s);
        assert.equal(s.train(producer, kind), -5);
        assert.deepEqual(
          stock(s),
          before,
          "failed recruitment must not spend any resource",
        );
        s.dev_grant(age + 1, 1);
      }
      const before = stock(s);
      assert.equal(s.train(producer, kind), 1);
      const cost = [
        [20, 10, 0, 0],
        [30, 0, 0, 0],
        [40, 20, 0, 0],
        [30, 20, 0, 0],
      ][kind];
      if (age) cost[age + 1] = metal;
      assert.deepEqual(
        stock(s),
        before.map((v, i) => v - cost[i]),
      );
      assert.equal(s.cancel_training(producer), 1);
      assert.deepEqual(stock(s), before);
    }
});
test("mixed-age queues refund the original payment on cancellation and demolition", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  const b = s.add_starting_building(6, 0, 0, 0);
  for (let i = 0; i < 4; i++) s.dev_grant(i, 500);
  const initial = stock(s);
  assert.equal(s.train(b, 2), 1);
  s.dev_advance();
  assert.equal(s.train(b, 2), 1);
  s.dev_advance();
  assert.equal(s.train(b, 2), 1);
  assert.deepEqual(stock(s), [380, 440, 480, 480]);
  assert.equal(s.cancel_training(b), 1);
  assert.deepEqual(stock(s), [420, 460, 480, 500]);
  assert.equal(s.cancel_training(b), 1);
  assert.deepEqual(
    stock(s),
    [460, 480, 500, 500],
    "Bronze recruit refunds bronze after entering Iron Age",
  );
  assert.equal(s.train(b, 2), 1);
  assert.equal(s.demolish(b), 1);
  assert.deepEqual(
    stock(s),
    initial,
    "Stone and Iron recruits refund their own original prices",
  );
  step(s, 30);
  assert.equal(s.unit_count(), 0);
});
test("government uniqueness includes foundations and scenario setup, and demolition allows replacement", async () => {
  const s = await setup();
  const w = s.spawn_worker(0, 8);
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  const hall = s.build(w, 4, 0, 0);
  assert.ok(hall >= 0);
  const before = stock(s);
  assert.equal(s.build(w, 4, 20, 0), -9);
  assert.equal(s.add_starting_building(4, 20, 0, 0), -9);
  assert.deepEqual(stock(s), before);
  step(s, 28);
  assert.equal(
    s.build(w, 4, 20, 0),
    -9,
    "completed hall also reserves the slot",
  );
  assert.equal(s.demolish(hall), 1);
  const next = s.build(w, 4, 20, 0);
  assert.ok(next >= 0);
  assert.equal(
    s.build(w, 4, -20, 0),
    -9,
    "replacement reserves the slot immediately",
  );
});
