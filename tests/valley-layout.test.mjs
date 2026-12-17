import test from "node:test";
import assert from "node:assert/strict";
import {
  generate,
  module,
  valley,
  world,
  read,
} from "./support/battlefield.mjs";
const w = world;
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
      [
        8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 23, 24, 25, 26, 27, 29, 30, 31,
        32, 33, 34, 35, 36, 37,
      ].includes(info[3 * i]),
    )) {
      const x = e[i * 8],
        z = e[i * 8 + 1];
      assert.ok(
        x > (z > 2 && z < 26 ? 96 : 92) &&
          x < 136 &&
          z > -50 &&
          z !== 46 &&
          z < 118,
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

test("regular and shuffled islands split usable terrain, expansion room and supplies equally", async () => {
  for (const kind of ["plains", "coast", "river"]) {
    for (const seed of [0, 17, 191, 4294967295]) {
      const m = await generate(seed, kind);
      const { field, terrainBlocked, GRID_SIZE: n } = m;
      const land = [0, 0],
        inland = [0, 0];
      for (let i = 0; i < terrainBlocked.length; i++) {
        const x = (i % n) * 2 - n + 1,
          z = Math.floor(i / n) * 2 - n + 1;
        const side = Number(x > 0);
        if (!terrainBlocked[i]) land[side]++;
        if (field.clearance(x, z) > 6) inland[side]++;
      }
      assert.equal(land[0], land[1], kind + " land, seed " + seed);
      assert.equal(inland[0], inland[1], kind + " inland, seed " + seed);
      const supplies = (side) =>
        m.resources
          .filter((r) => r.x * side > 0)
          .map((r) => [r.kind, Math.abs(r.x), r.z, r.radius]);
      assert.deepEqual(supplies(-1), supplies(1));
      // Central contestable deposits are a bonus. Each side needs the full
      // inland belt to fund its walls and advance without crossing the map.
      const quarries = m.resources.filter(
        (r) => r.kind === "rock" && r.x >= 20,
      );
      assert.ok(quarries.length >= 10, kind + " inland quarries, seed " + seed);
      for (const r of quarries) assert.ok(field.clearance(r.x, r.z) >= 5);
      const home = m.startingBuildings.find((b) => b.kind === 1);
      const s = valley(0, m);
      for (const b of m.startingBuildings)
        s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
      s.enable_raids(0);
      s.step(0.1);
      assert.deepEqual(
        read(s, "enemies_ptr", 2),
        [-home.x, home.z],
        "mirrored storehouses",
      );
      if (kind === "river") {
        assert.equal(m.startingBuildings[2].x, 0);
        for (const z of m.fordRows) assert.equal(Math.abs(m.riverX(z)), 0);
      }
    }
  }
});

test("an old seed-zero town moves once with its rally points and refitted bridges", async () => {
  const m = await generate(0);
  const old = structuredClone(world.ironTown);
  old.buildings[1].rally = [-7, 9];
  old.buildings.push({
    ...old.buildings[2],
    ...world.crossing(-36, 0),
    span: 40,
  });
  const before = structuredClone(old);
  const copy = m.layoutOnMap(old, m.field);
  assert.ok(m.validLayout(copy));
  assert.equal(copy.version, 3);
  assert.equal(copy.buildings[1].x, -84);
  assert.deepEqual(copy.buildings[1].rally, [-81, 9]);
  const bridges = copy.buildings.filter((b) => b.kind === 3);
  assert.deepEqual(
    bridges.map((b) => b.z),
    [13, -36],
  );
  assert.equal(bridges[1].span, 40);
  assert.deepEqual(m.layoutOnMap(copy, m.field), copy);
  assert.deepEqual(old, before);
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

test("a legacy river town loads on all maps without editing its saved bridges or rally points", async () => {
  const saved = structuredClone(world.ironTown);
  delete saved.map;
  saved.buildings[1].rally = [-7, 9];
  const before = structuredClone(saved);
  for (const kind of ["plains", "coast"]) {
    const target = await generate(17, kind);
    const copy = world.layoutOnMap(saved, target.field);
    assert.ok(world.validLayout(copy));
    assert.equal(copy.map, kind);
    assert.equal(copy.seed, 17);
    assert.deepEqual(copy.buildings[1].rally, [-81, 9]);
    assert.deepEqual(
      copy.buildings,
      saved.buildings
        .filter((b) => b.kind !== 3)
        .map((b) => ({
          ...b,
          x: b.x - 74,
          ...(b.rally ? { rally: [-81, 9] } : {}),
        })),
    );
    const river = await generate(43);
    const back = target.layoutOnMap(copy, river.field);
    assert.ok(world.validLayout(back));
    const bridge = back.buildings.find((b) => b.kind === 3);
    assert.deepEqual(bridge, {
      kind: 3,
      ...river.crossing(13, 0),
      rotation: 0,
      progress: 1,
      health: 1,
    });
  }
  assert.deepEqual(saved, before);
  assert.deepEqual(world.layoutOnMap(saved, world.field), before);
});

test("transferring a town preserves the destination's untouched quarry", async () => {
  const m = await generate(17, "plains");
  const layout = structuredClone(world.ironTown);
  const quarry = m.resources.find((r) => r.kind === "rock" && r.x === -98);
  layout.buildings.push({
    ...layout.buildings[0],
    x: quarry.x + 74,
    z: quarry.z,
  });
  const copy = world.layoutOnMap(layout, m.field);
  assert.ok(copy);
  const b = copy.buildings.at(-1);
  assert.ok(Math.max(Math.abs(b.x - quarry.x), Math.abs(b.z - quarry.z)) > 5.4);
  assert.equal(layout.buildings.at(-1).x, quarry.x + 74);
});
test("cross-map placement shifts the entire town inland and refuses impossible fits", async () => {
  const coast = await generate(17, "coast");
  const plain = await generate(17, "plains");
  const layout = structuredClone(plain.ironTown);
  const house = {
    ...layout.buildings[0],
    x: -84,
    z: -163,
    rotation: Math.PI / 4,
  };
  layout.buildings.push(house);
  const copy = world.layoutOnMap(layout, coast.field);
  assert.ok(world.validLayout(copy));
  const dz = copy.buildings[0].z - layout.buildings[0].z;
  assert.ok(dz > 0 && dz % 2 === 0);
  assert.ok(
    copy.buildings.every(
      (b, i) =>
        b.z === layout.buildings[i].z + dz &&
        coast.field.distance(b.x, b.z) > 4,
    ),
  );
  layout.buildings.push({ ...house, z: 163 });
  assert.equal(world.layoutOnMap(layout, coast.field), undefined);
  assert.ok(world.validLayout(layout));
});

test("a rival growing from scratch reaches Modern, builds its airport and keeps its workers busy with raids off", () => {
  const s = valley(6);
  s.enable_raids(0);
  let modern,
    airport,
    idle = 0,
    workers = 0;
  for (let second = 10; second <= 4800; second += 10) {
    for (let i = 0; i < 100; i++) s.step(0.1);
    const n = s.enemy_count();
    const town = read(s, "enemy_town_ptr", 8 + 4 * n);
    if (town.at(-1) !== 6) continue;
    modern ??= second;
    const kinds = read(s, "enemy_info_ptr", 3 * n);
    for (let i = 0; i < n; i++) {
      if (kinds[3 * i] === 35 && town[7 + 4 * i] !== 6) airport ??= second;
      if (second > 4500 && kinds[3 * i] === 1) {
        workers++;
        if (town[7 + 4 * i] === 0) idle++;
      }
    }
  }
  assert.ok(
    airport - modern <= 180,
    "airport completed within three minutes of reaching Modern",
  );
  assert.ok(
    workers > 0 && idle / workers < 0.2,
    "fewer than one in five workers idle on average",
  );
  assert.equal(s.raid_wave(), 0);
});

test("mountains rise on blocked ground and leave all three islands' crossings flat", async () => {
  for (const kind of ["plains", "coast", "river"]) {
    const m = await generate(2273000652, kind);
    const { ridges, fronts, fordRows } = m.field;
    assert.ok(ridges.length > 0);
    for (const { x, z } of ridges) {
      assert.ok(m.isBlocked(x, z));
      assert.ok(m.height(x, z) > 6, kind + " summit near " + x + "," + z);
    }
    for (const r of m.resources) assert.ok(m.field.rockDistance(r.x, r.z) > 4);
    for (const row of [...fronts.map(([z]) => z), ...fordRows]) {
      for (let x = m.field.homeX; x <= m.field.rivalX; x += 2)
        assert.ok(m.height(x, row) < 0.5);
    }
  }
});

test("the rival funds an Industrial town and adds a working airport in Modern on every battlefield", async () => {
  for (const kind of ["river", "plains", "coast"]) {
    const m = await generate(17, kind);
    const s = valley(5, m);
    s.enable_raids(0);
    s.step(0);
    assert.equal(s.dev_grow_rival(0, 1), 1, kind);
    s.step(0);
    const town = read(s, "enemy_town_ptr", 8 + 4 * s.enemy_count());
    assert.equal(town.at(-1), 5, kind);
    assert.equal(town[3], 25);
    const complete = (kind) => {
      const n = s.enemy_count();
      const sites = read(s, "enemy_info_ptr", 3 * n);
      const state = read(s, "enemy_town_ptr", 8 + 4 * n);
      return sites.some(
        (k, i) => i % 3 === 0 && k === kind && state[7 + 4 * (i / 3)] !== 6,
      );
    };
    assert.ok(complete(33) && complete(37) && !complete(35), kind);
    assert.equal(s.dev_grow_rival(1, 1), 1, kind);
    s.step(0);
    assert.ok(complete(35), kind);
    assert.equal(s.raid_wave(), 0);
  }
});

for (const kind of ["plains", "coast"]) {
  test(
    kind + " has balanced resources, room for both towns and broad land routes",
    async () => {
      for (const seed of [0, 17, 191, 52371, 4294967295]) {
        const m = await generate(seed, kind),
          f = m.field;
        assert.equal(m.startingBuildings.length, 2);
        assert.equal(m.fordRows.length, 0);
        assert.equal(m.ironTown.map, kind);
        assert.equal(m.validLayout(m.ironTown), true);
        for (const [x, z] of [
          [f.homeX, 3],
          [f.rivalX, 17],
        ]) {
          const local = m.resources.filter(
            (r) => Math.hypot(r.x - x, r.z - z) < 40,
          );
          assert.ok(
            local.filter((r) => r.kind === "rock").length >= 6,
            "stone reserve",
          );
          for (const type of ["tree", "rock"])
            assert.ok(
              local.some(
                (r) => r.kind === type && Math.hypot(r.x - x, r.z - z) < 18,
              ),
              "first trip " + type,
            );
        }
        assert.ok(m.terrainBlocked.some(Boolean));
        for (const node of m.resources) {
          assert.ok(f.distance(node.x, node.z) > 4, "dry " + node.kind);
          assert.ok(
            m.resources.some(
              (p) => p.x === -node.x && p.z === node.z && p.kind === node.kind,
            ),
          );
        }
        for (const type of ["rock", "tree", "iron", "bronze", "sulfur", "coal"])
          assert.ok(
            m.resources.some(
              (p) => p.kind === type && Math.hypot(p.x - f.homeX, p.z + 2) < 55,
            ),
            type,
          );
        // Every outer edge is sea. Across the middle, each pass must
        // stay open between the settlements even after shuffling the terrain.
        for (let v = -175; v <= 175; v += 2)
          for (const edge of [-175, 175]) {
            assert.ok(f.distance(v, edge) < 0 && f.distance(edge, v) < 0);
          }
        assert.equal(f.fronts.length, kind === "coast" ? 2 : 3);
        for (const [z] of f.fronts)
          for (let x = f.homeX; x <= f.rivalX; x += 2)
            assert.ok(
              f.clearance(x, z) > 1,
              kind + " blocked passage at " + x + "," + z,
            );
        assert.ok(f.clearance(0, 39) < 0);
        const s = valley(2, m);
        for (const b of m.ironTown.buildings) {
          assert.ok(
            s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, b.span) >= 0,
            kind + " blocked preset " + b.kind + " seed " + seed,
          );
        }
        assert.equal(s.dev_staff_layout(), 0);
        s.enable_raids(0);
        s.step(0.1);
        assert.ok(s.enemy_count() > 4);
        const town = read(s, "enemies_ptr", s.enemy_count() * 8);
        assert.ok(
          Math.abs(town[0] - f.rivalX) < 6,
          "rival starts on the opposite side",
        );
        if (seed === 17)
          assert.equal(
            s.dev_grow_rival(0, 1),
            1,
            "rival can match the Iron Age here",
          );
      }
    },
  );
  test(
    kind + " raid reaches the settlement around two staffed towers",
    async () => {
      const m = await generate(17, kind),
        s = valley(2, m);
      for (const b of m.ironTown.buildings)
        s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
      assert.equal(s.dev_staff_layout(), 0);
      s.enable_raids(1);
      let flanked = false,
        reached = false;
      for (let i = 0; i < 2600 && !reached; i++) {
        s.step(0.1);
        if (!s.raid_wave()) continue;
        const es = read(s, "enemies_ptr", s.enemy_count() * 8);
        for (let j = 0; j < es.length; j += 8) {
          if (es[j + 3] <= 0) continue;
          const x = es[j],
            z = es[j + 1];
          if (x < -37 && Math.abs(z) > 25) flanked = true;
          if (x < m.field.homeX + 14 && Math.abs(z) < 24) reached = true;
        }
      }
      assert.ok(flanked, "flanked the two central towers");
      assert.ok(reached, "got inside the tower line");
    },
  );
}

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
