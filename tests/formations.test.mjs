import test from "node:test";
import assert from "node:assert/strict";
import { generate } from "./support/battlefield.mjs";
import { GRID_SIZE, EDGE } from "./support/map.mjs";

// A deliberately exhaustive oracle. The optimized search must keep the same
// nearest point even at an edge, a hole in the terrain or a symmetric tie.
function nearest(world, x, z) {
  let best,
    distance = Infinity;
  for (let row = 0; row < GRID_SIZE; row++)
    for (let col = 0; col < GRID_SIZE; col++) {
      const px = col * 2 - EDGE,
        pz = row * 2 - EDGE;
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < distance && !world.isBlocked(px, pz)) {
        best = { x: px, z: pz };
        distance = d;
      }
    }
  return best;
}
test("Blocked formation positions keep the nearest available cell and row-major tie order", async () => {
  const world = await generate(17);
  let checked = 0;
  for (const [x, z] of [
    [0, 0],
    [0, 30],
    [12.25, -105.8],
    [-172, 172],
    [172, -172],
    [-98, 7],
    [-111, -14],
  ]) {
    if (!world.isBlocked(x, z)) continue;
    checked++;
    assert.deepEqual(
      world.formationSlots(1, x, z, 0, "box")[0],
      nearest(world, x, z),
    );
  }
  assert.ok(checked >= 3);
});
test("A large formation across water and the map edges reserves each slot only once", async () => {
  const w = await generate(17);
  for (const [mode, x, z, angle] of [
    ["line", 0, 10, 0],
    ["box", 160, 20, 0.75],
    ["wedge", -150, -150, 1.1],
  ]) {
    const slots = w.formationSlots(400, x, z, angle, mode);
    assert.equal(slots.length, 400);
    for (const [i, p] of slots.entries()) {
      assert.equal(w.isBlocked(p.x, p.z), false);
      for (let j = 0; j < i; j++) {
        const q = slots[j];
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.05);
      }
    }
  }
});
