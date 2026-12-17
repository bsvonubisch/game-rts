import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { GRID_SIZE, cellIndex } from "./support/map.mjs";

const wasm = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
const bundle = await build({
  entryPoints: ["src/game/walls.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const { planLine, neighbors, wallFit } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
const setup = (stock = 1000) => {
  const s = new WebAssembly.Instance(wasm).exports;
  s.init();
  s.dev_advance();
  s.dev_advance();
  s.dev_grant(0, stock);
  s.dev_grant(1, stock);
  s.spawn_worker(0, 10);
  return s;
};
const run = (s, t = 0) => {
  s.step(0);
  for (let i = 0; i < 30 * t; i++) s.step(1 / 30);
};
const floats = (s, fn, n) =>
  Array.from(new Float32Array(s.memory.buffer, s[fn](), n));
const buildings = (s) => floats(s, "buildings_ptr", 4 * s.building_count());
function place(s, ...pieces) {
  s.start_line();
  for (const p of pieces)
    s.line_piece(p.kind, p.x, p.z, p.rotation ?? 0, p.replace ?? -1);
  return s.build_line(0);
}
const wall = (x, z = 0) => ({ kind: 10, x, z, rotation: 0 });
const plan = (tool, a, b, sites = [], flip = false, road = () => 0) =>
  planLine(tool, a, b, true, 0, flip, sites, road);
test("Wall gestures snap from either bank of a gap, switch corners, and favor a road for the gate", () => {
  const ends = [
    { ...wall(1, 1), id: 4, kind: 5 },
    { ...wall(17, 1), id: 7, kind: 5 },
  ];
  const p = plan(
    11,
    { x: 1.6, z: 1.1 },
    { x: 17.2, z: 1.3 },
    ends,
    false,
    (x) => (x === 5 ? 1 : 0),
  );
  assert.deepEqual(
    p.pieces.map((q) => [q.x, q.kind]),
    [
      [5, 11],
      [9, 10],
      [13, 10],
    ],
  );
  assert.equal(p.reused, 2);
  assert.deepEqual([p.wood, p.stone], [50, 120]);
  const a = plan(10, wall(0), wall(12, 8)),
    b = plan(10, wall(0), wall(12, 8), [], true);
  assert.equal(a.pieces.length, 6);
  assert.equal(a.pieces[1].x, 4);
  assert.equal(b.pieces[1].z, 4);
  assert.equal(neighbors(a.pieces[3], a.pieces), 6);
  assert.match(
    plan(
      11,
      null,
      wall(12),
      a.pieces.map((p, id) => ({ ...p, id })),
    ).problem,
    /straight/,
  );
  const reverse = plan(10, wall(-14, 1), wall(1, 1), ends);
  assert.deepEqual(
    reverse.pieces.map((p) => p.x),
    [-15, -11, -7, -3],
  );
});
test("A mixed line reserves only the new sections. Odd-grid seams stay closed, then a completed gate opens", () => {
  const s = setup();
  const p = plan(5, wall(-7, 1), wall(9, 1));
  assert.deepEqual(
    p.pieces.map((q) => q.kind),
    [5, 10, 10, 10, 5],
  );
  assert.equal(place(s, ...p.pieces), 0);
  run(s, 100);
  assert.ok(
    buildings(s)
      .filter((_, i) => i % 4 === 3)
      .every((v) => v === 1),
  );
  const blocked = (x, z) =>
    new Uint8Array(s.memory.buffer, s.navigation_ptr(), GRID_SIZE ** 2)[
      cellIndex(x, z)
    ];
  for (let x = -7; x <= 9; x += 2)
    assert.equal(blocked(x, 1), 1, "solid at " + x);
  const gate = plan(
    11,
    null,
    wall(1, 1),
    p.pieces.map((piece, id) => ({ ...piece, id })),
  );
  assert.deepEqual([gate.wood, gate.stone], [35, 30]);
  const stock = s.stock(1);
  assert.equal(place(s, ...gate.pieces), 2);
  assert.equal(s.stock(1), stock - 30);
  assert.equal(s.building_count(), 5);
  assert.equal(blocked(1, 1), 1);
  run(s, 30);
  assert.equal(buildings(s)[8], 11);
  assert.equal(blocked(1, 1), 0);
  assert.equal(blocked(5, 1), 1);
});
test("A blocked or unaffordable line restores any earlier wall upgrade, trees, paths and stock", () => {
  const s = setup(75);
  s.add_resource(0, 4, 0, 1.25, 300);
  s.add_resource(3, 8, 0, 1.8, 400);
  assert.equal(place(s, wall(0)), 0);
  run(s, 9);
  const before = buildings(s),
    stone = s.stock(1),
    wood = s.stock(0);
  const upgrade = { ...wall(0), kind: 11, replace: 0 };
  assert.equal(place(s, upgrade, wall(4)), -3);
  s.dev_grant(1, 100);
  assert.equal(place(s, upgrade, wall(4), wall(8)), -4);
  run(s);
  assert.deepEqual(buildings(s), before);
  assert.deepEqual([s.stock(0), s.stock(1)], [wood, stone + 100]);
  assert.deepEqual(floats(s, "resources_ptr", 2), [300, 400]);
  assert.equal(s.can_place(10, 0, 0), 0);
});
test("Construction and relocation clear only trees in the footprint, with no free timber", () => {
  const s = setup();
  s.add_resource(0, 0, 0, 1.25, 300);
  s.add_resource(0, 12, 0, 1.25, 300);
  s.add_resource(0, 14, 2, 1.25, 300);
  s.add_resource(0, 24, 0, 1.25, 300);
  s.add_resource(2, 26, 0, 1.8, 500);
  assert.equal(s.can_place(0, 0, 0), 1);
  run(s);
  assert.equal(floats(s, "resources_ptr", 5)[0], 300);
  assert.equal(s.build(0, 0, 0, 0), 0);
  run(s, 25);
  assert.equal(s.stock(0), 960);
  assert.deepEqual(floats(s, "resources_ptr", 5), [0, 300, 300, 300, 500]);
  assert.ok(s.relocate_building(0, 24, 0, 0) < 0);
  assert.ok(s.relocate_building(0, 12, 0, 0.4) >= 0);
  run(s);
  assert.deepEqual(floats(s, "resources_ptr", 5), [0, 0, 0, 300, 500]);
  assert.deepEqual(floats(s, "growth_ptr", 5), [-1, -1, -1, 1, 1]);
});
test("Each mineral must be exhausted before its footprint can be built over, including under a tree", () => {
  for (const kind of [1, 2, 3]) {
    const s = setup();
    s.add_starting_building(1, -12, 0, 0);
    s.add_resource(kind, 0, 0, 1.8, 4);
    assert.equal(s.build(0, 0, 0, 0), -4);
    assert.equal(s.gather(0, 0), 1);
    run(s, 18);
    assert.equal(floats(s, "resources_ptr", 1)[0], 0);
    assert.equal(s.can_place(0, 0, 0), 1);
    s.add_resource(0, 0, 0, 1.25, 300);
    s.add_resource(kind, 1, 1, 1.8, 100);
    assert.equal(s.can_place(0, 0, 0), 0);
  }
});
test("New territory supports outposts, movement and construction well beyond the old map edge", () => {
  const s = setup();
  assert.equal(s.spawn_enemy_kind(8, 62, 12), 0);
  assert.equal(s.can_place(0, 62, 12), 0);
  assert.equal(s.build(0, 0, -68, 65), 0);
  run(s, 65);
  assert.equal(buildings(s)[3], 1);
  assert.equal(s.can_place(0, GRID_SIZE - 2, 12), 0);
});
test("Lumberjacks en route to a cleared plot continue at the next grove", () => {
  const s = setup();
  s.add_starting_building(1, -12, 0, 0);
  s.add_resource(0, 0, 0, 1.25, 300);
  s.add_resource(0, 10, 0, 1.25, 300);
  s.spawn_worker(-18, 10);
  assert.equal(s.gather(1, 0), 1);
  run(s, 0.3);
  assert.equal(s.build(0, 0, 0, 0), 1);
  run(s, 30);
  const [first, second] = floats(s, "resources_ptr", 2);
  assert.equal(first, 0);
  assert.ok(second < 300);
  assert.ok(s.stock(0) > 960);
});

test("One drag fits odd, off-grid and mixed fort gaps and retracing costs nothing", () => {
  for (const [a, b, x, z] of [
    [5, 5, 18, 0],
    [5, 5, 19.5, 1.5],
    [13, 5, 20, 0],
    [5, 13, 22, 0],
    [13, 13, 23, 0],
    [13, 5, 0, 20],
    [5, 13, 0, -20],
    [5, 5, 18, 10],
  ]) {
    for (const reverse of [false, true]) {
      const s = setup(4000);
      s.dev_advance();
      const ends = [
        { ...wall(0), kind: a, id: 0 },
        { ...wall(x, z), kind: b, id: 1 },
      ];
      for (const e of ends) s.add_starting_building(e.kind, e.x, e.z, 0);
      const args = reverse ? [ends[1], ends[0]] : ends;
      const p = plan(10, ...args, ends);
      assert.equal(p.reused, 2);
      assert.ok(p.pieces.length > 0);
      assert.equal(place(s, ...p.pieces), 2, JSON.stringify({ ends, p }));
      run(s);
      if (!z) {
        const grid = new Uint8Array(
          s.memory.buffer,
          s.navigation_ptr(),
          GRID_SIZE ** 2,
        );
        for (let i = 0; i < x; i += 1)
          assert.equal(grid[cellIndex(i, 0)], 1, "no open seam at " + i);
      }
      if (a === 13)
        assert.equal(
          new Uint8Array(s.memory.buffer, s.navigation_ptr(), GRID_SIZE ** 2)[
            cellIndex(0, 7)
          ],
          0,
        );
      const repeat = plan(10, ...args, [
        ...ends,
        ...p.pieces.map((e, i) => ({ ...e, id: i + 2 })),
      ]);
      assert.equal(repeat.pieces.length, 0, JSON.stringify({ ends, repeat }));
    }
  }
});
test("A short return from an empty wall socket ends on the tower and meets its visible shaft", () => {
  const ends = [
    { ...wall(0), id: 0 },
    { ...wall(10, 12), id: 1, kind: 5 },
  ];
  for (const pair of [
    [wall(4), ends[1]],
    [ends[1], wall(4)],
  ]) {
    const p = plan(10, ...pair, ends);
    assert.equal(p.reused, 1);
    const all = [...ends, ...p.pieces];
    assert.ok(p.pieces.some((piece) => neighbors(piece, [ends[1]]) !== 0));
    const s = setup();
    for (const e of ends) s.add_starting_building(e.kind, e.x, e.z, 0);
    assert.equal(place(s, ...p.pieces), 2, JSON.stringify(p));
  }
  for (const age of [2, 3, 4, 5, 6]) {
    const sites = [
      { ...wall(-6), kind: 13 },
      { ...wall(4), kind: 5 },
    ];
    const fit = wallFit(wall(0), sites, age, 5);
    assert.ok(fit.width / 2 - fit.offset >= 3.2);
    assert.ok(fit.width / 2 + fit.offset >= (age === 6 ? 2.73 : 1.93));
  }
});
test("a corner keeps one centered pier and fits all four arms independently", () => {
  const site = wall(0),
    sides = [wall(-2.5), wall(4), { ...wall(0), z: 3 }, { ...wall(0), z: -4 }];
  for (const age of [2, 3, 4, 5, 6]) {
    const fit = wallFit(site, sides, age, 15);
    assert.deepEqual(fit.arms, [2, 1.5, 1.25, 2]);
    assert.equal(fit.width, 4);
    assert.equal(fit.offset, 0);
    assert.equal(
      wallFit(sides[0], [site], age, 1).width / 2 +
        wallFit(sides[0], [site], age, 1).offset,
      1.25,
    );
  }
});
test("A single click closes an existing gate without a refund or a duplicate slot", () => {
  const s = setup();
  s.add_starting_building(11, 0, 0, 0);
  const p = plan(10, null, wall(0), [{ ...wall(0), kind: 11, id: 0 }]);
  assert.equal(p.pieces[0].replace, 0);
  const stock = s.stock(1);
  assert.equal(place(s, ...p.pieces), 0);
  assert.equal(s.stock(1), stock);
  run(s);
  assert.equal(buildings(s)[0], 10);
  assert.equal(s.building_count(), 1);
});
test("A rival replaces a breached gate on its original odd-grid plot with the same facing", () => {
  const s = setup(2000);
  s.set_rival_start(88, 0);
  s.add_starting_building(1, -88, 0, 0);
  s.add_starting_building(0, -95, 11, 0);
  s.spawn_worker(-90, 7);
  for (const z of [1, -3, 5])
    s.add_starting_building(z === 1 ? 11 : 10, -73, z, Math.PI / 2);
  assert.equal(s.dev_match_layout(-88, 0), 0);
  s.enable_raids(0);
  run(s);
  const gate = () =>
    floats(s, "enemies_ptr", s.enemy_count() * 8).slice(16, 20);
  const initial = gate();
  const archers = Array.from({ length: 6 }, (_, i) =>
    s.spawn_kind(3, 62, i - 3),
  );
  for (const id of archers) assert.equal(s.attack_enemy(id, 2), 1);
  for (let tick = 0; tick < 300 && gate()[3] > 0; tick++) s.step(1 / 30);
  assert.equal(gate()[3], 0);
  // Withdraw after breaching so archers don't keep killing the rebuilders.
  for (const [i, id] of archers.entries())
    assert.equal(s.move_unit(id, 35, i - 3, 2), 1);
  run(s, 20);
  assert.deepEqual(gate(), initial);
  assert.equal(floats(s, "enemy_info_ptr", s.enemy_count() * 3)[6], 20);
});
test("one wall order can reserve more than 64 sections", () => {
  const s = setup(10000);
  const pieces = Array.from({ length: 66 }, (_, i) => wall(-130 + i * 4, -20));
  assert.equal(place(s, ...pieces), 0);
  assert.equal(s.building_count(), 66);
  run(s);
  assert.equal(buildings(s)[65 * 4], 10);
});
