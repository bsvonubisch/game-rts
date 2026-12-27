import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/game/influence.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { coverage, drillCoverage, zones, guardColor, unitHasZone, RANGE } =
  await import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].text).toString("base64")
  );

test("Empty towers preview all possible ranges until a guard arrives", () => {
  for (const kind of [5, 13]) {
    const preview = zones(kind, 6, 0);
    assert.equal(preview.length, 3);
    assert.deepEqual(zones(kind, 6, 0, [-1, -1, -1, -1]), preview);
    for (const role of [3, 4, 19]) {
      const actual = zones(kind, 6, 0, [role, role, -1, -1]);
      assert.equal(actual.length, 1);
      assert.equal(actual[0].color, guardColor(role));
      assert.ok(preview.includes(actual[0]));
    }
  }
});

test("Range previews use the shared colors and follow unit roles across ages", () => {
  for (const kind of [5, 9, 13, 14, 26, 28, 36]) {
    const areas = zones(kind, 6, 2 ** 30);
    assert.ok(areas.length);
    assert.equal(new Set(areas.map((z) => z.color)).size, areas.length);
    assert.ok(areas.every((z) => Object.values(RANGE).includes(z.color)));
  }
  for (const kind of [4, 17]) {
    assert.equal(unitHasZone(kind, 5), false);
    assert.equal(unitHasZone(kind, 6), true);
  }
  assert.deepEqual(zones(32, 6, 0), [], "citywide grid has no range circle");
  assert.equal(unitHasZone(14, 5), true);
  assert.equal(unitHasZone(21, 6), false);
});

test("Sawmill coverage follows completed lodges through placement, relocation and demolition", () => {
  const [mill] = zones(14, 3, 0);
  const buildings = Float32Array.from([
    7, 12, 16, 1, 7, 10, 0, 0.8, 8, 0, 10, 1, 7, 0, 9, -1,
  ]);
  assert.deepEqual(coverage(mill, buildings, 0, 0), { ids: [0], nearest: 20 });
  assert.deepEqual(coverage(mill, buildings, -1, 0).ids, []);
  buildings[7] = 1;
  buildings[3] = -1;
  assert.deepEqual(coverage(mill, buildings, 0, 0), { ids: [1], nearest: 10 });
});

test("Depot rings include boundary sites, omit unrelated buildings and report the closest site outside range", () => {
  const [track, pickup, storage] = zones(28, 5, 0);
  const buildings = Float32Array.from([
    29, 6, 8, 1, 29, 0, 10.1, 1, 7, 16, 0, 1, 8, 0, 16, 1, 23, -16, 0, 1, 27, 0,
    18, 1, 1, 18, 0, 1, 28, 0, 0, 1,
  ]);
  assert.deepEqual(coverage(track, buildings, 0, 0), { ids: [0], nearest: 10 });
  assert.deepEqual(coverage(pickup, buildings, 0, 0).ids, [2, 3, 4]);
  assert.deepEqual(coverage(storage, buildings, 0, 0).ids, [5, 6]);
  assert.deepEqual(coverage(storage, buildings, 40, 0), {
    ids: [],
    nearest: 22,
  });
});

test("Drill placement measures distance to available pickups and dead-end sidings, ignoring the receiving station", () => {
  const buildings = Float32Array.of(
    28,
    0,
    0,
    1,
    29,
    60,
    0,
    1,
    28,
    40,
    0,
    1,
    37,
    49,
    0,
    1,
  );
  const report = Float32Array.of(16, 0, 0, 0, 18, 0, 0, 0, 13, 0, 0, 0);
  assert.deepEqual(drillCoverage(buildings, report, 28, 0), {
    gap: 0,
    stop: "depot",
  });
  assert.deepEqual(drillCoverage(buildings, report, 46, 0), {
    gap: 0,
    stop: "siding",
  });
  assert.deepEqual(drillCoverage(buildings, report, 40, 0), {
    gap: 6,
    stop: "siding",
  });
  assert.deepEqual(
    coverage(zones(29, 6, 0, [], true)[0], buildings, 60, 0).ids,
    [3],
  );
  report[0] = 11;
  report[4] = 0;
  assert.deepEqual(drillCoverage(buildings, report, 40.5, 0), {
    gap: 13,
    stop: "depot",
  });
  buildings[3] = 0.5;
  assert.equal(drillCoverage(buildings, report, 0, 0).gap, Infinity);
});

test("The clinic healing ring requires Modern medicine and defense ranges follow age upgrades", () => {
  assert.equal(zones(9, 5, 0).length, 0);
  assert.equal(zones(9, 5, 2 ** 30)[0].radius, 12);
  assert.equal(zones(5, 2, 0)[0].radius, 18);
  assert.equal(zones(13, 5, 0)[0].radius, 21);
  assert.deepEqual(zones(0, 5, 0), []);
});
