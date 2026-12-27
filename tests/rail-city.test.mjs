import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { catalog } from "../scripts/support/roster.mjs";
import { GRID_SIZE } from "./support/map.mjs";
import { world as w, generate, valley, read } from "./support/battlefield.mjs";

const { buildings: sites, technologies } = catalog.railCity({
  ...w.startingBuildings.find((b) => b.kind === 3),
  health: 1,
  progress: 1,
});
const ids = (kind) => sites.flatMap((b, i) => (b.kind === kind ? [i] : []));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
test("Rail city has every building, no overlaps, full air coverage, spaced towers and powered production", () => {
  assert.equal(
    new Set(sites.map((b) => b.kind)).size,
    catalog.BUILDINGS.length,
  );
  assert.ok(sites.length <= catalog.MAX_BUILDINGS);
  const errors = [];
  for (let i = 0; i < sites.length; i++) {
    const a = sites[i],
      edge = (k) => (k === 5 ? 2 : catalog.BUILDINGS[k].half);
    if (a.kind === 3) continue;
    for (const b of sites.slice(0, i)) {
      if (b.kind === 3) continue;
      if (
        Math.abs(a.x - b.x) <
          (a.kind === 33 ? 16 : edge(a.kind)) +
            (b.kind === 33 ? 16 : edge(b.kind)) &&
        Math.abs(a.z - b.z) < edge(a.kind) + edge(b.kind)
      )
        errors.push([a.kind, a.x, a.z, b.kind, b.x, b.z]);
    }
    if ([7, 8, 23].includes(a.kind) && !(a.mineLevel < 5))
      assert.ok(ids(28).some((i) => dist(a, sites[i]) <= 16));
    if (a.kind === 7) assert.ok(ids(14).some((i) => dist(a, sites[i]) <= 20));
  }
  assert.deepEqual(errors, []);
  assert.equal(ids(32).length, 2);
  assert.equal(ids(37).length, 2);
  assert.equal(ids(5).length, 20);
  assert.equal(ids(25).length, 13);
  for (const id of ids(5))
    assert.equal(
      ids(5).filter((i) => dist(sites[i], sites[id]) === 24).length,
      2,
    );
  const cover = ids(36).map((i) => sites[i]);
  for (let z = -60; z <= 60; z++)
    for (let x = -118; x <= 2; x++)
      assert.ok(
        cover.some((p) => dist(p, { x, z }) <= 37.25),
        "uncovered " + x + "," + z,
      );
});
test("Rail City dispatches tanks from both Vehicle Plants on every island, including the tree at the west exit", async () => {
  for (const kind of ["plains", "coast", "river", "triad", "crossroads"]) {
    const map = await generate(212558737, kind);
    const town = w.layoutOnMap(catalog.townLayout(6), map.field);
    const s = valley(6, map);
    s.restore_technologies(town.technologies);
    const plants = [];
    for (const b of town.buildings) {
      const id = s.restore_building(
        b.kind,
        b.x,
        b.z,
        b.rotation,
        1,
        1,
        b.span ?? 0,
      );
      if (b.kind === 22) plants.push({ ...b, id });
    }
    assert.equal(plants.length, 2);
    s.enable_raids(0);
    s.dev_grant_all();
    for (const b of plants) {
      assert.equal(
        s.set_rally(b.id, b.x - 7, b.z + 5),
        1,
        kind + " blocked driveway at " + b.x,
      );
      assert.equal(s.train(b.id, 16), 1);
    }
    for (let i = 0; i < 35 * 30; i++) s.step(1 / 30);
    assert.equal(s.unit_count(), 2, kind);
    // Without a crew, both drills rely on their direct feeds. A shortage
    // slows production but still lets both tanks leave on every map.
    assert.equal(s.grid_info(13), 0);
    assert.ok(Math.abs(s.grid_info(1) - 91.2) < 0.01, kind);
    assert.ok(s.grid_info(2) > s.grid_info(1));
    const coords = read(s, "state_ptr", 8);
    for (const b of plants)
      assert.ok(
        [0, 4].some(
          (i) => Math.hypot(coords[i] - b.x + 7, coords[i + 1] - b.z - 5) < 1,
        ),
        kind + " tank did not reach rally",
      );
  }
});

