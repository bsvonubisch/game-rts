import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  s.add_starting_building(1, -9, 0, 0);
  s.add_resource(0, 0, 10, 1, 1000);
  s.add_resource(1, 10, 10, 1, 1000);
  return s;
}

test("timber bridges require both banks, open only on completion, carry units and cannot be demolished under occupants", async () => {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = centerCell - 2; x <= centerCell + 1; x++)
      s.set_blocked(x, z, 1);
  s.dev_grant(0, 500);
  s.dev_grant(1, 500);
  const worker = s.spawn_worker(-10, 0),
    unit = s.spawn(-10, 4);
  const stock = [s.stock(0), s.stock(1)];
  assert.equal(
    s.build_rotated(worker, 3, 0, 0, Math.PI / 2),
    -4,
    "bridge along river has wet endpoints",
  );
  assert.equal(
    s.build_rotated(worker, 3, -18, 0, 0),
    -4,
    "land is not a river",
  );
  assert.deepEqual([s.stock(0), s.stock(1)], stock);
  assert.equal(
    s.move_unit(unit, 10, 0, 0),
    0,
    "uncrossable river before construction",
  );
  const bridge = s.build_rotated(worker, 3, 0, 0, 0);
  assert.ok(bridge >= 0);
  assert.equal(s.stock(0), stock[0] - 80);
  assert.equal(s.stock(1), stock[1] - 30);
  assert.equal(
    s.move_unit(unit, 10, 0, 0),
    0,
    "unfinished bridge is not walkable",
  );
  run(s, 30);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 4)[3], 1);
  assert.equal(s.move_unit(unit, 0, 0, 0), 1);
  run(s, 8);
  assert.ok(Math.hypot(...unitPosition(s, unit)) < 0.2);
  assert.equal(s.demolish(bridge), 3, "occupied bridge protected");
  assert.equal(s.move_unit(unit, 12, 0, 0), 1);
  run(s, 8);
  assert.ok(unitPosition(s, unit)[0] > 11.5);
  assert.equal(s.demolish(bridge), 1);
  assert.equal(
    s.move_unit(unit, -12, 0, 0),
    0,
    "removing bridge restores river obstruction",
  );
});
function run(s, seconds) {
  for (let i = 0; i < seconds * 30; i++) s.step(1 / 30);
}

test("busy storehouse traffic keeps every worker delivering across repeated crossing routes", async () => {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  s.add_starting_building(1, 0, 0, 0);
  const nodes = [
    s.add_resource(0, -18, 0, 1.5, 5000),
    s.add_resource(1, 18, 0, 1.5, 5000),
  ];
  const count = 16,
    deliveries = Array(count).fill(0),
    last = Array(count).fill(0);
  for (let id = 0; id < count; id++) {
    s.spawn_worker(-9 + (id % 8) * 2.5, 8 + Math.floor(id / 8) * 2);
    assert.equal(s.gather(id, nodes[id % 2]), 1);
  }
  for (let frame = 0; frame < 180 * 30; frame++) {
    s.step(1 / 30);
    const data = new Float32Array(s.memory.buffer, s.details_ptr(), count * 5);
    for (let id = 0; id < count; id++) {
      const cargo = data[id * 5 + 2];
      if (last[id] > 9 && cargo < 0.01) deliveries[id]++;
      last[id] = cargo;
    }
  }
  for (let id = 0; id < count; id++)
    assert.ok(
      deliveries[id] >= 5,
      `worker ${id} made only ${deliveries[id]} deliveries`,
    );
  const stock = s.stock(0) + s.stock(1),
    cargo = last.reduce((a, b) => a + b, 0);
  const remaining = new Float32Array(s.memory.buffer, s.resources_ptr(), 2);
  // f32 harvesting accumulates rounding error over thousands of transactions.
  assert.ok(
    Math.abs(stock + cargo + remaining[0] + remaining[1] - 10000) < 5,
    "resources remain conserved within 0.05%",
  );
  const before = unitPosition(s, 0);
  s.step(0);
  assert.deepEqual(
    unitPosition(s, 0),
    before,
    "snapshot and pause do not push units",
  );
});

