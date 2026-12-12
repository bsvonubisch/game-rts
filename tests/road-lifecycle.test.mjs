import { GRID_SIZE, EDGE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const load = async (file) => {
  const r = await build({
    entryPoints: [file],
    bundle: true,
    format: "esm",
    write: false,
    platform: "node",
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(r.outputFiles[0].text).toString("base64")
  );
};
const { Roads } = await load("src/world/roads.ts");
const { bridgeSurface } = await load("src/world/bridge-profile.ts");
const { height } = await load("src/world/world.ts");
test("unused traffic paths fade after a grace period; fresh traffic renews them and building links remain", () => {
  const r = new Roads();
  for (let i = 0; i < 20; i++) {
    r.track(new Float32Array([0, 0, 0, 1]));
    r.track(new Float32Array([4, 0, 0, 1]));
  }
  const peak = Math.max(...r.wear);
  assert.equal(peak, 1);
  r.advance(29);
  assert.equal(Math.max(...r.wear), 1);
  r.advance(75);
  assert.ok(Math.max(...r.wear) <= 0.51 && Math.max(...r.wear) >= 0.49);
  r.track(new Float32Array([0, 0, 0, 1]));
  const refreshed =
    r.wear[Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)];
  r.advance(90);
  assert.equal(
    r.wear[Math.floor(GRID_SIZE / 2) * GRID_SIZE + Math.floor(GRID_SIZE / 2)],
    refreshed,
  );
  r.links[0] = 0.75;
  r.advance(200);
  assert.equal(Math.max(...r.wear), 0);
  assert.equal(r.links[0], 0.75);
  assert.equal(r.routingPreferences()[0], 191);
  r.reset();
  assert.equal(Math.max(...r.wear), 0);
});
test("route preference follows the drawn trail and clears with it", () => {
  const roads = new Roads();
  const index = (x, z) => ((z + EDGE) / 2) * GRID_SIZE + (x + EDGE) / 2;
  for (let x = 1; x <= 21; x += 2)
    for (let z = 1; z <= 5; z += 2) roads.wear[index(x, z)] = 1;
  roads.refreshTrails();
  assert.ok(roads.trails.size > 0);
  const routing = roads.routingPreferences();
  for (let x = 1; x <= 21; x += 2)
    for (let z = 1; z <= 5; z += 2) {
      const expected = roads.trails.has(index(x, z)) ? 1 : 0;
      assert.equal(routing[index(x, z)], expected * 255);
      assert.equal(roads.strength(x, z), expected);
    }
  roads.advance(125);
  roads.refreshTrails();
  assert.equal(roads.trails.size, 0);
  assert.ok(!roads.routingPreferences().some(Boolean));
});
test("all bridge ages meet the bank continuously without a height step", () => {
  for (const age of [0, 1, 2])
    for (const a of [0, 0.4, 1.2]) {
      for (const z of [-1.5, 0, 1.5]) {
        let last = null;
        for (let x = -7; x <= 7; x += 0.025) {
          const y = bridgeSurface(x, z, 26, -4, a, age);
          if (last !== null) assert.ok(Math.abs(y - last) < 0.035);
          last = y;
        }
        for (const x of [-6.1, 6.1])
          assert.ok(
            Math.abs(
              bridgeSurface(x, z, 26, -4, a, age) -
                height(
                  26 + x * Math.cos(a) + z * Math.sin(a),
                  -4 - x * Math.sin(a) + z * Math.cos(a),
                ),
            ) < 1e-6,
          );
      }
    }
});
