import test from "node:test";
import assert from "node:assert/strict";
import { world as w, valley, read } from "./support/battlefield.mjs";
import { catalog } from "../scripts/support/roster.mjs";
test("Modern raids reach Rail City by the bridge and both fords while keeping a home guard", () => {
  const s = valley(6);
  const city = catalog.railCity({
    ...w.startingBuildings.find((b) => b.kind === 3),
    progress: 1,
    health: 1,
  });
  s.restore_technologies(city.technologies);
  for (const b of city.buildings) {
    const i = s.restore_building(
      b.kind,
      b.x,
      b.z,
      b.rotation,
      1,
      1,
      b.span ?? 0,
    );
    assert.ok(i >= 0);
    if (b.mineLevel) s.restore_mine_level(i, b.mineLevel);
  }
  s.dev_rail_army();
  s.dev_staff_layout();
  s.enable_raids(1);
  s.set_raid_seed(55);

  assert.equal(s.dev_grow_rival(0, 1), 1);
  const crossings = [new Set(), new Set()];
  const bridge = city.buildings.find((b) => b.kind === 3);
  const lanes = [bridge.z, ...w.fordRows];
  let damaged = false;
  for (let tick = 0; tick < 2500; tick++) {
    s.step(0.1);
    const wave = s.raid_wave();
    if (!wave || tick % 10) continue;
    if (wave > 2) break;
    const n = s.enemy_count(),
      town = read(s, "enemy_town_ptr", 8 + 4 * n),
      info = read(s, "enemy_info_ptr", 3 * n),
      p = read(s, "enemies_ptr", 8 * n);
    const attackers = [];
    let guards = 0;
    for (let i = 0; i < n; i++) {
      const kind = info[3 * i];
      if (![0, 2, 3, 7, 9].includes(kind) || p[8 * i + 3] === 0) continue;
      if (town[7 + 4 * i] === 14) {
        if (town[9 + 4 * i] === 1) guards++;
        continue;
      }
      attackers.push(kind);
      // Check actual positions at the player's bank, not planned waypoints.
      const x = p[8 * i],
        z = p[8 * i + 1];
      if (x > 15 && x < 28) {
        const lane = lanes.find((row) => Math.abs(row - z) < 10);
        if (lane !== undefined) crossings[wave - 1].add(lane);
      }
    }
    if (tick === 1200) {
      assert.ok(attackers.length > 13);
      assert.ok(attackers.filter((k) => k === 0).length <= 2);
      assert.ok(attackers.includes(7));
      assert.ok(guards > 0);
    }
    const hp = read(s, "building_health_ptr", s.building_count() * 2);
    damaged ||= hp.some((v, i) => i % 2 === 0 && v < hp[i + 1]);
  }
  assert.ok(damaged);
  assert.ok(
    crossings[1].size >= 2,
    "second wave splits across multiple crossings",
  );
  assert.deepEqual(new Set([...crossings[0], ...crossings[1]]), new Set(lanes));
});
