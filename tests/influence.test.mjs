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
const { coverage, zones } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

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

test("The clinic healing ring requires Modern medicine and defense ranges follow age upgrades", () => {
  assert.equal(zones(9, 5, 0).length, 0);
  assert.equal(zones(9, 5, 2 ** 30)[0].radius, 12);
  assert.equal(zones(5, 2, 0)[0].radius, 18);
  assert.equal(zones(13, 5, 0)[0].radius, 21);
  assert.deepEqual(zones(0, 5, 0), []);
});