test("government advancement spends once, takes time, and unlocks bronze only for workers", async () => {
  const s = await setup();
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  const builder = s.spawn_worker(15, 8),
    miner = s.spawn_worker(0, 22),
    soldier = s.spawn(4, 22),
    ore = s.add_resource(2, 0, 27, 1, 37);
  assert.equal(s.age(), 0);
  assert.equal(s.gather(miner, ore), 0);
  assert.equal(s.advance_age(0), -1);
  const hall = s.build(builder, 4, 20, 0);
  assert.ok(hall >= 0);
  assert.equal(s.stock(0), 880);
  assert.equal(s.stock(1), 920);
  assert.equal(s.advance_age(hall), -2);
  run(s, 30);
  assert.equal(s.advance_age(hall), 1);
  assert.equal(s.stock(0), 580);
  assert.equal(s.stock(1), 720);
  assert.equal(s.advance_age(hall), -3);
  assert.equal(s.age_hall(), hall);
  run(s, 12);
  assert.equal(s.age(), 0);
  assert.ok(s.age_progress() > 0.45);
  assert.equal(s.gather(miner, ore), 0);
  const progress = s.age_progress();
  for (let i = 0; i < 60; i++) s.step(0);
  assert.equal(s.age_progress(), progress);
  run(s, 14);
  assert.equal(s.age(), 1);
  assert.equal(s.age_hall(), -1);
  assert.equal(s.advance_age(hall), -4, "Iron research needs bronze");
  assert.equal(s.gather(soldier, ore), 0);
  assert.equal(s.gather(miner, ore), 1);
  run(s, 120);
  assert.ok(Math.abs(s.stock(2) - 37) < 0.02);
  assert.equal(
    new Float32Array(s.memory.buffer, s.resources_ptr(), s.resource_count())[
      ore
    ],
    0,
  );
  run(s, 70);
  assert.equal(
    new Float32Array(s.memory.buffer, s.resources_ptr(), s.resource_count())[
      ore
    ],
    0,
    "bronze never regrows",
  );
});

test("government research is atomic when unaffordable and refunds when its hall is demolished", async () => {
  const s = await setup();
  const hall = s.add_starting_building(4, 20, 0, 0);
  assert.equal(s.advance_age(hall), -4);
  assert.equal(s.age_hall(), -1);
  assert.equal(s.stock(0), 0);
  s.dev_grant(0, 300);
  s.dev_grant(1, 200);
  assert.equal(s.advance_age(hall), 1);
  run(s, 5);
  assert.equal(s.demolish(hall), 1);
  assert.equal(s.age_hall(), -1);
  assert.equal(s.age_progress(), 0);
  assert.equal(s.stock(0), 300);
  assert.equal(s.stock(1), 200);
  run(s, 30);
  assert.equal(s.age(), 0);
  assert.equal(s.advance_age(hall), -1);
});

test("developer advancement preserves units, orders and cargo, is capped, and reset restores Stone Age", async () => {
  const s = await setup();
  const miner = s.spawn_worker(0, 5);
  assert.equal(s.gather(miner, 0), 1);
  run(s, 5);
  const before = details(s, miner),
    stock = [s.stock(0), s.stock(1), s.stock(2)],
    n = s.unit_count();
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 1);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.unit_count(), n);
  assert.deepEqual([s.stock(0), s.stock(1), s.stock(2)], stock);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 2);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 3);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 4);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 5);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.dev_advance(), 1);
  assert.equal(s.age(), 6);
  assert.deepEqual(details(s, miner), before);
  assert.equal(s.dev_advance(), 0);
  const ore = s.add_resource(2, 0, 25, 1, 40),
    newWorker = s.spawn_worker(2, 20);
  assert.equal(s.gather(newWorker, ore), 1);
  s.init();
  assert.equal(s.age(), 0);
  assert.equal(s.age_progress(), 0);
  assert.equal(s.age_hall(), -1);
  assert.equal(s.stock(2), 0);
});
function details(s, id) {
  s.step(0);
  return Array.from(
    new Float32Array(s.memory.buffer, s.details_ptr() + id * 20, 5),
  );
}
async function funded() {
  const s = await setup();
  for (let i = 0; i < 6; i++) {
    s.spawn_worker(-4 + i * 2, -2);
    assert.equal(s.gather(i, i < 3 ? 0 : 1), 1);
  }
  run(s, 50);
  for (let i = 0; i < 6; i++) s.stop_unit(i);
  assert.ok(s.stock(0) >= 60 && s.stock(1) >= 30);
  return s;
}

function unitPosition(s, id) {
  s.step(0);
  const v = new Float32Array(s.memory.buffer, s.state_ptr() + id * 16, 4);
  return [v[0], v[1]];
}
function placeOverUnit(s, id, builder, keepTree = false) {
  const [x, z] = unitPosition(s, id);
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++)
      if (
        (!keepTree ||
          Math.max(Math.abs(x + dx), Math.abs(z + dz - 10)) > 5.05) &&
        s.can_place(0, x + dx, z + dz)
      ) {
        const building = s.build(builder, 0, x + dx, z + dz);
        if (building >= 0) return building;
      }
  assert.fail("expected a clear build site over the test unit");
}

