import { GRID_SIZE, EDGE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const load = async (file) => {
  const r = await build({
    entryPoints: [file],
    bundle: true,
    format: "esm",
    write: false,
    platform: "node",
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(r.outputFiles[0].text).toString("base64")
  );
};
const { Roads } = await load("src/world/roads.ts");
const { bridgeSurface } = await load("src/world/bridge-profile.ts");
const { height } = await load("src/world/world.ts");
test("Both ends meet the actual deck at every span, including rotated and demolished bridges", () => {
  const road = new Roads(),
    nav = new Uint8Array(GRID_SIZE ** 2);
  const buildings = new Float32Array([1, -58, 0, 1, 3, 0, 0, 1, 0, 53, -9, 1]);
  const rotations = new Float32Array(3);
  for (const angle of [0, 0.42, -0.5]) {
    rotations[1] = angle;
    for (const span of [12, 26, 44]) {
      road.update(buildings, rotations, nav, () => span);
      const ends = road.entrances.filter((e) => e.bridge);
      assert.equal(ends.length, 2);
      for (const e of ends) {
        assert.ok(Math.abs(Math.hypot(e.x, e.z) - span / 2) < 0.001);
        assert.ok(
          Math.abs(e.x * Math.sin(angle) + e.z * Math.cos(angle)) < 0.001,
        );
        assert.ok(road.streets.get(e.id)?.length);
        assert.ok(!e.landing);
      }
      for (const id of road.streets.keys())
        assert.equal(road.navigation[id], 0);
    }
  }
  for (const progress of [0.95, -1]) {
    buildings[7] = progress;
    road.update(buildings, rotations, nav, () => 44);
    assert.equal(road.stats().bridgeEnds.length, 0);
    assert.deepEqual(road.navigation, nav);
  }
});
test("Rival streets follow sight and age, use their own gates and never open player navigation", () => {
  const r = new Roads(),
    nav = new Uint8Array(GRID_SIZE ** 2);
  const data = new Float32Array([1, -64, 4, 1, 0, -44, 4, 1]);
  const sites = [
    { kind: 1, x: 32, z: -5, rotation: 0 },
    { kind: 0, x: 69, z: -5, rotation: 0 },
    { kind: 11, x: 50, z: 0, rotation: Math.PI / 2 },
  ];
  const pointX = (i) => (i % GRID_SIZE) * 2 - EDGE;
  for (let i = 0; i < nav.length; i++)
    if (Math.abs(pointX(i) - 50) <= 1) nav[i] = 1;
  const run = (age, visible) =>
    r.update(data, new Float32Array(2), nav, () => 12, {
      sites: visible ? sites : [],
      age,
    });
  run(0, true);
  assert.ok(r.rivalStreets.size > 4);
  assert.ok([...r.streets.keys()].every((id) => pointX(id) < -38));
  assert.ok([...r.rivalStreets.keys()].every((id) => pointX(id) > 25));
  const crossing = [...r.rivalStreets.keys()].filter((i) => nav[i]);
  assert.equal(crossing.length, 2);
  const preference = r.routingPreferences();
  for (const id of crossing) assert.equal(preference[id], 0);
  assert.deepEqual(r.navigation, nav);
  run(6, true);
  assert.equal(r.stats().rivalAge, 6);
  run(6, false);
  assert.equal(r.stats().rivalCells, 0);
  assert.equal(r.rivalEntrances.length, 0);
  run(6, true);
  r.reset();
  assert.equal(r.stats().rivalCells, 0);
});
test("The Rail City bridge connects straight through the rival gate even with a competing road up the bank", () => {
  const road = new Roads(),
    nav = new Uint8Array(GRID_SIZE ** 2);
  const cell = (x, z) =>
    Math.floor((z + EDGE + 1) / 2) * GRID_SIZE + Math.floor((x + EDGE + 1) / 2);
  const data = new Float32Array([1, -10, -2, 1, 3, 40.758, 13, 1]);
  const sites = [
    [1, 116, 12, 0],
    [11, 96, 14, Math.PI / 2],
    [0, 59, -9, 0],
    [0, 96, -9, 0],
    [0, 116, -9, 0],
  ].map(([kind, x, z, rotation]) => ({ kind, x, z, rotation }));
  for (let z = -49; z < 47; z += 2)
    for (const x of [95, 97]) nav[cell(x, z)] = 1;
  road.update(data, new Float32Array(2), nav, () => 34, { sites, age: 6 });
  for (let x = 59; x <= 95; x += 2)
    assert.ok(
      road.rivalStreets.get(cell(x, 13))?.includes(cell(x + 2, 13)),
      "street at " + x,
    );
  assert.equal(road.navigation[cell(95, 13)], 1);
  assert.equal(road.navigation[cell(97, 13)], 1);
});
test("An exterior road links both side gates to the ramp without passing through the town", () => {
  const road = new Roads(),
    nav = new Uint8Array(GRID_SIZE ** 2);
  const cell = (x, z) =>
    Math.floor((z + EDGE + 1) / 2) * GRID_SIZE + Math.floor((x + EDGE + 1) / 2);
  const data = new Float32Array([1, -42, 0, 1, 3, 0, 1, 1]);
  const sites = [
    [1, 68, 0, 0],
    [11, 46, 2, Math.PI / 2],
    [11, 60, -34, 0],
    [11, 60, 34, 0],
  ].map(([kind, x, z, rotation]) => ({ kind, x, z, rotation }));
  for (let z = -35; z <= 35; z += 2)
    for (let x = 45; x <= 81; x += 2) {
      if (x <= 47 || x >= 79 || Math.abs(z) >= 33) nav[cell(x, z)] = 1;
    }
  nav[cell(59, -37)] = 1;
  road.update(data, new Float32Array(2), nav, () => 16, { sites, age: 6 });
  const graph = road.rivalStreets;
  const ramp = road.rivalEntrances.find((e) => e.bridge);
  const seen = new Set([ramp.id]);
  for (const id of seen)
    for (const next of graph.get(id) ?? []) if (!nav[next]) seen.add(next);
  for (const sign of [-1, 1]) {
    const lane = sign < 0 ? 61 : 59;
    const outside = cell(lane, sign * 39);
    assert.ok(seen.has(outside), "exterior connection on side " + sign);
    for (let z = 39; z > 33; z -= 2)
      assert.ok(
        graph.get(cell(lane, sign * z))?.includes(cell(lane, sign * (z - 2))),
      );
  }
  assert.ok(!seen.has(cell(67, 7)));
  assert.ok(!graph.has(cell(59, -37)));
  assert.equal(road.navigation[cell(61, -35)], 1);
});
test("A bridge landing on an empty bank does not create an unexplained cross-map street", () => {
  const road = new Roads(),
    nav = new Uint8Array(GRID_SIZE ** 2);
  const data = new Float32Array([1, -50, 0, 1, 3, 0, 0, 1]);
  road.update(data, new Float32Array(2), nav, () => 34);
  const lone = road.entrances.find((e) => e.landing);
  assert.ok(lone?.x === 17);
  assert.deepEqual(road.streets.get(lone.id), []);
  assert.equal(road.rivalStreets.size, 0);
});
test("block roads, driveways and worn paths reserve rail cells without affecting unit navigation", () => {
  for (const vertical of [false, true]) {
    const r = new Roads(),
      terrain = new Uint8Array(GRID_SIZE * GRID_SIZE);
    assert.equal(r.plan, "blocks");
    const site = (x, z) => (vertical ? [z, x] : [x, z]);
    const buildings = [
      1,
      ...site(-16, -6),
      0.99,
      0,
      ...site(16, 6),
      1,
      0,
      ...site(-16, 6),
      1,
      1,
      ...site(16, -6),
      1,
    ];
    const tracks = [];
    for (let n = -8; n <= 8; n += 4)
      tracks.push(29, ...site(n, 0), n ? 1 : 0.5);
    const rotations = new Float32Array(9);
    buildings[3] = 1;
    const run = () =>
      r.update(new Float32Array([...buildings, ...tracks]), rotations, terrain);
    run();
    run();
    r.wear.fill(0);
    for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
      const x = (i % GRID_SIZE) * 2 - EDGE,
        z = Math.floor(i / GRID_SIZE) * 2 - EDGE;
      if (Math.abs(x) < 20 && Math.abs(z) < 18) r.wear[i] = 1;
    }
    r.refreshTrails();
    assert.ok(r.streets.size > 0);
    const preference = r.routingPreferences();
    for (let i = 0; i < terrain.length; i++) {
      if (r.navigation[i]) {
        assert.equal(terrain[i], 0);
        assert.equal(preference[i], 0);
        assert.ok(!r.streets.has(i) && !r.trails.has(i));
      }
    }
    assert.equal(r.navigation.filter(Boolean).length, 20);
    assert.equal(r.tracks.length, 5);
    tracks.length = 0;
    run();
    assert.equal(r.navigation.filter(Boolean).length, 0);
    assert.equal(r.tracks.length, 0);
  }
});
test("planes, helicopters and drones neither create trails nor keep ground traffic trails alive", () => {
  const roads = new Roads();
  const units = new Float32Array(4 * 4);
  const details = new Float32Array(4 * 5);
  // Keep the ground vehicle between aircraft to check both snapshot strides.
  for (const [id, kind] of [20, 15, 21, 18].entries()) {
    details[id * 5] = kind;
    units[id * 4 + 1] = id * 12;
    units[id * 4 + 3] = 1;
  }
  const pass = () => {
    for (let x = 0; x <= 20; x += 2) {
      for (let i = 0; i < units.length; i += 4) units[i] = x;
      roads.track(units, details);
    }
  };
  for (let n = 0; n < 20; n++) pass();
  assert.equal(roads.wear.filter((v) => v > 0).length, 11);
  const peak = roads.wear.slice();
  units[7] = 0;
  units[1] = 12;
  roads.advance(29);
  pass();
  assert.deepEqual(roads.wear, peak);
  roads.advance(121);
  assert.equal(Math.max(...roads.wear), 0);
  pass();
  assert.equal(Math.max(...roads.wear), 0);
});
test("unused traffic paths fade after a grace period; fresh traffic renews them and building links remain", () => {
  const r = new Roads();
  for (let i = 0; i < 20; i++) {
    r.track(new Float32Array([0, 0, 0, 1]));
    r.track(new Float32Array([4, 0, 0, 1]));
  }
  const peak = Math.max(...r.wear);
  assert.equal(peak, 1);
  r.advance(29);
  assert.equal(Math.max(...r.wear), 1);
  r.advance(75);
  assert.ok(Math.max(...r.wear) <= 0.51 && Math.max(...r.wear) >= 0.49);
  r.track(new Float32Array([0, 0, 0, 1]));
  const refreshed =
    r.wear[Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)];
  r.advance(90);
  assert.equal(
    r.wear[Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)],
    refreshed,
  );
  r.links[0] = 0.75;
  r.advance(200);
  assert.equal(Math.max(...r.wear), 0);
  assert.equal(r.links[0], 0.75);
  assert.equal(r.routingPreferences()[0], 191);
  r.reset();
  assert.equal(Math.max(...r.wear), 0);
});
test("route preference follows the drawn trail and clears with it", () => {
  const roads = new Roads();
  const index = (x, z) => ((z + EDGE) / 2) * GRID_SIZE + (x + EDGE) / 2;
  for (let x = 1; x <= 21; x += 2)
    for (let z = 1; z <= 5; z += 2) roads.wear[index(x, z)] = 1;
  roads.refreshTrails();
  assert.ok(roads.trails.size > 0);
  const routing = roads.routingPreferences();
  for (let x = 1; x <= 21; x += 2)
    for (let z = 1; z <= 5; z += 2) {
      const expected = roads.trails.has(index(x, z)) ? 1 : 0;
      assert.equal(routing[index(x, z)], expected * 255);
      assert.equal(roads.strength(x, z), expected);
    }
  roads.advance(125);
  roads.refreshTrails();
  assert.equal(roads.trails.size, 0);
  assert.ok(!roads.routingPreferences().some(Boolean));
});
test("all bridge ages meet the bank continuously without a height step", () => {
  for (const age of [0, 1, 2])
    for (const a of [0, 0.4, 1.2]) {
      for (const z of [-1.5, 0, 1.5]) {
        let last = null;
        for (let x = -7; x <= 7; x += 0.025) {
          const y = bridgeSurface(x, z, 26, -4, a, age);
          if (last !== null) assert.ok(Math.abs(y - last) < 0.035);
          last = y;
        }
        for (const x of [-6.1, 6.1])
          assert.ok(
            Math.abs(
              bridgeSurface(x, z, 26, -4, a, age) -
                height(
                  26 + x * Math.cos(a) + z * Math.sin(a),
                  -4 - x * Math.sin(a) + z * Math.cos(a),
                ),
            ) < 1e-6,
          );
      }
    }
});
