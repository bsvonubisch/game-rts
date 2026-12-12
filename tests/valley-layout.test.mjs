import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";

const result = await build({
  stdin: {
    contents: `
  export * from "./src/world/world";
  export * from "./src/world/river";
  export * from "./src/game/layout";
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const w = await import(
  "data:text/javascript;base64," +
    Buffer.from(result.outputFiles[0].text).toString("base64")
);
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
function valley(age) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let i = 0; i < w.terrainBlocked.length; i++)
    if (w.terrainBlocked[i])
      s.set_blocked(i % w.GRID_SIZE, Math.floor(i / w.GRID_SIZE), 1);
  for (const r of w.resources)
    s.add_resource(
      w.resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      w.RESOURCE_CAPACITY[r.kind],
    );
  for (let i = 0; i < age; i++) s.dev_advance();
  return s;
}
function read(s, name, n) {
  return Array.from(new Float32Array(s.memory.buffer, s[name](), n));
}
test("saved towns migrate once, retaining western sites, eastern rallies and custom spans", () => {
  const legacy = {
    version: 1,
    age: 2,
    buildings: [
      { kind: 1, x: -10, z: -2, rally: [46, 4] },
      { kind: 3, x: w.oldRiverX(13), z: 13 },
      { kind: 0, x: 60, z: 12 },
    ].map((b) => ({ ...b, health: 1, progress: 1, rotation: 0 })),
  };
  assert.ok(w.validLayout(legacy));
  const migrated = w.adaptLayout(legacy);
  assert.equal(migrated.buildings[0].x, -10);
  assert.equal(migrated.buildings[2].x, 60 + w.EAST_SHIFT);
  assert.deepEqual(migrated.buildings[0].rally, [46 + w.EAST_SHIFT, 4]);
  assert.equal(migrated.buildings[1].span, w.startingBuildings[2].span);
  migrated.buildings[1].span += 2;
  assert.ok(w.validLayout(migrated));
  assert.deepEqual(w.adaptLayout(migrated), migrated);
  migrated.buildings[1].span = 999;
  assert.ok(!w.validLayout(migrated));
});
test("variable bridges require dry ends, preserve custom lengths and can be rebuilt on a new bend", () => {
  const s = valley(2);
  const a = w.crossing(-4, 0),
    b = w.crossing(13, 0);
  assert.notEqual(a.span, b.span);
  for (const p of [a, b]) {
    assert.equal(s.can_place_rotated(3, p.x, p.z, 0, 12), 0);
    assert.equal(s.can_place_rotated(3, p.x, p.z, 0, 46), 0);
    assert.equal(s.can_place_rotated(3, p.x, p.z, 0, p.span), 1);
  }
  assert.equal(s.add_starting_building(1, -10, -2, 0), 0);
  assert.equal(s.restore_building(3, a.x, a.z, 0, 1, 1, a.span + 2), 1);
  s.step(0);
  const layout = w.captureLayout(
    2,
    new Float32Array(s.memory.buffer, s.buildings_ptr(), 8),
    read(s, "rotations_ptr", 2),
    read(s, "building_health_ptr", 4),
    new Float32Array(6),
    read(s, "workplaces_ptr", 20),
  );
  assert.equal(layout.buildings[1].span, a.span + 2);
  assert.equal(s.relocate_building(1, b.x, b.z, 0, b.span), 1);
  s.step(0);
  assert.equal(read(s, "workplaces_ptr", 20)[19], b.span);
  s.spawn(b.x + b.span / 2 - 2, b.z);
  assert.equal(s.demolish(1), 3);
});
test("load staffed fills completed industry, researchers and tower crews without advancing the clock", () => {
  const s = valley(5);
  for (const [kind, x, z, progress = 1] of [
    [1, -10, -2],
    [0, -19, -1],
    [0, -27, -1],
    [0, -35, -1],
    [5, 21, 7],
    [13, 0, 13],
    [15, -14, 16],
    [7, -30, 16],
    [8, -42, 16],
    [5, -42, 30, 0.5],
  ])
    assert.ok(s.restore_building(kind, x, z, 0, progress, 1) >= 0);
  s.restore_mine_level(8, 5);
  for (const p of w.workerPositions) s.spawn_worker(p.x, p.z);
  assert.equal(s.dev_staff_layout(), 0);
  s.step(0);
  assert.equal(s.unit_count(), 19);
  const employees = read(s, "workplaces_ptr", 100),
    g = read(s, "towers_ptr", 80);
  const crew = (id) =>
    [0, 1, 2, 3].filter((slot) => g[id * 8 + slot * 2 + 1] === 1).length;
  assert.deepEqual([crew(4), crew(5), crew(9)], [4, 4, 0]);
  for (const id of [7, 8])
    assert.equal(
      [1, 3, 5, 7].filter((i) => employees[10 * id + i] >= 0).length,
      id === 7 ? 3 : 4,
    );
  assert.equal(s.stock(0), 0);
});
test("matched towns respect housing and start with equally staffed towers outside firing range", () => {
  for (const [age, houses, expected] of [
    [2, 4, 4],
    [5, 1, 0],
    [5, 2, 2],
    [5, 2, 4],
  ]) {
    const s = valley(age);
    for (const b of w.startingBuildings)
      s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
    for (let i = 1; i < houses; i++)
      s.add_starting_building(0, -19 - i * 8, -1, 0);
    for (const z of [7, 19]) s.add_starting_building(5, 21, z, 0);
    for (const p of w.spawnPositions(5)) s.spawn(p.x, p.z);
    for (const p of w.workerPositions) s.spawn_worker(p.x, p.z);
    if (expected === 2) for (let i = 0; i < 4; i++) s.spawn(-40 + i * 2, -25);
    const vacant = s.dev_staff_layout();
    assert.equal(vacant, 8 - expected * 2);
    assert.equal(s.unit_count(), 8 + expected * 2 + (expected === 2 ? 4 : 0));
    s.enable_raids(1);
    assert.equal(s.dev_grow_rival(0, 1), 1);
    for (let i = 0; i < 90; i++) s.step(1 / 30);
    const n = s.enemy_count(),
      town = read(s, "enemy_town_ptr", 8 + n * 4),
      info = read(s, "enemy_info_ptr", n * 3),
      e = read(s, "enemies_ptr", n * 8);
    const ids = Array.from({ length: n }, (_, i) => i);
    for (const id of ids.filter((i) => info[3 * i] === 21)) {
      assert.ok(e[8 * id] - 21 > 42);
      assert.equal(
        ids.filter(
          (i) =>
            info[3 * i] === 3 &&
            town[9 + i * 4] === 4 &&
            town[10 + i * 4] === id,
        ).length,
        expected,
      );
    }
    const hp = read(s, "building_health_ptr", s.building_count() * 2);
    for (let i = 0; i < hp.length; i += 2) assert.equal(hp[i], hp[i + 1]);
    for (const i of ids.filter((i) =>
      [8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 23, 24].includes(info[3 * i]),
    )) {
      const x = e[i * 8],
        z = e[i * 8 + 1];
      assert.ok(
        x > (z > 2 && z < 26 ? 68 : 64) && x < 108 && z > -38 && z < 46,
        "site outside the wall",
      );
    }
  }
});