test("displaced wood and stone workers resume travel, harvesting and cargo delivery without inventing stock", async () => {
  for (const resource of [0, 1])
    for (const phase of [2, 3, 4]) {
      const s = await setup();
      s.dev_grant(0, 1000);
      s.dev_grant(1, 1000);
      s.spawn_worker(-3, 0);
      s.spawn_worker(-20, -15);
      assert.equal(s.gather(0, resource), 1);
      for (
        let n = 0;
        n < 1000 &&
        !(details(s, 0)[1] === phase && (phase !== 3 || details(s, 0)[2] > 2));
        n++
      )
        s.step(1 / 30);
      assert.equal(details(s, 0)[1], phase);
      const carried = details(s, 0)[2],
        remaining = new Float32Array(s.memory.buffer, s.resources_ptr(), 2)[
          resource
        ];
      // Displace the worker without cutting down the tree it should resume harvesting.
      placeOverUnit(s, 0, 1, true);
      const stock = s.stock(resource);
      assert.equal(s.stock(resource), stock);
      let lastStock = stock;
      for (let n = 0; n < 1800; n++) {
        s.step(1 / 30);
        if (s.stock(resource) > lastStock + 0.001) {
          const p = unitPosition(s, 0);
          assert.ok(
            Math.hypot(p[0] + 9, p[1]) < 9,
            "cargo is credited only at a real depot",
          );
          lastStock = s.stock(resource);
        }
      }
      assert.equal(details(s, 0)[4], resource);
      assert.ok(s.stock(resource) > stock, "worker resumes delivering");
      const left = new Float32Array(s.memory.buffer, s.resources_ptr(), 2)[
        resource
      ];
      assert.ok(
        Math.abs(
          remaining -
            left +
            carried -
            details(s, 0)[2] -
            (s.stock(resource) - stock),
        ) < 0.1,
        "resource and cargo conservation",
      );
    }
});

test("clearing preserves queued movement while fresh stop and move orders replace the interrupted order", async () => {
  for (const command of ["resume", "stop", "move"]) {
    const s = await setup();
    s.dev_grant(0, 100);
    s.dev_grant(1, 100);
    s.spawn(20, 0);
    s.spawn_worker(-20, -15);
    s.move_unit(0, 20, 14, 0);
    s.move_unit(0, 34, 14, 1);
    assert.equal(s.build(1, 0, 20, 0), 1);
    if (command === "stop") s.stop_unit(0);
    if (command === "move") assert.equal(s.move_unit(0, 10, -16, 0), 1);
    let visited = false;
    for (let n = 0; n < 1200; n++) {
      s.step(1 / 30);
      const p = unitPosition(s, 0);
      if (Math.hypot(p[0] - 20, p[1] - 14) < 0.3) visited = true;
    }
    const p = unitPosition(s, 0);
    if (command === "resume") {
      assert.ok(visited, "first queued waypoint is retained");
      assert.ok(Math.hypot(p[0] - 34, p[1] - 14) < 0.1);
    } else if (command === "move") {
      assert.ok(Math.hypot(p[0] - 10, p[1] + 16) < 0.1);
    } else {
      assert.equal(visited, false);
      assert.equal(details(s, 0)[1], 0);
    }
  }
});

test("displaced builders resume their original building, but demolition invalidates that saved job", async () => {
  for (const remove of [false, true]) {
    const s = await setup();
    s.dev_grant(0, 500);
    s.dev_grant(1, 500);
    s.spawn_worker(20, 0);
    s.spawn_worker(-20, -15);
    const original = s.build(0, 0, 20, 20);
    assert.equal(original, 1);
    assert.equal(s.build(1, 0, 20, 0), 2);
    if (remove) assert.equal(s.demolish(original), 1);
    run(s, 60);
    if (remove) assert.equal(details(s, 0)[1], 0);
    else
      assert.equal(
        new Float32Array(s.memory.buffer, s.buildings_ptr(), 12)[7],
        1,
      );
  }
});

test("storehouses train workers with wood, refund them correctly and produce useful gatherers", async () => {
  const s = await setup();
  s.add_starting_building(0, -45, -45, 0);
  s.dev_grant(0, 120);
  assert.equal(s.train(0, 0), -2);
  assert.equal(s.train(0, 1), 1);
  assert.equal(s.stock(0), 90);
  assert.equal(s.stock(1), 0);
  assert.equal(s.cancel_training(0), 1);
  assert.equal(s.stock(0), 120);
  assert.equal(s.train(0, 1), 1);
  run(s, 9);
  assert.equal(s.unit_count(), 1);
  assert.equal(details(s, 0)[0], 1);
  assert.equal(s.gather(0, 0), 1);
  run(s, 25);
  assert.ok(s.stock(0) > 90);
  const b = s.add_starting_building(1, 20, 0, Math.PI / 2);
  const before = s.stock(0);
  assert.equal(s.train(b, 1), 1);
  assert.equal(s.demolish(b), 1);
  assert.equal(s.stock(0), before);
  run(s, 12);
  assert.equal(s.unit_count(), 1);
});

