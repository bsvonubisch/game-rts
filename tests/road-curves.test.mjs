import { GRID_SIZE, EDGE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const b = await build({
  entryPoints: ["src/world/road-curves.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const { smoothRoadNodes } = await import(
  "data:text/javascript;base64," +
    Buffer.from(b.outputFiles[0].text).toString("base64")
);
const id = (x, z) => z * GRID_SIZE + x;
test("road centerlines smooth stair-step paths without moving their endpoints", () => {
  const values = new Float32Array(GRID_SIZE * GRID_SIZE),
    blocked = new Uint8Array(GRID_SIZE * GRID_SIZE),
    ids = [];
  for (let x = 10; x < 24; x++) {
    const z = 10 + Math.floor((x - 10) / 2);
    ids.push(id(x, z));
    if (x % 2 === 1 && x < 23) ids.push(id(x, z + 1));
  }
  for (const i of ids) values[i] = 0.75;
  const nodes = smoothRoadNodes(values, blocked, 0.1);
  const original = ids.map((i) => ({
    x: (i % GRID_SIZE) * 2 - EDGE,
    z: Math.floor(i / GRID_SIZE) * 2 - EDGE,
  }));
  const roughness = (p) =>
    p
      .slice(1, -1)
      .reduce(
        (sum, v, i) =>
          sum +
          Math.hypot(
            p[i].x + p[i + 2].x - v.x * 2,
            p[i].z + p[i + 2].z - v.z * 2,
          ),
        0,
      );
  const smooth = ids.map((i) => nodes.get(i));
  assert.ok(roughness(smooth) < roughness(original) * 0.55);
  assert.equal(smooth[0].x, original[0].x);
  assert.equal(smooth.at(-1).z, original.at(-1).z);
});
test("smoothed road bends stay on the walkable side of obstacles", () => {
  const values = new Float32Array(GRID_SIZE * GRID_SIZE),
    blocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
  for (let z = 18; z < 22; z++)
    for (let x = 18; x < 22; x++) blocked[id(x, z)] = 1;
  const points = [];
  for (let x = 12; x <= 23; x++) points.push(id(x, 17));
  for (let z = 18; z <= 26; z++) points.push(id(23, z));
  for (const p of points) values[p] = 0.75;
  const nodes = smoothRoadNodes(values, blocked, 0.1);
  for (const n of nodes.values())
    for (const other of n.neighbors) {
      const b = nodes.get(other);
      for (let i = 0; i <= 20; i++) {
        const x = n.x + ((b.x - n.x) * i) / 20,
          z = n.z + ((b.z - n.z) * i) / 20;
        assert.equal(
          blocked[
            id(Math.floor((x + GRID_SIZE) / 2), Math.floor((z + GRID_SIZE) / 2))
          ],
          0,
        );
      }
    }
});