test("Staffed Rail city sustains two independent trains and full garrisons", async () => {
  const {
    instance: { exports: s },
  } = await WebAssembly.instantiate(await readFile("public/simulation.wasm"));
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++)
      if (w.terrainBlocked[z * GRID_SIZE + x]) s.set_blocked(x, z, 1);
  for (const r of w.resources)
    s.add_resource(
      w.resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      w.RESOURCE_CAPACITY[r.kind],
    );
  for (let n = 0; n < 6; n++) s.dev_advance();
  s.restore_technologies(technologies);
  for (const [id, b] of sites.entries()) {
    assert.equal(
      s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, b.span ?? 0),
      id,
    );
    if (b.mineLevel) s.restore_mine_level(id, b.mineLevel);
    if (b.routes)
      b.routes.forEach(
        (route, i) => route && s.set_trade_route(id, i, ...route),
      );
  }
  assert.equal(s.dev_rail_army(), 1);
  assert.equal(s.dev_rail_army(), 0, "cannot duplicate the convoy");
  s.step(0);
  assert.equal(s.unit_count(), 27);
  const count = s.unit_count();
  const details = new Float32Array(s.memory.buffer, s.details_ptr(), count * 5);
  const roles = Array.from({ length: count }, (_, i) => details[i * 5]);
  const seats = new Int32Array(s.memory.buffer, s.transport_ptr(), count * 2);
  const coords = new Float32Array(s.memory.buffer, s.state_ptr(), count * 4);
  const airport = ids(33)[0];
  const stands = [
    [20, -12.48, 0.62],
    [20, -8.54, 0.62],
    [21, -2, 3],
  ];
  const fleet = roles.flatMap((k, i) => (k === 20 || k === 21 ? [i] : []));
  assert.equal(fleet.length, stands.length);
  for (const [i, id] of fleet.entries()) {
    const [kind, dx, dz] = stands[i];
    assert.equal(roles[id], kind);
    assert.ok(Math.abs(coords[id * 4] - sites[airport].x - dx) < 0.01);
    assert.ok(Math.abs(coords[id * 4 + 1] - sites[airport].z - dz) < 0.01);
    assert.equal(coords[id * 4 + 3], 0, "stationary on the first frame");
    assert.equal(details[id * 5 + 3], 0, "parked at ground level");
  }
  const parking = [];
  assert.equal(roles.filter((k) => k === 16).length, 4);
  assert.equal(roles.filter((k) => k === 15).length, 4);
  for (const [id, kind] of roles.entries()) {
    if (kind === 15 || kind === 16) {
      const x = coords[4 * id],
        z = coords[4 * id + 1];
      assert.ok(
        parking.every((p) => Math.hypot(p.x - x, p.z - z) >= 2.9),
        "vehicles need their own parking spaces",
      );
      parking.push({ x, z });
    }
    if (kind === 15)
      assert.deepEqual(
        roles.filter((_, i) => seats[2 * i] === id && seats[2 * i + 1] === 1),
        [4, 19, 3, 3],
      );
  }
  for (const p of w.workerPositions) s.spawn_worker(p.x, p.z);
  s.enable_raids(0);
  const initial = [900, 750, 250, 300, 150, 100, 300, 120];
  initial.forEach((v, k) => s.dev_grant(k, v));
  assert.equal(s.dev_staff_layout(1), 0);
  s.step(0);
  const crew = () =>
    new Float32Array(s.memory.buffer, s.details_ptr(), 5 * s.unit_count());
  const trucks = Array.from({ length: s.unit_count() }, (_, i) => i).filter(
    (i) => crew()[5 * i] === 13,
  );
  const uncovered = ids(8).filter((i) => sites[i].x > -40);
  assert.deepEqual(
    trucks.map((i) => crew()[5 * i + 4]),
    uncovered,
  );
  assert.equal(trucks.length, 4);
  assert.equal(s.unit_count(), 192);
  assert.equal(s.train(airport, 20), -8);
  assert.equal(s.train(airport, 21), -8);
  const carrying = new Set(),
    delivered = new Set();
  const routes = new Set();
  for (let n = 0; n < 30 * 300; n++) {
    s.step(1 / 30);
    if (n % 15 === 0) {
      const row = crew();
      for (const i of trucks) {
        if (row[5 * i + 2] > 0) carrying.add(i);
        else if (carrying.has(i)) delivered.add(i);
      }
    }
    if (n % 30 === 0)
      for (const id of ids(28)) {
        const status = new Float32Array(
          s.memory.buffer,
          s.rail_report_ptr() + 16 * id,
          4,
        );
        if (status[0] === 12) routes.add(id);
      }
  }
  const stocks = initial.map((v, k) => s.stock(k) - v);
  console.log(
    "Rail city",
    sites.length,
    "sites",
    s.unit_count(),
    "staff and guards",
    routes.size,
    "returned lines, stock change",
    stocks,
  );
  assert.equal(routes.size, 2);
  assert.equal(s.grid_info(13), 2);
  assert.equal(s.grid_info(1), 120);
  assert.ok(s.grid_info(2) > 60 && s.grid_info(2) <= s.grid_info(1));
  assert.ok(s.grid_info(0) > 0);
  assert.ok(s.grid_info(10) > 120, "Tanker line restocks the grid");
  // Walk from the avenue to the hospital entrance after the city is populated.
  const hospital = sites[ids(9)[0]];
  const x = hospital.x + 7 * Math.sin(hospital.rotation),
    z = hospital.z + 7 * Math.cos(hospital.rotation);
  const visitor = s.spawn_kind(4, -26, 6);
  assert.equal(s.move_unit(visitor, x, z, 0), 1);
  for (let i = 0; i < 180; i++) s.step(1 / 30);
  const pos = new Float32Array(
    s.memory.buffer,
    s.state_ptr() + visitor * 16,
    2,
  );
  assert.ok(
    Math.hypot(pos[0] - x, pos[1] - z) < 0.6,
    "hospital entrance must be accessible from the avenue",
  );
  assert.equal(
    delivered.size,
    trucks.length,
    "each truck picks up and delivers freight",
  );
  for (const i of stocks.keys()) assert.ok(stocks[i] > 0, "stock " + i);
  for (const id of ids(7)) assert.equal(s.sawyers(id), 3);
  const towers = new Float32Array(
    s.memory.buffer,
    s.towers_ptr(),
    sites.length * 8,
  );
  const units = new Float32Array(
    s.memory.buffer,
    s.details_ptr(),
    s.unit_count() * 5,
  );
  assert.equal(ids(5).length, 20);
  for (const i of [...ids(5), ...ids(13)]) {
    const crew = Array.from(
      { length: 4 },
      (_, j) => units[towers[8 * i + j * 2] * 5],
    );
    assert.deepEqual(crew, ids(5).includes(i) ? [3, 3, 4, 19] : [3, 3, 3, 3]);
  }
  for (const i of [...ids(5), ...ids(13)])
    for (let seat = 0; seat < 4; seat++)
      assert.ok(
        towers[8 * i + 2 * seat] >= 0 && towers[8 * i + 2 * seat + 1] === 1,
      );
});