test("occupied building sites clear at normal movement speed before construction, including rotated sites and builders", async () => {
  for (const [kind, angle] of [
    [0, 0],
    [1, 0.62],
    [2, 0.93],
  ]) {
    const s = await setup();
    s.init();
    s.add_starting_building(1, -20, -20, 0);
    s.dev_grant(0, 500);
    s.dev_grant(1, 500);
    s.spawn_worker(20, 0);
    s.spawn(22, 0);
    const home = s.add_starting_building(0, -45, -45, 0);
    s.spawn_kind(2, 20, 2);
    s.demolish(home);
    s.step(0);
    const positions = () =>
      Array.from(
        new Float32Array(s.memory.buffer, s.state_ptr(), s.unit_count() * 4),
      );
    const initial = positions();
    assert.equal(s.can_place_rotated(kind, 20, 0, angle), 1);
    assert.equal(s.build_rotated(0, kind, 20, 0, angle), 1);
    s.step(0);
    assert.deepEqual(
      positions().filter((_, i) => i % 4 < 2),
      initial.filter((_, i) => i % 4 < 2),
      "placing a building does not teleport units",
    );
    assert.equal(
      new Uint8Array(s.memory.buffer, s.building_flags_ptr(), 2)[1] & 2,
      2,
    );
    assert.equal(
      s.can_place_rotated(kind, 20, 0, angle),
      0,
      "clearing site is reserved",
    );
    s.step(1 / 30);
    const moved = positions();
    for (let id = 0; id < 3; id++)
      assert.ok(
        Math.hypot(
          moved[id * 4] - initial[id * 4],
          moved[id * 4 + 1] - initial[id * 4 + 1],
        ) <=
          8 / 30 + 0.01,
      );
    assert.equal(
      new Float32Array(s.memory.buffer, s.buildings_ptr(), 8)[7],
      0,
      "construction waits for people to clear",
    );
    s.stop_unit(1);
    run(s, 4);
    assert.equal(
      new Uint8Array(s.memory.buffer, s.building_flags_ptr(), 2)[1] & 2,
      0,
      "even a stopped occupant moves clear",
    );
    const nav = new Uint8Array(
        s.memory.buffer,
        s.navigation_ptr(),
        GRID_SIZE * GRID_SIZE,
      ),
      p = positions();
    for (let id = 0; id < 3; id++)
      assert.equal(
        nav[
          Math.floor((p[id * 4 + 1] + GRID_SIZE) / 2) * GRID_SIZE +
            Math.floor((p[id * 4] + GRID_SIZE) / 2)
        ],
        0,
        "no unit is stranded in the foundation",
      );
    run(s, 30);
    assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 8)[7], 1);
  }
});

test("occupied sites with no escape route fail atomically without spending stock or trapping units", async () => {
  const s = await setup();
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++) s.set_blocked(x, z, 1);
  for (let z = centerCell - 2; z <= centerCell + 1; z++)
    for (let x = centerCell + 8; x <= centerCell + 11; x++)
      s.set_blocked(x, z, 0);
  s.spawn_worker(20, 0);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  s.step(0);
  const before = Array.from(
    new Float32Array(s.memory.buffer, s.state_ptr(), 4),
  );
  assert.equal(s.can_place(0, 20, 0), 1);
  assert.equal(s.build(0, 0, 20, 0), -8);
  s.step(0);
  assert.equal(s.stock(0), 100);
  assert.equal(s.stock(1), 100);
  assert.equal(s.building_count(), 0);
  assert.deepEqual(
    Array.from(new Float32Array(s.memory.buffer, s.state_ptr(), 4)),
    before,
  );
});

