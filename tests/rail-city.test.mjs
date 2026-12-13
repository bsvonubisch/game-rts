import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { catalog } from "../scripts/support/roster.mjs";
import { GRID_SIZE } from "./support/map.mjs";
import { build } from "esbuild";
const b = await build({
  entryPoints: ["src/world/world.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const w = await import(
  "data:text/javascript;base64," +
    Buffer.from(b.outputFiles[0].text).toString("base64")
);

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
    if (a.kind === 22 || a.kind === 26)
      assert.ok(ids(32).some((i) => dist(a, sites[i]) <= 22));
    if ([7, 8, 23].includes(a.kind) && !(a.mineLevel < 5))
      assert.ok(ids(28).some((i) => dist(a, sites[i]) <= 16));
    if (a.kind === 7) assert.ok(ids(14).some((i) => dist(a, sites[i]) <= 20));
  }
  assert.deepEqual(errors, []);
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
  assert.equal(s.unit_count(), 24);
  const roles = Array.from(
    { length: 24 },
    (_, i) => new Float32Array(s.memory.buffer, s.details_ptr(), 120)[i * 5],
  );
  const seats = new Int32Array(s.memory.buffer, s.transport_ptr(), 48);
  const coords = new Float32Array(s.memory.buffer, s.state_ptr(), 96);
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
  assert.equal(s.unit_count(), 208);
  const routes = new Set();
  for (let n = 0; n < 30 * 300; n++) {
    s.step(1 / 30);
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
