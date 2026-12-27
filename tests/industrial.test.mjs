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
test("The same crew switches from siege duty to a mobile tank on advancement", () => {
  const s = game();
  const id = s.spawn_kind(16, 0, 0),
    opponent = s.spawn_enemy_kind(0, 0, 12);
  assert.equal(s.attack_enemy(id, opponent), 0);
  s.dev_advance();
  assert.equal(s.attack_enemy(id, opponent), 1);
  run(s, 0.1);
  const enemy = new Float32Array(s.memory.buffer, s.enemies_ptr(), 8);
  assert.ok(enemy[3] < enemy[4]);
});
test("Paid artillery finishes at the original works while new tanks train at the vehicle plant without workers", () => {
  const s = game(2 ** 36 + 2 ** 21);
  const works = building(s, 12),
    plant = building(s, 22, 14);
  building(s, 0, -12);
  fund(s);
  assert.equal(s.train(works, 16), 1);
  assert.equal(s.train(plant, 16), -2);
  run(s, 18);
  s.dev_advance();
  assert.equal(s.train(works, 16), -2);
  assert.equal(s.train(plant, 16), 1);
  run(s, 17.8);
  assert.equal(s.unit_count(), 0);
  run(s, 0.4);
  assert.equal(s.unit_count(), 1);
  assert.equal(new Float32Array(s.memory.buffer, s.details_ptr(), 5)[0], 16);
  assert.ok(
    Math.abs(new Float32Array(s.memory.buffer, s.state_ptr(), 2)[0]) < 6,
  );
  assert.ok(
    new Float32Array(s.memory.buffer, s.training_ptr() + 28 * plant, 7)[1] > 0,
  );
  run(s, 48);
  assert.equal(s.unit_count(), 2);
  const tankPosition = () =>
    new Float32Array(s.memory.buffer, s.state_ptr() + 16, 2);
  assert.equal(
    new Float32Array(s.memory.buffer, s.details_ptr() + 20, 1)[0],
    16,
  );
  assert.ok(Math.hypot(tankPosition()[0] - 14, tankPosition()[1] - 7) < 4);
  assert.equal(s.move_unit(1, 14, 30, 0), 1);
  run(s, 8);
  assert.ok(Math.hypot(tankPosition()[0] - 14, tankPosition()[1] - 30) < 1);
});
test("Modern infantry split one rifle volley into three separate hits", () => {
  for (const age of [5, 6]) {
    const s = game(0, age);
    const id = s.spawn_kind(3, 0, 0),
      opponent = s.spawn_enemy_kind(0, 0, 12);
    assert.equal(s.attack_enemy(id, opponent), 1);
    const damage = () => {
      const enemies = new Float32Array(s.memory.buffer, s.enemies_ptr(), 8);
      return enemies[4] - enemies[3];
    };
    run(s, 1 / 30);
    assert.equal(damage(), age === 6 ? 12 : 36);
    run(s, 0.4);
    assert.equal(damage(), 36);
    run(s, 1);
    assert.equal(damage(), 36);
  }
});
test("A moving Modern carrier escorts nearby infantry without stacking or affecting workers", () => {
  function distance(age, kind, nearby, travel = true) {
    const s = game(0, age);
    const id = s.spawn_kind(kind, 0, 0);
    assert.equal(s.move_unit(id, 40, 0, 0), 1);
    for (const z of nearby) {
      const car = s.spawn_kind(15, 0, z);
      if (travel) assert.equal(s.move_unit(car, 40, z, 0), 1);
    }
    run(s, 3);
    return new Float32Array(s.memory.buffer, s.state_ptr(), 2)[0];
  }
  const solo = distance(6, 4, []),
    escorted = distance(6, 4, [4]);
  assert.ok(escorted > solo + 3);
  assert.equal(distance(6, 4, [4, -4]), escorted);
  assert.equal(distance(6, 4, [12]), solo);
  assert.equal(distance(6, 4, [4], false), solo);
  assert.equal(distance(5, 4, [4]), solo);
  assert.equal(distance(6, 1, [4]), distance(6, 1, []));
});
test("Modern charges the full city hall bill once and takes 150 seconds", () => {
  const s = game(),
    hall = building(s, 4);
  const bill = [1800, 1400, 450, 650, 0, 0, 350, 200];
  for (const [i, n] of bill.entries())
    if (n) s.dev_grant(i, i === 7 ? n - 1 : n);
  assert.equal(s.advance_age(hall), -4);
  s.dev_grant(7, 1);
  assert.equal(s.advance_age(hall), 1);
  assert.equal(s.advance_age(hall), -3);
  for (const i of bill.keys()) assert.equal(s.stock(i), 0);
  run(s, 149);
  assert.equal(s.age(), 5);
  assert.equal(s.unlock_word(1), 4, "Industrial radar");
  run(s, 1.1);
  assert.equal(s.age(), 6);
  assert.equal(s.unlock_word(1), 31, "All five late buildings");
  assert.equal(s.advance_age(hall), -5);
});
test("Power reaches across town and rationing never freezes a queue", () => {
  function rate(distance, grid = false, twice = false) {
    const s = game(2 ** 37 - 1 + (grid ? 2 ** 37 : 0), 6);
    const f = building(s, 22);
    building(s, 25, -14);
    if (distance) building(s, 32, distance);
    if (twice) building(s, 32, 0, -12);
    fund(s);
    run(s, 10);
    assert.equal(s.train(f, 13), 1);
    run(s, 1);
    return new Float32Array(s.memory.buffer, s.training_ptr(), 7)[1];
  }
  const base = rate(0);
  assert.ok(base > 0);
  for (const [grid, twice, factor] of [
    [false, false, 1.25],
    [false, true, 1.25],
    [true, true, 1.5],
  ])
    assert.ok(Math.abs(rate(90, grid, twice) / base - factor / 0.65) < 0.001);
});
test("A researched well supplies a city grid, spills below half health and doubles production offshore", () => {
  for (const [offshore, hp] of [
    [false, 1],
    [true, 1],
    [true, 0.4],
    ["mountain", 1],
  ]) {
    const s = game(2 ** 45 + 2 ** 46, 6);
    if (offshore)
      for (let z = 77; z < 83; z++)
        for (let x = 85; x < 92; x++)
          s.set_blocked(x, z, offshore === "mountain" ? 2 : 1);
    assert.ok(s.restore_building(37, 0, 0, 0, 1, hp, 0) >= 0);
    building(s, 32, 90);
    for (let i = 0; i < 5; i++) building(s, 33, -90, -100 + i * 30);
    run(s, 2);
    assert.equal(s.grid_info(2), 80);
    // A land drill delivers 0.6 oil/s without rail. A coastal rig supplies
    // both pumps' worth by pipeline even when the railway isn't staffed.
    const mw = hp < 0.5 ? 24 : offshore === true ? 60 : 24 + 36 * 0.6;
    assert.ok(Math.abs(s.grid_info(1) - mw) < 0.001);
    assert.equal(s.grid_info(5), hp < 0.5 ? 1 : 0);
    assert.ok(
      Math.abs(
        s.grid_info(3) - (hp < 0.5 ? 0 : offshore === true ? 1.2 : 0.6),
      ) < 0.001,
    );
    assert.ok(s.grid_info(7) > 0);
  }
});
test("Bulk grants add 10,000 of each good per click without advancing the age", () => {
  const s = game(0, 0);
  const read = () => Array.from({ length: 8 }, (_, k) => s.stock(k));
  s.dev_grant(0, 500);
  const initial = read();
  for (let n = 1; n <= 2; n++) {
    s.dev_grant_all();
    assert.deepEqual(
      read(),
      initial.map((value) => value + n * 10000),
    );
    assert.equal(s.dev_grant(7, 500), 0);
  }
  for (let i = 0; i < 5; i++) s.dev_advance();
  assert.deepEqual(
    read(),
    initial.map((value) => value + 20000),
  );
});
test("Assign idle spreads workers across vacant workplaces before filling partial crews", () => {
  const s = game();
  const mill = building(s, 14, -14),
    mine = building(s, 8),
    depot = building(s, 28, 14);
  const employees = (site) => {
    s.step(0);
    const data = new Float32Array(
      s.memory.buffer,
      s.workplaces_ptr() + site * 40,
      10,
    );
    return [1, 3, 5, 7].map((i) => data[i]).filter((id) => id >= 0);
  };
  const existing = s.spawn_worker(-14, 6);
  assert.equal(s.assign_workplace(existing, mill), existing);
  const busy = s.spawn_worker(23, 7);
  assert.equal(s.gather(busy, s.add_resource(1, 25, 7, 1, 80)), 1);
  const miner = s.spawn_worker(0, 6),
    crew = s.spawn_worker(14, 6);
  assert.equal(s.dev_staff_idle(), 2);
  assert.deepEqual(employees(mill), [existing]);
  assert.deepEqual(employees(mine), [miner]);
  assert.deepEqual(employees(depot), [crew]);
  assert.equal(s.dev_staff_idle(), 0);
  for (let i = 0; i < 5; i++) s.spawn_worker(i, 12);
  assert.equal(s.dev_staff_idle(), 3);
  assert.equal(employees(mill).length, 3);
  assert.equal(employees(depot).length, 2);
  assert.deepEqual(employees(mine), [miner]);
  assert.equal(s.dev_staff_idle(), 0);
  fund(s);
  assert.equal(s.upgrade_mine(mine), 2);
  assert.equal(s.dev_staff_idle(), 1);
  assert.equal(employees(mine).length, 2);
});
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
test("Steam power gates factories and an empty queue consumes no metal or fuel", () => {
  assert.equal(game(0).unlocks() & (1 << 22), 0);
  const s = game(2 ** 21);
  assert.ok(s.unlocks() & (1 << 22));
  const b = building(s, 22);
  s.dev_grant(7, 20);
  run(s, 12);
  assert.equal(s.stock(7), 20);
  s.dev_grant(3, 10);
  run(s, 11);
  assert.equal(s.stock(7), 20);
  assert.equal(s.stock(6), 0);
  assert.equal(s.stock(3), 10);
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
test("Machine queues run without staff and give back the exact discounted price", () => {
  for (const [kind, site] of [
    [13, 22],
    [14, 26],
    [15, 22],
    [16, 12],
  ]) {
    const s = game();
    const b = building(s, site);
    building(s, 25, -13);
    fund(s);
    const stock = () => Array.from({ length: 8 }, (_, i) => s.stock(i));
    const before = stock();
    assert.equal(s.train(b, kind), 1);
    if (kind === 13)
      assert.deepEqual(
        [s.stock(0), s.stock(6), s.stock(7)],
        [1944, 1979, 1993],
      );
    assert.equal(s.cancel_training(b), 1);
    assert.deepEqual(stock(), before);
    assert.equal(s.train(b, kind), 1);
    run(s, 42);
    assert.equal(s.unit_count(), 1);
  }
});
test("Hospitals, factories, communications, construction yards and warehouses have no worker positions", () => {
  const s = game(2 ** 37 - 1, 6);
  const worker = s.spawn_worker(0, 8);
  for (const [i, kind] of [9, 22, 24, 26, 27].entries()) {
    const site = building(s, kind, 14 * i);
    assert.ok(s.assign_workplace(worker, site) < 0);
  }
  assert.equal(s.dev_staff_idle(), 0);
});
test("Yard coverage works without a crew, never stacks or repairs its own yard", () => {
  const s = game();
  const add = (k, x, z) => s.restore_building(k, x, z, 0, 1, 0.5, 0);
  const yard = add(26, 0, 0),
    inside = add(0, 33, 0),
    outside = add(0, -34, 0);
  building(s, 26, 32, 14);
  s.step(0);
  const hp = (i) =>
    new Float32Array(s.memory.buffer, s.building_health_ptr(), 8)[i * 2];
  const start = [hp(yard), hp(inside), hp(outside)];
  run(s, 2);
  assert.ok(Math.abs(hp(inside) - start[1] - 8) < 0.02);
  assert.equal(hp(outside), start[2]);
  assert.equal(hp(yard), start[0]);
});
test("A construction vehicle repairs its district and parks back at its own yard", () => {
  const s = game();
  const home = building(s, 26);
  building(s, 25, -14);
  fund(s);
  assert.equal(s.train(home, 14), 1);
  run(s, 22);
  assert.equal(s.unit_count(), 1);
  const local = s.restore_building(0, 54, 0, 0, 1, 0.25, 0),
    remote = s.restore_building(0, 62, 0, 0, 1, 0.25, 0);
  s.step(0);
  const hp = (i) =>
    new Float32Array(s.memory.buffer, s.building_health_ptr(), 8)[2 * i];
  const before = hp(remote);
  let working = 0,
    peak = 0;
  for (let f = 0; f < 1200; f++) {
    s.step(1 / 30);
    const phase = new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1];
    if (phase === 9) working++;
    peak = Math.max(
      peak,
      new Float32Array(s.memory.buffer, s.state_ptr(), 4)[0],
    );
  }
  assert.ok(peak > 46 && peak < 55, "only leaves the yard for a local job");
  assert.ok(working > 0);
  assert.equal(
    hp(local),
    new Float32Array(s.memory.buffer, s.building_health_ptr(), 8)[
      2 * local + 1
    ],
  );
  assert.equal(hp(remote), before, "no chain dispatch to the next building");
  const [x, z] = new Float32Array(s.memory.buffer, s.state_ptr(), 4);
  assert.ok(
    Math.abs(x) > 1.5 && Math.hypot(x, z) < 9,
    "parked beside the exit",
  );
});
test("A parked vehicle takes local calls without a yard, returns and obeys fresh orders", () => {
  const s = game();
  const id = s.spawn_kind(14, 0, 0);
  const local = s.restore_building(0, 18, 0, 0, 1, 0.25, 0);
  const far = s.restore_building(0, 27, 0, 0, 1, 0.25, 0);
  s.step(0);
  const hp = (i) =>
    new Float32Array(s.memory.buffer, s.building_health_ptr(), 4)[i * 2];
  const initial = hp(far);
  run(s, 1);
  assert.equal(s.repair_post(id, 0), 0);
  assert.equal(s.repair_post(id, 1), 0);
  run(s, 22);
  assert.ok(hp(local) > initial);
  assert.equal(hp(far), initial);
  const position = () => new Float32Array(s.memory.buffer, s.state_ptr(), 4);
  assert.ok(Math.hypot(position()[0], position()[1]) < 1.3);
  assert.equal(s.move_unit(id, 13, 9, 0), 1);
  run(s, 6);
  assert.ok(Number.isFinite(s.repair_post(id, 0)));
  s.stop_unit(id);
  assert.ok(Number.isNaN(s.repair_post(id, 0)));
  const stopped = hp(far);
  run(s, 6);
  assert.equal(hp(far), stopped);
  assert.equal(s.move_unit(id, 22, 10, 0), 1);
  run(s, 20);
  assert.ok(hp(far) > stopped);
});
test("A construction vehicle can build independently and benefits from nearby yards", () => {
  const duration = (kind, yard, support = 0) => {
    const s = game();
    fund(s);
    if (yard) building(s, 26, -14);
    if (support) s.spawn_kind(14, support, 0);
    const id = kind === 1 ? s.spawn_worker(0, 6) : s.spawn_kind(14, 0, 6);
    const site = s.build(id, 0, 0, 0);
    assert.ok(site >= 0);
    for (let f = 0; f < 1800; f++) {
      s.step(1 / 30);
      if (
        new Float32Array(
          s.memory.buffer,
          s.buildings_ptr(),
          4 * s.building_count(),
        )[site * 4 + 3] === 1
      )
        return f;
    }
    assert.fail("construction never completed");
  };
  const worker = duration(1, false),
    vehicle = duration(14, false);
  assert.ok(vehicle < worker * 0.65);
  assert.ok(duration(1, false, 18) < worker * 0.65);
  assert.equal(duration(1, false, 19), worker);
  assert.ok(duration(14, true) < vehicle * 0.8);
});
test("An apartment fits 24 people and research gates special recruits", () => {
  const s = game();
  building(s, 25);
  for (let i = 0; i < 24; i++) assert.ok(s.dev_spawn(17, i - 12, 9) >= 0);
  assert.ok(s.dev_spawn(17, 0, 10) < 0);
  const locked = game(0);
  building(locked, 0);
  for (const k of [13, 14, 15, 16]) assert.ok(locked.dev_spawn(k, 10, 5) < 0);
});
test("A drag buys a connected freight line. A broken route releases producers", () => {
  const s = game();
  fund(s);
  const a = building(s, 28, -14, -8),
    b = building(s, 28, 14, -8);
  const source = building(s, 23, -25, -8);
  building(s, 1, 25, -8);
  staff(s, a, 2, -14, -3);
  staff(s, b, 2, 14, -3);
  staff(s, source, 2, -25, -3);
  const id = s.spawn_worker(-14, 4);
  s.start_line();
  for (let x = -14; x <= 14; x += 4) s.line_piece(29, x, 0, 0, -1);
  const track = s.build_line(id);
  assert.ok(track >= 0, track);
  run(s, 48);
  assert.equal(s.rail_len(), 7);
  const coal = s.stock(7);
  run(s, 26);
  assert.ok(s.stock(7) > coal);
  assert.equal(s.demolish(track + 3), 1);
  run(s, 1);
  assert.equal(s.rail_len(), 0);
});
function freightLine() {
  const s = game(),
    source = building(s, 28, -14, -8),
    sink = building(s, 28, 14, -8),
    mine = building(s, 23, -25, -8);
  building(s, 27, 25, -8);
  for (let x = -14; x <= 14; x += 4) building(s, 29, x, 0);
  staff(s, source, 1, -14, -3);
  staff(s, sink, 1, 14, -3);
  run(s, 4);
  return { s, source, sink, mine };
}
const report = (s, id) =>
  Array.from(
    new Float32Array(s.memory.buffer, s.rail_report_ptr() + 16 * id, 4),
  );
test("Only a branch on a working main line extends the collection area", () => {
  const { s, source } = freightLine();
  s.dev_grant(7, 20);
  const remote = building(s, 8, -2, 34);
  staff(s, remote, 1, -2, 39);
  const tip = building(s, 29, -2, 24);
  run(s, 2);
  assert.equal(report(s, remote)[0], 0);
  assert.equal(report(s, tip)[0], 0);
  for (let z = 4; z <= 20; z += 4) building(s, 29, -2, z);
  run(s, 2);
  assert.equal(report(s, tip)[0], 18);
  assert.equal(report(s, remote)[0], 14);
  run(s, 24);
  assert.ok(report(s, source)[3] > 0);
  assert.equal(s.demolish(tip), 1);
  assert.equal(s.demolish(tip + 5), 1);
  run(s, 1);
  assert.equal(report(s, remote)[0], 0);
});
test("An isolated oil tanker hauls actual barrels and delivers once after a cut", () => {
  const { s, source } = freightLine();
  const well = building(s, 37, -25, 6);
  s.dev_grant(7, 3);
  run(s, 2);
  assert.equal(report(s, well)[0], 19);
  assert.equal(report(s, well)[2], source);
  assert.equal(s.grid_info(10), 0);
  assert.equal(s.grid_info(13), 1);
  assert.ok(Math.abs(s.grid_info(3) - 0.6) < 0.001);
  assert.ok(Math.abs(s.grid_info(9) - 0.6) < 0.001);
  for (let i = 0; i < 600 && !s.grid_info(12); i++) s.step(1 / 30);
  const shipment = s.grid_info(12);
  assert.ok(shipment >= 3);
  assert.ok(s.grid_info(11) === 6 || s.stock(7) === 2);
  const tank = Array.from(
    new Float32Array(s.memory.buffer, s.rail_tankers_ptr(), 7),
  );
  assert.equal(tank[0], source);
  assert.equal(tank[1], shipment);
  assert.equal(tank[3], 1);
  assert.equal(s.demolish(7), 1);
  run(s, 1);
  assert.equal(s.grid_info(13), 0);
  assert.equal(s.grid_info(10), 0);
  assert.equal(s.grid_info(12), shipment);
  run(s, 25);
  assert.equal(s.grid_info(10), shipment);
  assert.equal(s.grid_info(12), 0);
  run(s, 30);
  assert.equal(s.grid_info(10), shipment);
});
test("A pumpjack can start a steam line from zero coal and maintains a finite reserve", () => {
  const { s } = freightLine();
  building(s, 37, -26, 5);
  assert.equal(s.stock(7), 0);
  run(s, 9);
  assert.equal(s.grid_info(11), 0);
  run(s, 55);
  assert.ok(s.grid_info(11) >= 12);
  assert.ok(s.grid_info(10) > 0);
  assert.equal(s.stock(7), 0);
  run(s, 600);
  assert.ok(s.grid_info(0) <= 240 && s.grid_info(0) > 225);
});
test("A tractor can hand cargo to rail, with a single delayed delivery after a line break", () => {
  const { s, source } = freightLine();
  s.dev_grant(7, 5);
  const remote = building(s, 8, -48, -8);
  const miner = s.spawn_worker(-48, -3);
  assert.ok(s.assign_workplace(miner, remote) >= 0);
  const truck = s.spawn_kind(13, -46, -2);
  assert.equal(s.assign_support(truck, remote), 1);
  for (let i = 0; i < 30 * 15 && !s.buffered_loads(remote); i++) s.step(1 / 30);
  assert.equal(s.buffered_loads(remote), 1);
  s.stop_unit(miner);
  for (let i = 0; i < 30 * 60 && report(s, source)[0] !== 10; i++)
    s.step(1 / 30);
  const [state, count] = report(s, source);
  assert.equal(state, 10);
  assert.equal(count, 1);
  assert.equal(s.stock(1), 0);
  assert.equal(s.demolish(6), 1);
  run(s, 1);
  assert.equal(report(s, source)[0], 17);
  assert.equal(s.stock(1), 0);
  run(s, 40);
  assert.equal(s.stock(1), count * 10);
  assert.equal(report(s, source)[3], count);
  assert.equal(s.stock(7), 5);
});
test("Modern depots use the power grid and keep delivering without a coal reserve", () => {
  const { s, mine, source } = freightLine();
  s.dev_advance();
  building(s, 32, 40, 0);
  staff(s, mine, 3, -25, -3);
  run(s, 36);
  assert.equal(s.grid_info(2), 4);
  assert.ok(report(s, source)[3] > 0);
});
test("broken tracks never teleport or duplicate loaded freight", () => {
  const { s, source, mine } = freightLine();
  s.dev_grant(7, 1);
  staff(s, mine, 3, -25, -3);
  for (let i = 0; i < 30 * 35 && report(s, source)[0] !== 11; i++)
    s.step(1 / 30);
  const [state, count] = report(s, source);
  assert.equal(state, 11);
  assert.equal(s.demolish(6), 1);
  run(s, 1);
  assert.equal(report(s, source)[0], 17);
  assert.equal(s.stock(7), 0);
  run(s, 15);
  assert.equal(report(s, source)[3], count);
  run(s, 10);
  assert.equal(report(s, source)[3], count);
});
test("Train batches freight, leaves miners at work, delivers once to a warehouse and leads the empty wagon home", () => {
  const { s, source, sink, mine } = freightLine();
  assert.equal(report(s, source)[0], 8);
  s.dev_grant(7, 1);
  run(s, 1);
  assert.equal(report(s, mine)[0], 14);
  staff(s, mine, 3, -25, -3);
  const states = new Set();
  let shipment = 0;
  for (let i = 0; i < 30 * 35; i++) {
    s.step(1 / 30);
    const [state, count] = report(s, source);
    states.add(state);
    if (state === 11) {
      assert.ok(count >= 3);
      if (!shipment) shipment = count;
      assert.equal(s.stock(7), 0);
      assert.equal(
        new Float32Array(s.memory.buffer, s.rail_ptr(), 7)[3],
        count,
      );
    }
    if (state === 11 || state === 12) {
      const [x, , yaw, loads, wagon] = new Float32Array(
        s.memory.buffer,
        s.rail_ptr(),
        7,
      );
      const direction = state === 11 ? 1 : -1;
      assert.ok((x - wagon) * direction > 3.49);
      assert.ok(Math.sin(yaw) * direction > 0.99);
      if (state === 12) {
        assert.equal(loads, 0);
        break;
      }
    }
  }
  assert.deepEqual([...states], [9, 10, 11, 12]);
  assert.equal(s.stock(7), shipment * 10);
  run(s, 0.2);
  for (const id of [source, sink]) assert.equal(report(s, id)[3], shipment);
});
test("Freight trucks collect up to twelve loads when both cargo upgrades are researched", () => {
  for (const [age, tech, limit] of [
    [5, 2 ** 37 - 1, 8],
    [6, 0, 8],
    [6, 2 ** 38, 10],
    [6, 2 ** 39 - 1, 12],
  ]) {
    const s = game(tech, age),
      mine = building(s, 23, -80);
    building(s, 1, 80);
    staff(s, mine, 4, -80, 5);
    const truck = s.spawn_kind(13, -80, 9);
    assert.equal(s.assign_support(truck, mine), 1);
    let largest = 0;
    for (let i = 0; i < 180; i++) {
      run(s, 1);
      largest = Math.max(
        largest,
        new Float32Array(s.memory.buffer, s.details_ptr() + truck * 20, 5)[2],
      );
    }
    assert.equal(largest, limit * 10);
    assert.ok(s.stock(7) > 0);
  }
});
test("A tractor repeatedly unloads at a crowded, rotated warehouse", () => {
  const s = game(),
    mine = building(s, 23, -18, 0);
  building(s, 1, 46, 0);
  s.add_starting_building(27, 12, 0, Math.PI / 2);
  staff(s, mine, 4, -18, 5);
  for (const z of [-2, 0, 2]) s.spawn_worker(17, z);
  const t = s.spawn_kind(13, -18, 10);
  assert.equal(s.assign_support(t, mine), 1);
  let drops = 0,
    previous = 0;
  for (let i = 0; i < 120; i++) {
    run(s, 1);
    if (s.stock(7) > previous) drops++;
    previous = s.stock(7);
  }
  assert.ok(drops >= 4, "Warehouse deliveries: " + drops);
  assert.ok(s.stock(7) >= 180);
});
test("Obsolete troops upgrade in place, including paid orders with refundable prices", () => {
  const s = game(0, 2);
  fund(s);
  building(s, 0, -12);
  const yard = building(s, 12);
  assert.equal(s.train(yard, 7), 1);
  const id = s.spawn_kind(2, 7, 9);
  s.spawn_kind(0, 11, 8);
  s.dev_advance();
  assert.equal(s.train(yard, 7), -2);
  s.dev_advance();
  assert.equal(s.train(yard, 9), -2);
  s.dev_advance();
  s.step(0);
  const data = new Float32Array(s.memory.buffer, s.details_ptr(), 10);
  assert.equal(data[id * 5], 17);
  assert.equal(data[5], 4);
  assert.equal(s.cancel_training(yard), 1);
  assert.equal(s.stock(0), 2000);
  for (const k of [0, 2, 6, 7, 8, 9]) assert.ok(s.dev_spawn(k, 10, 10) < 0);
});
test("Paid orders retain fractional progress and finish at the original exit when its role changes", () => {
  for (const [age, site, from, to, oldDuration, newDuration] of [
    [2, 12, 7, 9, 18, 24],
    [3, 12, 9, 11, 24, 26],
    [3, 2, 0, 4, 8, 10],
    [4, 6, 6, 13, 14, 18],
    [4, 13, 8, 17, 18, 12],
    [4, 6, 2, 17, 14, 12],
  ]) {
    const s = game(0, age);
    building(s, 0, -12);
    const producer = building(s, site);
    fund(s);
    assert.equal(s.train(producer, from), 1);
    run(s, oldDuration / 2);
    s.dev_advance();
    run(s, newDuration / 2 - 0.2);
    assert.equal(s.unit_count(), 0);
    run(s, 0.4);
    assert.equal(s.unit_count(), 1);
    assert.equal(new Float32Array(s.memory.buffer, s.details_ptr(), 5)[0], to);
    assert.equal(s.train(producer, from), -2);
  }
});
