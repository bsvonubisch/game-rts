import { GRID_SIZE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
const bundle = await build({
  entryPoints: ["src/world/world.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const world = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
async function setup(age = 0) {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  const s = instance.exports;
  s.init();
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++)
      if (world.terrainBlocked[z * GRID_SIZE + x]) s.set_blocked(x, z, 1);
  for (const r of world.resources)
    s.add_resource(
      world.resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      world.RESOURCE_CAPACITY[r.kind],
    );
  for (const b of world.startingBuildings)
    s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
  for (let a = 0; a < age; a++) s.dev_advance();
  return s;
}
const enemies = (s) =>
  Array.from(
    new Float32Array(s.memory.buffer, s.enemies_ptr(), s.enemy_count() * 8),
  );
const run = (s, seconds) => {
  for (let i = 0; i < seconds * 30; i++) s.step(1 / 30);
};

test("the starting party can repel the first five Stone waves with recovery time between fights", async () => {
  const s = await setup();
  const formation = [0, 0, 3, 3, 2];
  for (const [i, p] of world.spawnPositions(formation.length).entries())
    s.spawn_kind(formation[i], p.x, p.z);
  for (const p of world.workerPositions) s.spawn_worker(p.x, p.z);
  s.enable_raids(1);
  const living = () => {
    const info = new Float32Array(
      s.memory.buffer,
      s.enemy_info_ptr(),
      s.enemy_count() * 3,
    );
    const town = new Float32Array(
      s.memory.buffer,
      s.enemy_town_ptr(),
      7 + 4 * s.enemy_count(),
    );
    return enemies(s).filter(
      (hp, i) =>
        i % 8 === 3 &&
        hp > 0 &&
        [0, 2, 3, 7].includes(info[3 * Math.floor(i / 8)]) &&
        town[7 + 4 * Math.floor(i / 8)] !== 14,
    ).length;
  };
  for (const [wave, size] of [1, 2, 2, 3, 3].entries()) {
    const quiet = wave === 0 ? 120 : 75;
    run(s, quiet - 0.1);
    assert.equal(s.raid_wave(), wave, "a new wave arrived too early");
    for (let i = 0; i < 21 * 30 && s.raid_wave() === wave; i++) s.step(1 / 30);
    assert.equal(living(), size);
    for (let i = 0; i < 50 * 30 && living() > 0; i++) s.step(1 / 30);
    assert.equal(
      living(),
      0,
      "starting army failed to stop wave " + (wave + 1),
    );
  }
  for (let id = 0; id < 8; id++)
    assert.ok(
      new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 32)[id * 4] > 0,
      "starting unit lost: " + id,
    );
  for (let id = 0; id < 2; id++)
    assert.ok(
      new Float32Array(s.memory.buffer, s.building_health_ptr(), 6)[id * 2] > 0,
    );
});

test("raiders find an attack position when the direct approach ends in a house, rock or river", async () => {
  for (const [kind, x, z, angle] of [
    [0, -4, 6, 0],
    [0, -12, 22, 0],
    [0, 6, 4, Math.PI / 4],
    [3, -2, 22, 0],
    [3, 18, -2, 0],
    [3, 24, 26, 0],
  ]) {
    const s = await setup();
    assert.equal(s.can_place_rotated(0, x, z, angle), 1);
    const home = s.add_starting_building(0, x, z, angle);
    s.spawn_enemy_kind(kind, 63, 13);
    run(s, 22);
    const enemy = enemies(s);
    assert.ok(enemy[6] > 0, `kind ${kind} stalled near ${x},${z}: ${enemy}`);
    const target = new Float32Array(s.memory.buffer, s.enemy_info_ptr(), 3)[2];
    assert.equal(target, home);
    assert.ok(Math.hypot(enemy[0] - x, enemy[1] - z) < (kind === 3 ? 12 : 4.2));
  }
});

test("raiders skip cut-off targets and resume crossing when a bridge returns", async () => {
  const s = await setup();
  const bridge = world.startingBuildings.findIndex((b) => b.kind === 3);
  assert.equal(s.demolish(bridge), 1);
  // A nearby worker on the opposite bank should not distract the raider forever.
  s.spawn_worker(23, 0);
  s.spawn_enemy(55.5, 0);
  const home = s.add_starting_building(0, 67, 12, 0);
  run(s, 9);
  assert.ok(enemies(s)[6] > 0, "reachable home attacked");
  assert.equal(s.demolish(home), 1);
  run(s, 3);
  const hits = enemies(s)[6];
  s.add_starting_building(
    3,
    world.riverX(13),
    13,
    0,
    world.startingBuildings[2].span,
  );
  run(s, 30);
  assert.ok(enemies(s)[0] < 24 && enemies(s)[6] > hits, "raid resumed");
});

test("successive mixed waves keep attacking after their first target falls", async () => {
  const s = await setup();
  const home = s.add_starting_building(0, -4, 6, 0);
  const store = world.startingBuildings.findIndex((b) => b.kind === 1);
  for (const size of [2, 3, 4]) {
    assert.equal(s.spawn_raid(), size);
    run(s, 2);
  }
  run(s, 40);
  for (let i = 0; i < 9; i++)
    assert.ok(enemies(s)[i * 8 + 6] > 0, `raider ${i} never attacked`);
  const buildings = new Float32Array(
    s.memory.buffer,
    s.buildings_ptr(),
    s.building_count() * 4,
  );
  assert.ok(buildings[home * 4 + 3] < 0, "home destroyed");
  assert.ok(buildings[store * 4 + 3] < 0, "storehouse destroyed");
});

test("starting bridge shares demolition, occupancy protection and navigation with constructed bridges", async () => {
  const s = await setup(),
    bridge = world.startingBuildings.findIndex((b) => b.kind === 3),
    x = world.riverX(13);
  const unit = s.spawn(x, 13);
  s.step(0);
  assert.equal(s.demolish(bridge), 3, "occupied crossing is protected");
  assert.equal(s.move_unit(unit, x - 21, 13, 0), 1);
  run(s, 10);
  assert.equal(s.demolish(bridge), 1);
  assert.equal(
    s.move_unit(unit, x + 21, 13, 0),
    0,
    "demolition closes the crossing, without an invisible terrain bridge",
  );
  const worker = s.spawn_worker(x - 21, 13);
  s.dev_grant(0, 100);
  s.dev_grant(1, 100);
  assert.equal(
    s.build_rotated(worker, 3, x, 13, 0, world.startingBuildings[2].span),
    bridge,
    "the same site can be rebuilt in the vacated slot",
  );
  run(s, 30);
  assert.equal(
    new Float32Array(
      s.memory.buffer,
      s.buildings_ptr(),
      s.building_count() * 4,
    )[bridge * 4 + 3],
    1,
  );
  assert.equal(
    s.move_unit(unit, x + 21, 13, 0),
    1,
    "rebuilt crossing restores navigation",
  );
  const other = await setup();
  other.spawn_enemy(x, 13);
  other.step(0);
  assert.equal(
    other.demolish(bridge),
    3,
    "living raiders on the deck are protected too",
  );
});

test("ranged raiders cross the wider river to reach the worker at the western landing", async () => {
  for (const age of [0, 1, 2])
    for (const z of [-24, 0, 24]) {
      const s = await setup(age),
        worker = s.spawn_worker(23, 10);
      s.spawn_enemy_kind(3, 63, z);
      run(s, 55);
      const hp = new Float32Array(
        s.memory.buffer,
        s.unit_combat_ptr(),
        s.unit_count() * 4,
      )[worker * 4];
      assert.ok(
        hp < 60,
        `age ${age}, z ${z}: raider stalled without reaching worker: ${enemies(s)}`,
      );
      assert.ok(enemies(s)[6] > 0, "raider found a clear firing position");
    }
});
test("melee and ranged raiders from both ends of the far bank reach the settlement", async () => {
  for (const kind of [0, 3])
    for (const z of [-24, 13, 32]) {
      const s = await setup();
      s.spawn_enemy_kind(kind, 63, z);
      run(s, 35);
      const enemy = enemies(s);
      assert.ok(
        enemy[0] < 10,
        `kind ${kind}, z ${z}: failed to cross ${enemy}`,
      );
      assert.ok(
        enemy[6] > 0,
        `kind ${kind}, z ${z}: stopped just outside attack range ${enemy}`,
      );
    }
});

test("every raider in a full mixed wave crosses instead of leaving stragglers on the far bank", async () => {
  for (const age of [0, 1, 2]) {
    const s = await setup(age);
    s.add_starting_building(4, -32, -4, 0);
    s.spawn_worker(23, 0);
    assert.equal(s.spawn_raid(), 2);
    assert.equal(s.spawn_raid(), 3);
    assert.equal(s.spawn_raid(), 4);
    assert.equal(s.enemy_count(), 9);
    const crossed = new Set();
    for (let i = 0; i < 60 * 30; i++) {
      s.step(1 / 30);
      const state = enemies(s);
      for (let id = 0; id < 9; id++)
        if (
          state[id * 8] <
          world.riverX(state[id * 8 + 1]) -
            world.riverHalfWidth(state[id * 8 + 1]) -
            0.9
        )
          crossed.add(id);
    }
    assert.equal(crossed.size, 9, `age ${age}: stranded raiders ${enemies(s)}`);
  }
});
