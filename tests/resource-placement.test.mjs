import { GRID_SIZE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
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
test("all tree roots and full mineral footprints stay clear of water and steep banks", () => {
  for (const r of w.resources) {
    const radius = r.kind === "tree" ? 1.9 : r.radius * 1.35 + 1;
    for (let i = 0; i < 128; i++) {
      const a = (i * Math.PI) / 64,
        x = r.x + Math.cos(a) * radius,
        z = r.z + Math.sin(a) * radius;
      assert.ok(
        Math.abs(x - w.riverX(z)) >= w.riverHalfWidth(z) + 0.79,
        `${r.kind} at ${r.x},${r.z} reaches the river`,
      );
      assert.ok(
        Math.abs(x) < GRID_SIZE - 1.99 && Math.abs(z) < GRID_SIZE - 1.99,
      );
    }
  }
  assert.equal(w.resources.filter((r) => r.kind === "bronze").length, 11);
  assert.equal(w.resources.filter((r) => r.kind === "iron").length, 12);
});
test("workers can reach every relocated shoreline deposit from its bank", async () => {
  const { instance } = await WebAssembly.instantiate(
    await readFile("public/simulation.wasm"),
  );
  const s = instance.exports;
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
  for (const b of w.startingBuildings)
    s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
  for (let i = 0; i < 5; i++) s.dev_advance();
  const id = s.spawn_worker(-3, 0);
  for (const [i, r] of w.resources.entries())
    if (
      r.kind !== "tree" &&
      Math.abs(r.x - w.riverX(r.z)) < w.riverHalfWidth(r.z) + 8.4
    )
      assert.equal(s.gather(id, i), 1, `${r.kind} ${i} is unreachable`);
});
