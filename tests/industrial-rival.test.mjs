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
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
// Seed the actual valley rather than a hand-picked clearing.
function simulate(playerAge, seconds, coal = true) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++)
      if (w.terrainBlocked[z * GRID_SIZE + x]) s.set_blocked(x, z, 1);
  for (const r of w.resources)
    if (coal || r.kind !== "coal")
      s.add_resource(
        w.resourceKind(r.kind),
        r.x,
        r.z,
        r.radius,
        w.RESOURCE_CAPACITY[r.kind],
      );
  for (const b of w.startingBuildings)
    s.add_starting_building(b.kind, b.x, b.z, b.rotation);
  for (let i = 0; i < playerAge; i++) s.dev_advance();

  s.enable_raids(1);
  const arr = (ptr, n) => Array.from(new Float32Array(s.memory.buffer, ptr, n));
  const ages = new Map(),
    phases = new Set(),
    sites = new Set();
  let firstVehicle = -1,
    crew = 0;
  for (let sec = 1; sec <= seconds; sec++) {
    for (let i = 0; i < 30; i++) s.step(1 / 30);
    const count = s.enemy_count(),
      town = arr(s.enemy_town_ptr(), 8 + 4 * count),
      kinds = arr(s.enemy_info_ptr(), 3 * count),
      state = arr(s.enemies_ptr(), 8 * count);
    const age = town.at(-1);
    if (!ages.has(age)) ages.set(age, sec);
    crew = town[3];
    let active = 0;
    for (let id = 0; id < count; id++) {
      if (!state[8 * id + 3]) continue;
      const kind = kinds[3 * id],
        phase = town[7 + id * 4];
      phases.add(phase);
      if (kind === 8 || kind >= 10) {
        if (phase !== 6) sites.add(kind);
      } else if (kind !== 1 && phase !== 14) active++;
      if (kind === 9 && firstVehicle < 0) firstVehicle = sec;
    }
    assert.ok(active <= 6);
  }
  return { ages, phases, sites, firstVehicle, crew };
}
test("Rival leaves Stone in the normal valley but does not run away from a new player", () => {
  const { ages } = simulate(0, 400);
  assert.deepEqual([...ages.keys()], [0, 1]);
  assert.ok(ages.get(1) <= 180);
});
test("Rival delivers, refines, advances, studies and assembles an Industrial vehicle in a full match", () => {
  const { ages, phases, sites, firstVehicle, crew } = simulate(5, 1500);
  assert.deepEqual([...ages.keys()], [0, 1, 2, 3, 4, 5]);
  assert.equal(crew, 8);
  for (const phase of [3, 4, 6, 12, 16, 17, 18, 19])
    assert.ok(phases.has(phase), "Missing activity " + phase);
  for (const k of [8, 10, 11, 12, 13, 14, 15, 16, 17])
    assert.ok(sites.has(k), "Missing site " + k);
  assert.ok(firstVehicle >= ages.get(5) + 240 + 300);
});
test("Without a coal supply the rival cannot manufacture an armored carriage", () => {
  const { sites, firstVehicle } = simulate(5, 1500, false);
  assert.ok(sites.has(17));
  assert.equal(firstVehicle, -1);
});