test("workers retain carried resources when stepping out of a construction site", async () => {
  const s = await setup();
  s.spawn_worker(-3, 0);
  s.gather(0, 0);
  for (let n = 0; n < 600 && details(s, 0)[2] < 5; n++) s.step(1 / 30);
  s.stop_unit(0);
  const cargo = details(s, 0)[2];
  assert.ok(cargo > 0);
  s.move_unit(0, 20, 0, 0);
  run(s, 15);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  assert.equal(s.build(0, 0, 20, 0), 1);
  run(s, 30);
  assert.equal(details(s, 0)[2], cargo);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 8)[7], 1);
});
test("only workers can harvest, with stock credited after delivery", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_worker(-3, 0);
  assert.equal(s.gather(0, 0), 0);
  assert.equal(s.gather(1, 0), 1);
  run(s, 2.5);
  assert.equal(s.stock(0), 0);
  run(s, 20);
  assert.ok(s.stock(0) >= 10);
  assert.equal(s.stock(1), 0);
  assert.equal(details(s, 1)[0], 1);
});
test("both resources are conserved between deposit, cargo, and nodes", async () => {
  const s = await funded();
  const remaining = new Float32Array(s.memory.buffer, s.resources_ptr(), 2);
  for (let kind = 0; kind < 2; kind++) {
    let carried = 0;
    for (let i = 0; i < 6; i++) {
      const d = details(s, i);
      if (d[3] === kind) carried += d[2];
    }
    assert.ok(Math.abs(s.stock(kind) + carried + remaining[kind] - 1000) < 0.1);
  }
});
test("building requires resources and a worker, with atomic placement validation", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_worker(-3, 0);
  assert.equal(s.build(0, 0, 20, 0), -2);
  assert.equal(s.build(1, 0, 20, 0), -3);
  assert.equal(s.building_count(), 1);
  const rich = await funded();
  const wood = rich.stock(0),
    stone = rich.stock(1);
  rich.set_blocked(centerCell + 10, centerCell, 1);
  assert.equal(rich.build(0, 0, 20, 0), -4);
  assert.equal(rich.stock(0), wood);
  assert.equal(rich.stock(1), stone);
  assert.equal(rich.can_place(0, NaN, 0), 0);
});
test("workers construct a building, resources are spent once, foundations block movement", async () => {
  const s = await funded();
  const wood = s.stock(0),
    stone = s.stock(1);
  assert.equal(s.build(0, 1, 20, 0), 1);
  assert.ok(Math.abs(s.stock(0) - (wood - 60)) < 0.001);
  assert.ok(Math.abs(s.stock(1) - (stone - 30)) < 0.001);
  for (let i = 1; i < 6; i++) s.assign_build(i, 1);
  assert.equal(s.can_place(0, 20, 0), 0);
  run(s, 30);
  const b = new Float32Array(s.memory.buffer, s.buildings_ptr() + 16, 4);
  assert.equal(b[3], 1);
  assert.equal(s.stock(0), wood - 60);
});
test("stop interrupts gathering and construction, which can be resumed", async () => {
  const s = await funded();
  assert.equal(s.build(0, 0, 20, 0), 1);
  run(s, 5);
  s.stop_unit(0);
  s.step(0);
  const progress = new Float32Array(
    s.memory.buffer,
    s.buildings_ptr() + 16,
    4,
  )[3];
  run(s, 5);
  assert.equal(
    new Float32Array(s.memory.buffer, s.buildings_ptr() + 16, 4)[3],
    progress,
  );
  assert.equal(s.assign_build(0, 1), 1);
  run(s, 30);
  assert.equal(
    new Float32Array(s.memory.buffer, s.buildings_ptr() + 16, 4)[3],
    1,
  );
});
test("resource depletion delivers the last partial load without inventing resources", async () => {
  const s = await setup();
  s.add_resource(0, -20, 0, 1, 3);
  s.spawn_worker(-16, 0);
  s.gather(0, 2);
  run(s, 15);
  assert.ok(s.stock(0) >= 2.99);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 3)[2], 0);
});
test("completed storehouses are used as closer drop-off points", async () => {
  const s = await funded();
  assert.equal(s.build(0, 1, 20, 0), 1);
  run(s, 30);
  assert.equal(
    new Float32Array(s.memory.buffer, s.buildings_ptr() + 16, 4)[3],
    1,
  );
  s.add_resource(0, 30, 5, 1, 50);
  const worker = s.spawn_worker(28, 5),
    before = s.stock(0);
  assert.equal(s.gather(worker, 2), 1);
  run(s, 8);
  assert.ok(
    s.stock(0) >= before + 9.99,
    "the nearby storehouse should receive a load before a trip back to camp is possible",
  );
});

test("cut trees and exhausted stone stay cleared and navigation opens", async () => {
  const s = await setup();
  s.init();
  s.add_resource(0, -20, 0, 1, 3);
  s.add_resource(1, 10, 0, 1, 3);
  s.spawn_worker(-16, 0);
  s.spawn_worker(6, 0);
  s.gather(0, 0);
  s.gather(1, 1);
  run(s, 10);
  const amounts = () =>
    Array.from(new Float32Array(s.memory.buffer, s.resources_ptr(), 2));
  const growth = () =>
    Array.from(new Float32Array(s.memory.buffer, s.growth_ptr(), 2));
  const blocked = (x, z) =>
    new Uint8Array(s.memory.buffer, s.navigation_ptr(), GRID_SIZE * GRID_SIZE)[
      Math.floor((z + GRID_SIZE) / 2) * GRID_SIZE +
        Math.floor((x + GRID_SIZE) / 2)
    ];
  assert.deepEqual(amounts(), [0, 0]);
  assert.deepEqual(growth(), [-1, 0]);
  run(s, 75);
  assert.deepEqual(amounts(), [0, 0]);
  assert.deepEqual(growth(), [-1, 0]);
  assert.equal(blocked(-20, 0), 0);
  assert.equal(blocked(10, 0), 0);
});

