import test from "node:test";
import assert from "node:assert/strict";
import { module, generate, valley } from "./support/battlefield.mjs";
import { catalog } from "../scripts/support/roster.mjs";

function town(age = 5, tech = 2 ** 26) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let i = 0; i < age; i++) s.dev_advance();
  s.restore_technologies(tech);
  s.enable_raids(0);
  s.add_starting_building(28, 0, 0, 0);
  s.add_starting_building(1, 20, 0, 0);
  return s;
}
function run(s, seconds) {
  for (let i = 0; i < Math.round(30 * seconds); i++) s.step(1 / 30);
}
function fund(s, wood = 480, coal = 8) {
  s.dev_grant(0, wood);
  s.dev_grant(1, 100);
  s.dev_grant(7, coal);
}

test("The timetable holds both trains at the pier for a complete turn and hoist cycle", async () => {
  const { coastalRoute, freightPier, coastProgress, harborMotion } =
    await generate(17, "river");
  for (const east of [false, true]) {
    const sign = east ? 1 : -1;
    const buildings = new Float32Array([
      28,
      sign * 120,
      0,
      1,
      0,
      sign * 138,
      0,
      1,
    ]);
    const route = coastalRoute(buildings, 0, east);
    const end = route.points.at(-1);
    assert.equal(end.x, freightPier(east).x);
    assert.equal(end.z, freightPier(east).z);
    assert.equal(route.tunnels, 1);
    assert.ok(Math.abs(Math.sin(end.yaw) - sign) < 0.001);
  }
  assert.equal(coastProgress(0), 0);
  assert.equal(coastProgress(1), 0);
  for (const p of [0.35, 0.4, 0.5, 0.6, 0.65])
    assert.equal(coastProgress(p), 1);
  assert.equal(harborMotion(0.35).angle, 0);
  assert.equal(harborMotion(0.65).angle, Math.PI);
  assert.equal(harborMotion(0.5).z, 10.25);
  for (const p of [0.35, 0.65]) {
    assert.equal(harborMotion(p).lift, 0);
    assert.equal(harborMotion(p).z, 0);
  }
});

