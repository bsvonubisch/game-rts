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
async function generate(seed) {
  const bundle =
    'const location={search:"?seed=' +
    seed +
    '"};\n' +
    result.outputFiles[0].text;
  return import(
    "data:text/javascript;base64," + Buffer.from(bundle).toString("base64")
  );
}
const world = await generate(0);
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
function valley(age, w = world) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let i = 0; i < w.terrainBlocked.length; i++)
    if (w.terrainBlocked[i])
      s.set_blocked(i % w.GRID_SIZE, Math.floor(i / w.GRID_SIZE), 1);
  for (const z of w.fordRows) s.add_ford(w.riverX(z) - w.riverHalfWidth(z), z);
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
const w = world;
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
        x > (z > 2 && z < 26 ? 96 : 92) && x < 136 && z > -38 && z < 46,
        "site outside the wall",
      );
    }
  }
});

test("both shallow crossings stay open without a bridge, and cannot be built on", () => {
  const s = valley(0);
  for (const z of w.fordRows) {
    const x = w.riverX(z);
    assert.equal(s.can_place(0, x, z), 0);
    const id = s.spawn(x + 19, z);
    assert.equal(s.move_unit(id, x - 19, z, 0), 1);
    for (let i = 0; i < 600; i++) s.step(1 / 30);
    assert.ok(read(s, "state_ptr", s.unit_count() * 4)[id * 4] < x - 12);
  }
});

test("a paid raid bypasses a bridge guarded by two full towers and reaches the village", () => {
  const s = valley(2);
  for (const b of w.ironTown.buildings)
    s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
  assert.equal(s.dev_staff_layout(), 0);
  s.enable_raids(1);
  let crossed = false,
    reached = false;
  for (let i = 0; i < 2300 && !reached; i++) {
    s.step(0.1);
    if (!s.raid_wave()) continue;
    const es = read(s, "enemies_ptr", s.enemy_count() * 8);
    for (let j = 0; j < es.length; j += 8) {
      if (es[j + 3] <= 0) continue;
      const x = es[j],
        z = es[j + 1];
      if (Math.abs(x - w.riverX(z)) < 5) {
        assert.ok(w.fordDistance(z) < 4.01, "walked into the bridge defenses");
        crossed = true;
      }
      if (x < 10 && Math.abs(z) < 24) reached = true;
    }
  }
  assert.ok(crossed);
  assert.ok(reached);
});

test("random valleys fit the starter town and keep a dry approach at both ends of each ford", async () => {
  const shapes = new Set();
  for (const seed of [1, 2, 7, 17, 101, 989, 9234, 2074489480, 4294967295]) {
    const map = await generate(seed);
    assert.equal(map.mapSeed, seed);
    shapes.add([map.riverX(-80), map.riverX(80), ...map.fordRows].join());
    const s = valley(2, map);
    for (const b of map.ironTown.buildings) {
      assert.ok(
        s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, b.span) >= 0,
        "site " + b.kind + " seed " + seed,
      );
    }
    const deck = map.startingBuildings[2];
    for (const side of [-1, 1])
      for (const dz of [-2, 0, 2]) {
        assert.ok(
          Math.abs(deck.x + (side * deck.span) / 2 - map.riverX(deck.z + dz)) >
            map.riverHalfWidth(deck.z + dz),
        );
      }
    for (const z of map.fordRows) {
      const x = map.riverX(z);
      const id = s.spawn(x + 18, z);
      assert.equal(s.move_unit(id, x - 18, z, 0), 1);
      for (let i = 0; i < 160; i++) s.step(0.1);
      assert.ok(
        read(s, "state_ptr", s.unit_count() * 4)[id * 4] < x - 11,
        "ford at " + z + " seed " + seed,
      );
    }
  }
  assert.equal(shapes.size, 9);
});

test("a full 256-structure layout round trips, rejects overflow atomically and reuses a demolished slot", () => {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  s.dev_advance();
  s.dev_advance();
  s.dev_grant(0, 5000);
  s.dev_grant(1, 5000);
  s.spawn_worker(0, 0);
  for (let i = 0; i < 255; i++) {
    const x = -130 + (i % 17) * 8,
      z = -131 + Math.floor(i / 17) * 8;
    assert.equal(s.restore_building(i ? 0 : 1, x, z, 0, 1, 1, 0), i);
  }
  s.start_line();
  for (const x of [0, 4]) s.line_piece(10, x, 20, 0, -1);
  const stock = s.stock(1);
  assert.equal(s.build_line(0), -6);
  assert.equal(s.stock(1), stock);
  assert.equal(s.building_count(), 255);
  assert.equal(s.build(0, 0, 0, 12), 255);
  assert.equal(s.build(0, 0, 12, 12), -6);
  assert.equal(s.demolish(200), 1);
  assert.equal(s.build(0, 0, 12, 12), 200);
  s.step(0);
  const layout = w.captureLayout(
    2,
    new Float32Array(s.memory.buffer, s.buildings_ptr(), 256 * 4),
    read(s, "rotations_ptr", 256),
    read(s, "building_health_ptr", 512),
    new Float32Array(768),
  );
  assert.equal(layout.buildings.length, 256);
  assert.ok(w.validLayout(layout));
  assert.ok(
    !w.validLayout({
      ...layout,
      buildings: [...layout.buildings, layout.buildings[1]],
    }),
  );
  s.init();
  s.dev_advance();
  s.dev_advance();
  for (const [id, b] of layout.buildings.entries())
    assert.equal(
      s.restore_building(
        b.kind,
        b.x,
        b.z,
        b.rotation,
        b.progress,
        b.health,
        b.span,
      ),
      id,
    );
  s.step(0);
  assert.equal(s.building_count(), 256);
  assert.deepEqual(
    read(s, "buildings_ptr", 256 * 4).slice(800, 803),
    [0, 12, 12],
  );
});