test("cleared forest stays buildable after units move away", async () => {
  const s = await funded();
  s.add_resource(0, 30, 0, 1, 1);
  s.spawn_worker(26, 0);
  s.gather(6, 2);
  run(s, 10);
  s.stop_unit(6);
  const id = s.spawn(30, 0);
  run(s, 65);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 3)[2], 0);
  s.move_unit(id, 42, 0, 0);
  run(s, 5);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 3)[2], 0);
  s.move_unit(6, 20, -10, 0);
  run(s, 5);
  assert.equal(s.build(0, 0, 30, 0), 1);
  run(s, 80);
  assert.equal(new Float32Array(s.memory.buffer, s.growth_ptr(), 3)[2], -1);
  assert.equal(new Float32Array(s.memory.buffer, s.resources_ptr(), 3)[2], 0);
});

async function trainingGrounds() {
  const s = await setup();
  for (let i = 0; i < 6; i++) {
    s.spawn_worker(-4 + i * 2, -2);
    s.gather(i, i < 3 ? 0 : 1);
  }
  run(s, 180);
  for (let i = 0; i < 6; i++) s.stop_unit(i);
  assert.equal(s.build(0, 2, 20, 0), 1);
  assert.equal(s.train(1, 2), -2);
  for (let i = 1; i < 6; i++) s.assign_build(i, 1);
  run(s, 30);
  // Spare housing for these recruitment tests; individual housing rules are tested below.
  for (let i = 0; i < 12; i++) s.add_starting_building(0, -45, -45, 0);
  return s;
}
test("completed training grounds queue paid recruits, cancel with refunds, and preserve existing units", async () => {
  const s = await trainingGrounds(),
    wood = s.stock(0),
    stone = s.stock(1);
  assert.equal(s.train(1, 1), -2);
  assert.equal(s.train(999, 0), -1);
  assert.equal(s.train(1, 0), 1);
  assert.equal(s.train(1, 3), 1);
  assert.equal(s.stock(0), wood - 50);
  assert.equal(s.stock(1), stone - 30);
  assert.equal(s.cancel_training(1), 1);
  assert.equal(s.stock(0), wood - 20);
  assert.equal(s.stock(1), stone - 10);
  assert.equal(s.train(1, 3), 1);
  run(s, 7);
  assert.equal(s.unit_count(), 6);
  run(s, 2);
  assert.equal(s.unit_count(), 7);
  assert.equal(details(s, 6)[0], 0);
  run(s, 14);
  assert.equal(s.unit_count(), 8);
  assert.equal(details(s, 7)[0], 3);
  assert.equal(details(s, 0)[0], 1);
  assert.equal(s.gather(7, 0), 0);
  assert.equal(s.build(7, 0, -20, -20), -2);
  assert.equal(s.cancel_training(1), 0);
  s.init();
  s.step(0);
  assert.equal(s.unit_count(), 0);
  assert.equal(s.building_count(), 0);
  assert.equal(s.stock(0), 0);
});
test("training rejects full queues, insufficient stock and reserved unit capacity without spending resources", async () => {
  const s = await trainingGrounds();
  for (let i = 0; i < 5; i++) assert.equal(s.train(1, 0), 1);
  const before = s.stock(0);
  assert.equal(s.train(1, 0), -3);
  assert.equal(s.stock(0), before);
  for (let i = 0; i < 5; i++) s.cancel_training(1);
  while (s.unit_count() < 512) s.spawn(-30, -30);
  const reserved = s.stock(0);
  assert.equal(s.train(1, 0), -4);
  assert.equal(s.stock(0), reserved);
  const poor = await trainingGrounds();
  while (poor.stock(0) + 0.001 >= 20 && poor.stock(1) + 0.001 >= 10) {
    assert.equal(poor.train(1, 0), 1);
    run(poor, 9);
    // Keep the new fixed exit clear while testing stock exhaustion.
    for (let id = 6; id < poor.unit_count(); id++)
      poor.move_unit(id, 40, 25, 0);
    run(poor, 5);
  }
  const remaining = [poor.stock(0), poor.stock(1)];
  assert.equal(poor.train(1, 0), -5);
  assert.deepEqual([poor.stock(0), poor.stock(1)], remaining);
});