test("Pier contract protects reserve, charges at departure and settles partial lots once", () => {
  const s = town();
  assert.equal(s.freight_order(0, 0, 3, 300, 0), -1);
  fund(s);
  assert.equal(s.freight_order(0, 0, 3, 300, 0), 1);
  assert.equal(s.stock(0), 360);
  assert.equal(s.stock(1), 40);
  run(s, 3);
  assert.equal(s.stock(0), 360);
  run(s, 2);
  assert.equal(s.stock(0), 300);
  assert.equal(s.stock(7), 6);
  assert.equal(s.freight_info(6), 3);
  assert.equal(s.freight_order(0, 0, 4, 0, 0), -2);
  assert.equal(s.stock(3), 0);
  run(s, 24);
  assert.equal(s.stock(3), 18);
  assert.equal(s.freight_info(15), 18);
  run(s, 63);
  assert.equal(s.stock(3), 18);
  assert.equal(s.freight_info(15), 0);
  assert.equal(s.freight_info(5), 3);
  assert.equal(s.stock(7), 6);
});
test("A broken feeder holds cargo until restored and destroying a terminal refunds it only once", () => {
  const s = town();
  fund(s, 1100);
  const track = s.add_starting_building(29, 8, 0, 0);
  assert.equal(s.freight_order(0, 0, 3, 300, 0), 1);
  run(s, 8);
  assert.equal(s.freight_info(6), 10);
  assert.equal(s.demolish(track), 1);
  const progress = s.freight_info(7);
  run(s, 32);
  assert.equal(s.freight_info(5), 6);
  assert.equal(s.freight_info(7), progress);
  assert.equal(s.stock(3), 0);
  s.add_starting_building(29, 8, 0, 0);
  run(s, 22);
  assert.equal(s.stock(3), 60);
  run(s, 5);
  assert.equal(s.stock(0), 580);
  assert.equal(s.demolish(0), 1);
  assert.equal(s.stock(0), 780);
  assert.equal(s.freight_info(0), -1);
  run(s, 65);
  assert.equal(s.stock(3), 60);
  assert.equal(s.stock(0), 780);
});
test("Fuel, reserve and pause orders also apply to coal exports", () => {
  const s = town();
  fund(s, 800, 1);
  assert.equal(s.freight_order(0, 7, 3, 12, 0), 1);
  run(s, 5);
  assert.equal(s.freight_info(5), 4);
  s.dev_grant(7, 24);
  run(s, 1);
  assert.equal(s.freight_info(5), 3);
  s.dev_grant(7, 1);
  run(s, 1);
  assert.equal(s.stock(7), 12);
  s.freight_order(0, 7, 3, 12, 1);
  s.dev_grant(7, 50);
  run(s, 65);
  assert.equal(s.stock(3), 6);
  assert.equal(s.freight_info(5), 2);
  s.freight_order(0, 7, 3, 12, 2);
  run(s, 26);
  assert.equal(s.stock(7), 12);
  assert.equal(s.stock(3), 30);
});
test("Research gates links and moving the contract cannot double the departure rate", () => {
  const locked = town(5, 0);
  fund(locked);
  assert.equal(locked.freight_order(0, 0, 3, 300, 0), 0);
  const s = town();
  fund(s, 2000);
  s.dev_grant(1, 1000);

  const alt = s.add_starting_building(28, 36, 0, 0);
  for (const [f, t] of [
    [0, 0],
    [0, 9],
    [8, 0],
  ])
    assert.equal(s.freight_order(0, f, t, 0, 0), 0);
  assert.equal(s.freight_order(0, 0, 3, 300, 0), 1);
  run(s, 30);
  assert.equal(s.stock(3), 60);
  assert.equal(s.freight_order(alt, 0, 3, 300, 0), 1);
  run(s, 30);
  assert.equal(s.stock(3), 60);
  assert.equal(s.stock(7), 6);
  run(s, 30);
  assert.equal(s.stock(3), 120);
});
test("Oil-fired steam reaches the pier without coal, paying exactly once at departure", () => {
  const s = town(5, 2 ** 45 + 2 ** 26);
  s.add_starting_building(37, 36, 0, 0);
  fund(s, 1000, 0);
  assert.equal(s.freight_order(0, 0, 3, 300, 0), 1);
  run(s, 10);
  assert.equal(s.freight_info(5), 4);
  run(s, 5);
  assert.equal(s.freight_info(5), 7);
  assert.equal(s.grid_info(11), 8);
  assert.equal(s.freight_info(9), 20);
  run(s, 20);
  assert.equal(s.stock(3), 60);
  assert.equal(s.stock(7), 0);
  assert.equal(s.grid_info(11), 8);
});
test("Modern traction keeps running on backup and speeds up with city power", () => {
  for (const powered of [false, true]) {
    const s = town(6);
    fund(s, 1000, 0);
    if (powered) s.add_starting_building(32, 40, 0, 0);
    assert.equal(s.freight_order(0, 0, 6, 400, 0), 1);
    run(s, 24);
    assert.equal(s.stock(6), powered ? 40 : 0);
    run(s, 12);
    assert.equal(s.stock(6), 40);
  }
});
test("Steam Junction and Rail City ship on all five islands", async () => {
  for (const kind of ["plains", "coast", "river", "triad", "crossroads"]) {
    const map = await generate(3279527557, kind);
    for (const age of [5, 6]) {
      const plan = map.layoutOnMap(catalog.townLayout(age), map.field);
      const s = valley(age, map);
      s.restore_technologies(plan.technologies);
      let id = -1;
      for (const b of plan.buildings) {
        const index = s.restore_building(
          b.kind,
          b.x,
          b.z,
          b.rotation,
          1,
          1,
          b.span ?? 0,
        );
        if (b.coastal) id = index;
      }
      const c = plan.buildings[id].coastal;
      assert.deepEqual(c, age === 5 ? [0, 3, 300, true] : [0, 6, 400, true]);
      assert.equal(s.freight_order(id, c[0], c[1], c[2], 3), 1);
      fund(s, 1000, 100);
      s.enable_raids(0);
      run(s, 40);
      assert.equal(s.freight_info(10), 10, kind + " age " + age);
      assert.equal(s.stock(c[1]), age === 5 ? 60 : 40);
    }
  }
});
