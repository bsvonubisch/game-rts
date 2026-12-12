import { GRID_SIZE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function setup() {
  const { instance } = await WebAssembly.instantiate(
    await readFile(new URL("../public/simulation.wasm", import.meta.url)),
  );
  instance.exports.init();
  return instance.exports;
}
const pos = (s, id) =>
  Array.from(
    new Float32Array(s.memory.buffer, s.state_ptr(), s.unit_count() * 4),
  ).slice(id * 4, id * 4 + 2);
const cell = (x, z) =>
  Math.floor((z + GRID_SIZE) / 2) * GRID_SIZE + Math.floor((x + GRID_SIZE) / 2);
test("bridge railings force end-only entry at arbitrary rotations, including terrain bridges", async () => {
  for (const terrain of [false, true])
    for (const angle of [0, 0.37, Math.PI / 4, Math.PI / 2]) {
      const s = await setup(),
        c = Math.cos(angle),
        sn = Math.sin(angle),
        width = terrain ? 3.2125 : 2.57;
      const world = (x, z) => [x * c + z * sn, -x * sn + z * c];
      const local = (p) => [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
      if (terrain) assert.equal(s.add_terrain_bridge(0, 0, angle, width), 1);
      else s.add_starting_building(3, 0, 0, angle);
      const id = s.spawn(...world(0, 7));
      s.step(0);
      assert.equal(s.move_unit(id, 0, 0, 0), 1);
      let entered = false,
        previous = local(pos(s, id)),
        maxX = 0;
      for (let i = 0; i < 30 * 30; i++) {
        s.step(1 / 30);
        const p = local(pos(s, id));
        maxX = Math.max(maxX, Math.abs(p[0]));
        if (previous[1] >= width && p[1] < width) {
          assert.ok(Math.abs(p[0]) > 6.1, `side entry at ${p}, angle ${angle}`);
          entered = true;
        }
        assert.ok(
          !(Math.abs(p[0]) < 6.15 && Math.abs(Math.abs(p[1]) - width) < 0.36),
          "unit overlaps railing",
        );
        previous = p;
      }
      assert.ok(entered && maxX > 6.1);
      assert.ok(
        Math.hypot(...pos(s, id)) < 0.2,
        `arrival angle ${angle}: ${pos(s, id)}`,
      );
      assert.equal(s.move_unit(id, ...world(0, -7), 0), 1);
      for (let i = 0; i < 30 * 30; i++) {
        s.step(1 / 30);
        const p = local(pos(s, id));
        if (previous[1] > -width && p[1] <= -width)
          assert.ok(Math.abs(p[0]) > 6.1);
        previous = p;
      }
      assert.ok(
        Math.hypot(
          pos(s, id)[0] - world(0, -7)[0],
          pos(s, id)[1] - world(0, -7)[1],
        ) < 0.2,
      );
    }
});
test("roads win small detours but never pull units onto a distant road", async () => {
  for (const roadZ of [1, 19]) {
    const s = await setup(),
      prefs = new Uint8Array(
        s.memory.buffer,
        s.road_preferences_ptr(),
        GRID_SIZE * GRID_SIZE,
      );
    for (let x = -21; x <= 21; x += 2) prefs[cell(x, roadZ)] = 255;
    const id = s.spawn(-21, -1);
    s.move_unit(id, 21, -1, 0);
    let maximum = -1;
    for (let i = 0; i < 12 * 30; i++) {
      s.step(1 / 30);
      maximum = Math.max(maximum, pos(s, id)[1]);
    }
    if (roadZ === 1) assert.ok(maximum > 0.8, `nearby road unused: ${maximum}`);
    else assert.ok(maximum < 1, `unreasonable detour: ${maximum}`);
    assert.ok(Math.hypot(pos(s, id)[0] - 21, pos(s, id)[1] + 1) < 0.2);
  }
});
test("attack alert starts before damage and clears when the last raider dies", async () => {
  const s = await setup();
  s.spawn(0, 0);
  s.spawn_enemy(8, 0);
  s.step(1 / 30);
  let battle = () =>
    Array.from(new Float32Array(s.memory.buffer, s.battle_ptr(), 5));
  assert.ok(battle()[0] > 0, "engagement is announced before contact");
  const health = new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 4)[0];
  assert.equal(health, 100);
  for (let i = 0; i < 4; i++) s.spawn_kind(3, -2, i * 1.5);
  for (let i = 0; i < 30 * 30; i++) s.step(1 / 30);
  assert.equal(battle()[0], 0, "no stale warning after the fight");
});
