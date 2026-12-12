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
const queueIds = (s, b) => {
  s.step(0);
  return Array.from(
    new Uint32Array(
      s.memory.buffer,
      s.training_ids_ptr(),
      s.building_count() * 5,
    ),
  )
    .slice(b * 5, b * 5 + 5)
    .filter(Boolean);
};
const trainingTime = (s, b) => {
  s.step(0);
  return new Float32Array(
    s.memory.buffer,
    s.training_ptr(),
    s.building_count() * 7,
  )[b * 7 + 1];
};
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
      if (!age && kind === 2) {
        assert.equal(s.train(producer, kind), -2);
        continue;
      }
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
  s.dev_advance();
  assert.equal(s.train(b, 2), 1);
  assert.equal(s.train(b, 2), 1);
  s.dev_advance();
  assert.equal(s.train(b, 2), 1);
  assert.deepEqual(stock(s), [380, 440, 460, 480]);
  assert.equal(s.cancel_training(b), 1);
  assert.deepEqual(stock(s), [420, 460, 460, 500]);
  assert.equal(s.cancel_training(b), 1);
  assert.deepEqual(
    stock(s),
    [460, 480, 480, 500],
    "Bronze recruit refunds bronze after entering Iron Age",
  );
  assert.equal(s.train(b, 2), 1);
  assert.equal(s.demolish(b), 1);
  assert.deepEqual(
    stock(s),
    initial,
    "Bronze and Iron recruits refund their own original prices",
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

test("targeted cancellation preserves waiting recruits and active progress, refunds original costs, and ignores stale clicks", async () => {
  const s = await setup();
  s.add_starting_building(0, -20, -20, 0);
  const b = s.add_starting_building(2, 0, 0, 0);
  for (let i = 0; i < 4; i++) s.dev_grant(i, 500);
  s.train(b, 0);
  s.dev_advance();
  s.train(b, 3);
  s.dev_advance();
  s.train(b, 0);
  const [stone, bronze, iron] = queueIds(s, b);
  step(s, 2);
  const time = trainingTime(s, b),
    before = stock(s);
  assert.equal(s.cancel_recruit(b, bronze), 1);
  assert.deepEqual(queueIds(s, b), [stone, iron]);
  assert.equal(
    trainingTime(s, b),
    time,
    "removing a waiting recruit must not reset active progress",
  );
  assert.deepEqual(
    stock(s),
    before.map((v, i) => v + [30, 20, 10, 0][i]),
  );
  const refunded = stock(s);
  assert.equal(s.cancel_recruit(b, bronze), 0);
  assert.deepEqual(stock(s), refunded);
  assert.equal(s.cancel_recruit(b, stone), 1);
  assert.equal(
    trainingTime(s, b),
    0,
    "next recruit starts from zero after cancelling the active recruit",
  );
  assert.deepEqual(queueIds(s, b), [iron]);
  s.train(b, 3);
  const next = queueIds(s, b)[1];
  step(s, 9);
  assert.equal(s.unit_count(), 1);
  assert.equal(
    s.cancel_recruit(b, iron),
    0,
    "a completed recruit's stale button cannot cancel its replacement",
  );
  assert.deepEqual(queueIds(s, b), [next]);
  assert.equal(s.cancel_recruit(b, next), 1);
  assert.equal(trainingTime(s, b), 0);
  assert.deepEqual(
    stock(s),
    [480, 490, 500, 490],
    "only the completed Iron warrior remains paid",
  );
  assert.equal(s.cancel_recruit(b, 0), 0);
  assert.equal(s.cancel_recruit(999, next), 0);
});