test("rotation changes the blocked footprint, rejects invalid angles and survives navigation rebuilds", async () => {
  const s = await funded(),
    angle = Math.PI / 4;
  assert.equal(s.can_place_rotated(1, 20, 0, NaN), 0);
  const before = s.stock(0);
  assert.equal(s.build_rotated(0, 1, 20, 0, Infinity), -4);
  assert.equal(s.stock(0), before);
  assert.equal(s.build_rotated(0, 1, 20, 0, angle), 1);
  s.step(0);
  assert.ok(
    Math.abs(
      new Float32Array(s.memory.buffer, s.rotations_ptr() + 4, 1)[0] - angle,
    ) < 0.00001,
  );
  const blocked = (x, z) =>
    new Uint8Array(s.memory.buffer, s.navigation_ptr(), GRID_SIZE * GRID_SIZE)[
      Math.floor((z + GRID_SIZE) / 2) * GRID_SIZE +
        Math.floor((x + GRID_SIZE) / 2)
    ];
  assert.equal(
    blocked(25, 1),
    1,
    "rotated corner extends beyond the unrotated width",
  );
  assert.equal(blocked(23, 3), 1);
  assert.equal(blocked(25, 5), 0);
  s.add_resource(1, -30, 0, 1, 1);
  const worker = s.spawn_worker(-26, 0);
  s.gather(worker, 2);
  run(s, 10);
  assert.equal(
    blocked(25, 1),
    1,
    "resource depletion retains rotated building navigation",
  );
  s.init();
  s.set_blocked(centerCell + 12, centerCell, 1);
  assert.equal(s.can_place_rotated(1, 20, 0, 0), 1);
  assert.equal(
    s.can_place_rotated(1, 20, 0, angle),
    0,
    "rotation into a blocked corner is rejected",
  );
});

test("a rotated training site clears its driveway without consuming off-site trees or minerals", async () => {
  const s = await setup();
  s.dev_grant_all();
  const worker = s.spawn_worker(11, 0);
  s.add_resource(0, 27, 0, 1.25, 300);
  s.add_resource(0, 27, 6, 1.25, 300);
  s.add_resource(1, 47, 0, 1.8, 800);
  const turn = Math.PI / 2;
  assert.equal(s.can_place_rotated(2, 20, 0, turn), 1);
  assert.equal(s.can_place_rotated(2, 40, 0, turn), 0);
  assert.equal(s.build_rotated(worker, 2, 20, 0, turn), 1);
  s.step(0);
  assert.deepEqual(
    [...new Float32Array(s.memory.buffer, s.resources_ptr(), 5)].slice(2),
    [0, 300, 800],
  );
});
test("recruits use the rotated marked exit and wait if it becomes blocked", async () => {
  const s = await setup();
  for (let i = 0; i < 6; i++) {
    s.spawn_worker(-4 + i * 2, -2);
    s.gather(i, i < 3 ? 0 : 1);
  }
  run(s, 140);
  for (let i = 0; i < 6; i++) s.stop_unit(i);
  s.dev_advance();
  s.dev_grant(2, 20);
  assert.equal(s.build_rotated(0, 6, 20, 0, Math.PI / 2), 1);
  for (let i = 1; i < 6; i++) s.assign_build(i, 1);
  run(s, 30);
  for (let i = 0; i < 6; i++) s.move_unit(i, -20, -20, 0);
  run(s, 15);
  s.add_starting_building(0, -45, -45, 0);
  assert.equal(s.train(1, 2), 1);
  s.set_blocked(centerCell + 13, centerCell, 1);
  run(s, 16);
  assert.equal(
    s.unit_count(),
    6,
    "blocked exit must not spawn on the opposite side",
  );
  s.set_blocked(centerCell + 13, centerCell, 0);
  run(s, 0.1);
  assert.equal(s.unit_count(), 7);
  const state = new Float32Array(s.memory.buffer, s.state_ptr(), 28);
  assert.ok(Math.hypot(state[24] - 27, state[25]) <= 2.5);
  assert.ok(Math.abs(state[26] - Math.PI / 2) < 0.00001);
});

test("demolition frees starting footprints and fractional construction reuses the slot without stale builders", async () => {
  const s = await funded();
  const hut = s.add_starting_building(0, 20, 0, 0.37);
  s.step(0);
  assert.equal(s.can_place_rotated(0, 20.35, 0.65, 0.37), 0);
  assert.equal(s.demolish(hut), 1);
  assert.equal(s.demolish(hut), 0);
  assert.equal(s.demolish(900), 0);
  const before = s.stock(0);
  assert.equal(s.build_rotated(0, 0, 20.35, 0.65, 0.37), hut);
  assert.equal(s.stock(0), before - 40);
  run(s, 2);
  assert.equal(s.demolish(hut), 1);
  const after = s.stock(0);
  run(s, 20);
  assert.equal(s.stock(0), after);
  assert.equal(details(s, 0)[1], 0);
  s.step(0);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 8)[7], -1);
  assert.equal(s.assign_build(0, hut), 0);
  assert.equal(s.can_place_rotated(0, 20.35, 0.65, 0.37), 1);
  assert.equal(
    new Uint8Array(s.memory.buffer, s.building_flags_ptr(), 2)[hut],
    0,
  );
});

test("demolished training grounds refund only queued recruits and never produce ghost units", async () => {
  const s = await trainingGrounds(),
    before = [s.stock(0), s.stock(1)];
  assert.equal(s.train(1, 0), 1);
  assert.equal(s.train(1, 3), 1);
  run(s, 2);
  assert.equal(s.demolish(1), 1);
  assert.deepEqual([s.stock(0), s.stock(1)], before);
  assert.equal(s.train(1, 0), -2);
  assert.equal(s.cancel_training(1), 0);
  run(s, 30);
  assert.equal(s.unit_count(), 6);
  s.step(0);
  assert.equal(new Float32Array(s.memory.buffer, s.training_ptr(), 14)[7], 0);
});

