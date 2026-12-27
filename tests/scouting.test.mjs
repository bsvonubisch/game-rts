import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { cellIndex, GRID_SIZE } from "./support/map.mjs";

const bundle = await build({
  entryPoints: ["src/game/scouting.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const { Scouting } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

test("rival walls fit seen corners, avoid another faction and remember a hidden breach", () => {
  const scouting = new Scouting();
  const vision = new Uint8Array(GRID_SIZE ** 2).fill(2);
  const view = {
    vision,
    fog: true,
    enemies: Float32Array.from(
      [
        [20, 0],
        [24, 0],
        [20, 3],
        [16, 0],
        [20, -4],
      ].flatMap(([x, z]) => [x, z, 0, 100, 100, 0, 0, 0]),
    ),
    enemyInfo: Float32Array.from(
      [19, 19, 19, 19, 21].flatMap((kind) => [kind, -1, -1]),
    ),
    sides: Uint8Array.of(13, 13, 13, 14, 13),
    rival: new Float32Array(28),
  };
  scouting.observe(view);
  const shape = scouting.lineAt(20, 0);
  assert.equal(shape.mask, 11);
  assert.deepEqual(shape.arms, [2, 1.5, 2, 4 - 2.05]);
  vision[cellIndex(20, 3)] = 1;
  view.enemies[19] = 0;
  scouting.observe(view);
  assert.equal(scouting.lineAt(20, 0).key, shape.key);
  vision[cellIndex(20, 3)] = 2;
  scouting.observe(view);
  assert.equal(scouting.lineAt(20, 0).mask, 9);
  assert.equal(scouting.lineAt(20, 3), undefined);
  scouting.clear();
  assert.equal(scouting.lineAt(20, 0), undefined);
});
test("Only discovered tracks join the rival siding, even if a hidden branch is demolished", () => {
  const scouting = new Scouting();
  const vision = new Uint8Array(GRID_SIZE ** 2).fill(2);
  const view = {
    vision,
    fog: true,
    enemies: Float32Array.from(
      [
        [20, 0],
        [24, 0],
        [20, 4],
        [16, 0],
        [20, -4],
      ].flatMap(([x, z]) => [x, z, 0, 100, 100, 0, 0, 0]),
    ),
    enemyInfo: Float32Array.from(
      [44, 44, 44, 44, 44].flatMap((k) => [k, -1, -1]),
    ),
    sides: Uint8Array.of(25, 25, 25, 25, 26),
    rival: new Float32Array(28),
  };
  scouting.observe(view);
  assert.equal(scouting.lineAt(20, 0).mask, 7);
  vision[cellIndex(20, 4)] = 1;
  view.enemies[19] = 0;
  scouting.observe(view);
  assert.equal(scouting.lineAt(20, 0).mask, 7);
  vision[cellIndex(20, 4)] = 2;
  scouting.observe(view);
  assert.equal(scouting.lineAt(20, 0).mask, 5);
});

test("Last sighting survives relocation and age changes until scouting the original plot", () => {
  const scouting = new Scouting();
  const vision = new Uint8Array(GRID_SIZE ** 2);
  const old = cellIndex(84, -2),
    next = cellIndex(95, 5);
  const view = {
    vision,
    fog: true,
    enemies: Float32Array.of(
      84,
      -2,
      1,
      100,
      100,
      0,
      0,
      0,
      84,
      -1,
      0,
      60,
      60,
      0,
      0,
      0,
    ),
    enemyInfo: Float32Array.of(8, -1, -1, 1, -1, -1),
    sides: Uint8Array.of(1, 1),
    rival: new Float32Array(16),
  };
  vision[old] = 2;
  view.rival[7] = 6;
  view.rival[10] = 0.5;
  scouting.observe(view);
  assert.equal(scouting.sites.length, 1, "never remember a worker");
  assert.equal(scouting.remembered.size, 0);

  vision[old] = 1;
  view.enemies.set([95, 5, 0, 150]);
  view.sides[0] = 5;
  view.rival[10] = 1;
  scouting.observe(view);
  const [site] = scouting.remembered;
  assert.deepEqual(
    [site.x, site.z, site.rotation, site.sideAge, site.progress],
    [84, -2, 1, 1, 0.5],
  );
  vision[next] = 2;
  scouting.observe(view);
  assert.equal(scouting.sites.length, 2);
  vision[old] = 2;
  scouting.observe(view);
  assert.equal(scouting.remembered.size, 0);
  assert.equal(scouting.sites[0].x, 95);
  vision[next] = 1;
  view.enemies[3] = 0;
  scouting.observe(view);
  assert.equal(
    scouting.remembered.size,
    1,
    "hidden destruction is not reported",
  );
  vision[next] = 2;
  scouting.observe(view);
  assert.equal(scouting.sites.length, 0);

  view.enemies[3] = 100;
  view.fog = false;
  vision[next] = 1;
  scouting.observe(view);
  assert.equal(scouting.sites.length, 1);
  view.fog = true;
  scouting.observe(view);
  assert.equal(
    scouting.sites.length,
    0,
    "developer reveal does not teach hidden towns",
  );
  vision[next] = 2;
  scouting.observe(view);
  scouting.clear();
  assert.equal(scouting.sites.length, 0);
});