test("a working storehouse is preserved until its replacement is complete", async () => {
  const s = await funded();
  const before = [s.stock(0), s.stock(1)];
  assert.equal(s.demolish(0), 2);
  assert.deepEqual([s.stock(0), s.stock(1)], before);
  const replacement = s.build(0, 1, 20, 0);
  assert.equal(replacement, 1);
  assert.equal(s.demolish(0), 2, "a foundation cannot receive deliveries");
  run(s, 30);
  assert.equal(s.demolish(0), 1);
  assert.equal(s.demolish(replacement), 2);
  s.step(0);
  assert.equal(new Float32Array(s.memory.buffer, s.buildings_ptr(), 8)[7], 1);
});

test("deliveries reroute to another completed storehouse after demolition", async () => {
  const s = await setup();
  s.add_starting_building(1, 20, 0, 0);
  s.spawn_worker(12, 5);
  s.gather(0, 1);
  for (let n = 0; n < 900 && details(s, 0)[1] !== 4; n++) s.step(1 / 30);
  assert.equal(details(s, 0)[1], 4);
  const stock = s.stock(1),
    cargo = details(s, 0)[2];
  assert.equal(s.demolish(1), 1);
  run(s, 20);
  assert.ok(s.stock(1) >= stock + cargo - 0.01);
});

test("developer grants validate inputs and spawning respects blocked ground, unit spacing and queue reservations", async () => {
  const s = await setup();
  assert.equal(s.dev_grant(0, 500), 1);
  assert.equal(s.stock(0), 500);
  assert.equal(s.dev_grant(4, 500), 0);
  assert.equal(s.dev_grant(0, NaN), 0);
  assert.equal(s.dev_grant(0, -1), 0);
  assert.equal(s.dev_spawn(13, 0, 0), -2);
  assert.equal(s.dev_spawn(99, 0, 0), -1);
  assert.equal(s.dev_spawn(0, NaN, 0), -1);
  s.add_starting_building(0, -45, -45, 0);
  s.dev_advance();
  for (const kind of [0, 1, 2]) assert.ok(s.dev_spawn(kind, -9, 0) >= 0);
  s.step(0);
  const units = new Float32Array(s.memory.buffer, s.state_ptr(), 12);
  for (let i = 0; i < 3; i++) {
    assert.equal(details(s, i)[0], i);
    assert.ok(Math.abs(units[i * 4] + 9) > 4 || Math.abs(units[i * 4 + 1]) > 4);
    for (let j = 0; j < i; j++)
      assert.ok(
        Math.hypot(
          units[i * 4] - units[j * 4],
          units[i * 4 + 1] - units[j * 4 + 1],
        ) >= 1.6,
      );
  }
  const full = await trainingGrounds();
  while (full.unit_count() < 512) full.spawn(-30, -30);
  assert.ok(full.dev_spawn(2, 0, 0) < 0);
});

test("housing is required, reserved across queues and dev spawns, refunded on cancel, and rechecked after demolition", async () => {
  const s = await setup();
  s.dev_grant(0, 1000);
  s.dev_grant(1, 1000);
  for (let i = 0; i < 7; i++) s.spawn_worker(-4 + i * 2, -8);
  assert.equal(s.train(0, 1), -7, "no completed house");
  assert.equal(s.dev_spawn(0, 25, 25), -2);
  const home = s.add_starting_building(0, -25, -25, 0),
    barracks = s.add_starting_building(2, 20, 0, 0);
  assert.equal(s.train(0, 1), 1, "last housing place reserved");
  const paid = s.stock(0);
  assert.equal(s.train(barracks, 0), -7);
  assert.equal(s.dev_spawn(2, 25, 25), -2);
  assert.equal(s.stock(0), paid);
  assert.equal(s.cancel_training(0), 1);
  assert.equal(s.stock(0), paid + 30);
  assert.equal(
    s.train(barracks, 3),
    1,
    "cancel frees the place for another building",
  );
  assert.equal(s.demolish(home), 1);
  run(s, 20);
  assert.equal(s.unit_count(), 7, "no birth after housing loss");
  const replacement = s.build(0, 0, -25, -25);
  assert.equal(replacement, home);
  run(s, 4);
  assert.equal(s.unit_count(), 7, "unfinished home does not provide housing");
  run(s, 35);
  assert.equal(s.unit_count(), 8, "recruitment resumes after home completes");
  assert.equal(s.train(0, 1), -7);
  assert.equal(s.dev_spawn(1, 25, 25), -2);
  s.add_starting_building(0, -35, -25, 0);
  assert.ok(s.dev_spawn(1, 25, 25) >= 0);
});
