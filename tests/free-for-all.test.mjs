import test from "node:test";
import assert from "node:assert/strict";
import { generate, valley, read } from "./support/battlefield.mjs";
import { catalog as c } from "../scripts/support/roster.mjs";

function setup(world, age) {
  const sim = valley(age, world);
  for (const [x, z] of world.field.rivals.slice(1))
    assert.ok(sim.add_rival(x, z));
  return sim;
}
function matched(world, plan, staffed = true) {
  const s = setup(world, plan.age);
  s.restore_technologies(plan.technologies ?? 0);
  for (const b of plan.buildings) {
    const id = s.restore_building(
      b.kind,
      b.x,
      b.z,
      b.rotation,
      b.progress,
      b.health,
      b.span ?? 0,
    );
    assert.ok(id >= 0);
    if (b.mineLevel) s.restore_mine_level(id, b.mineLevel);
  }
  if (plan.preset) assert.ok(c.deployTown(s, plan, staffed));
  else {
    for (const kind of [0, 0, 3, 3, 2, 1, 1, 1])
      s.spawn_kind(kind, world.field.homeX + 8, world.field.homeZ + 10);
  }
  if (staffed) s.dev_staff_layout(Number(!!plan.preset));
  assert.equal(s.dev_match_layout(world.field.homeX, world.field.homeZ), 0);
  s.enable_raids(0);
  s.step(0);
  return s;
}
function verify(sim, world, town) {
  const n = sim.enemy_count(),
    owners = new Uint8Array(sim.memory.buffer, sim.rival_sides_ptr(), n);
  const info = read(sim, "enemy_info_ptr", 3 * n),
    tasks = read(sim, "enemy_town_ptr", 8 + 4 * n);
  const kinds = read(sim, "details_ptr", sim.unit_count() * 5).filter(
    (_, i) => i % 5 === 0,
  );
  const buildings = town.buildings.filter((b) => b.kind !== 3);
  assert.equal(
    n,
    (kinds.length + buildings.length) * world.field.rivals.length,
  );
  for (const [side, [x, z]] of world.field.rivals.entries()) {
    const ids = Array.from(owners, (_, i) => i).filter(
      (i) => (owners[i] & 3) === side + 1,
    );
    const roles = ids.map((i) => info[3 * i]);
    assert.ok(ids.every((i) => owners[i] >> 2 === town.age));
    assert.deepEqual(
      roles.filter(c.enemySite).map(c.rivalRole),
      buildings.map((b) => b.kind),
    );
    assert.deepEqual(
      roles
        .filter((k) => !c.enemySite(k))
        .map((k) => c.rivalUnit(k, town.age))
        .sort(),
      kinds.slice().sort(),
    );
    const pos = read(sim, "enemies_ptr", n * 8);
    for (const [j, b] of buildings.entries()) {
      const at = ids[j] * 8;
      assert.ok(
        Math.abs(pos[at] - x - (x > 0 ? -1 : 1) * (b.x - world.field.homeX)) <
          0.05,
        world.mapKind + " " + town.preset + " " + j,
      );
      assert.ok(Math.abs(pos[at + 1] - z - b.z + world.field.homeZ) < 0.05);
    }
    const crew = ids.filter(
      (i) => tasks[c.taskAt(i)] === 14 && tasks[c.taskAt(i) + 2] === 4,
    );
    const riders = ids.filter(
      (i) => tasks[c.taskAt(i)] === 14 && tasks[c.taskAt(i) + 2] === 5,
    );
    for (const id of [...crew, ...riders])
      assert.equal(owners[tasks[c.taskAt(id) + 3]], owners[id]);
    if (town.preset === "rail") {
      assert.equal(riders.length, 16);
      assert.equal(
        crew.length,
        4 * buildings.filter((b) => [5, 13].includes(b.kind)).length,
      );
      assert.ok(riders.every((id) => info[3 * tasks[c.taskAt(id) + 3]] === 9));
    }
  }
}

for (const kind of ["plains", "coast", "river", "triad", "crossroads"]) {
  test(
    kind + " matches the real starting sites and roster of every age",
    async () => {
      const world = await generate(17, kind);
      for (const { id } of c.towns) {
        const town = world.demoTown(id);
        assert.ok(town);
        verify(matched(world, town), world, town);
      }
    },
  );
}
test("Every matched rival hauls real goods and oil with its own local trains", async () => {
  const world = await generate(3279527557, "crossroads");
  for (const preset of ["industrial", "rail"]) {
    const town = world.demoTown(preset),
      s = matched(world, town);
    const logs = world.field.rivals.map(() => ({
      oil: false,
      loads: false,
      moved: false,
    }));
    let first = [];
    for (let second = 0; second < 30; second++) {
      for (let j = 0; j < 30; j++) s.step(1 / 30);
      for (const [team, stats] of logs.entries()) {
        const n = s.rival_rail_len(team);
        const rows = new Float32Array(
          s.memory.buffer,
          s.rival_rail_ptr(team, 0),
          n,
        );
        const tankers = new Float32Array(
          s.memory.buffer,
          s.rival_rail_ptr(team, 1),
          n,
        );
        if (!n) continue;
        first[team] ??= rows[0];
        stats.moved ||= Math.abs(rows[0] - first[team]) > 3;
        stats.oil ||= tankers.some((v, i) => i % 7 === 1 && v > 0);
        stats.loads ||= rows.some((v, i) => i % 7 === 3 && v > 0);
      }
    }
    for (const stats of logs)
      assert.deepEqual(stats, { oil: true, loads: true, moved: true }, preset);
  }
});

test("The strike warning identifies the defending seat on duel and free-for-all maps", async () => {
  for (const map of ["plains", "triad", "crossroads"]) {
    const world = await generate(3279527557, map),
      s = setup(world, 6);
    for (const b of world
      .demoTown("rail")
      .buildings.filter((b) => [0, 1, 35].includes(b.kind)))
      s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, 0);
    assert.equal(s.dev_match_layout(world.field.homeX, world.field.homeZ), 0);
    s.enable_raids(1);
    for (let n = 0; n < 3010; n++) s.step(0.1);
    assert.ok(read(s, "battle_ptr", 21)[14] > 0);
    assert.equal(s.rival_strike_target(), map === "plains" ? 0 : 2);
  }
});
test("a defeated rival loses all sites, including defenses and construction, while adjacent cities survive", async () => {
  const world = await generate(17, "crossroads");
  const plan = world.demoTown("rail"),
    s = setup(world, plan.age);
  s.restore_technologies(plan.technologies);
  // Mirror the city without a recovery crew. Leave a site in progress
  // and a damaged storehouse that can be lost to a single attack.
  for (const b of plan.buildings) {
    assert.ok(
      s.restore_building(
        b.kind,
        b.x,
        b.z,
        b.rotation,
        b.kind === 2 ? 0.35 : 1,
        b.kind === 1 ? 0.01 : 1,
        b.span ?? 0,
      ) >= 0,
    );
  }
  assert.equal(s.dev_match_layout(world.field.homeX, world.field.homeZ), 0);
  s.enable_raids(0);
  s.step(0);
  const city = (side) => {
    const n = s.enemy_count(),
      owners = new Uint8Array(s.memory.buffer, s.rival_sides_ptr(), n);
    const info = read(s, "enemy_info_ptr", 3 * n),
      p = read(s, "enemies_ptr", 8 * n);
    const sites = [];
    for (let i = 0; i < n; i++)
      if (
        (owners[i] & 3) === side &&
        p[8 * i + 3] > 0 &&
        (info[3 * i] === 8 ||
          (info[3 * i] >= 10 && info[3 * i] < 64 && info[3 * i] !== 28))
      )
        sites.push({ id: i, kind: info[3 * i], x: p[8 * i], z: p[8 * i + 1] });
    return sites;
  };
  const town = city(2),
    neighbors = [city(1), city(3)];
  assert.equal(town.length, plan.buildings.length);
  const store = town.find((b) => b.kind === 8);
  const house = town.find((b) => b.kind === 10);
  assert.equal(s.can_place(0, house.x, house.z), 0);
  const attacker = s.spawn_kind(16, store.x + 6, store.z);
  s.step(0);
  assert.equal(s.attack_enemy(attacker, store.id), 1);
  for (let i = 0; i < 45; i++) s.step(0.1);
  assert.deepEqual(
    [0, 1, 2].map((i) => s.rival_status(i)),
    [6, -1, 6],
  );
  assert.deepEqual(city(2), []);
  assert.deepEqual([city(1), city(3)], neighbors);
  assert.equal(s.can_place(0, house.x, house.z), 1);
  s.enable_raids(1);
  for (let i = 0; i < 200; i++) s.step(0.1);
  assert.deepEqual(city(2), []);
});

// Activity rows expose flight state, lift, and destination side. Verify the
// resulting hits and dismounted IDs as well as the orders.
function airSnapshot(s) {
  const count = s.enemy_count();
  const sides = new Uint8Array(s.memory.buffer, s.rival_sides_ptr(), count);
  const state = new Float32Array(s.memory.buffer, s.enemies_ptr(), 8 * count);
  const info = new Float32Array(s.memory.buffer, s.enemy_info_ptr(), 3 * count);
  const town = new Float32Array(
    s.memory.buffer,
    s.enemy_town_ptr(),
    8 + 4 * count,
  );
  const fleet = [];
  const aboard = new Map();
  for (let id = 0; id < count; id++) {
    const kind = info[id * 3],
      j = 7 + 4 * id;
    if (town[j] === 14 && town[j + 2] === 5) {
      const host = town[j + 3];
      if (!aboard.has(host)) aboard.set(host, []);
      aboard.get(host).push(id);
    }
    if ((kind === 84 || kind === 85) && state[id * 8 + 3] > 0)
      fleet.push({
        id,
        kind,
        side: sides[id] & 3,
        phase: town[j],
        lift: town[j + 2],
        target: town[j + 3],
        passengers: town[j + 1],
        hits: state[id * 8 + 6],
        x: state[id * 8],
        z: state[id * 8 + 1],
      });
  }
  return { fleet, state, info, town, sides, aboard };
}

test("Crossroads rivals fly from independent runways, hit opponents and land real infantry", async () => {
  const world = await generate(17, "crossroads");
  const s = matched(world, world.demoTown("rail"));
  const home = airSnapshot(s).fleet;
  const sorties = new Map(),
    boarded = new Map(),
    dropped = new Set(),
    hits = new Set();
  s.enable_raids(1);
  for (let tick = 0; tick < 960; tick++) {
    s.step(0.1);
    if (tick < 440) continue;
    const { fleet, state, info, town, sides, aboard } = airSnapshot(s);
    const busy = new Set();
    for (const a of fleet) {
      if ([29, 30, 33, 34].includes(a.phase)) {
        assert.ok(!busy.has(a.side), "runway collision");
        busy.add(a.side);
      }
      if (a.lift === 1 && a.target >= 0) {
        assert.equal(a.target, (a.side + 1) % 4);
        sorties.set(a.id, a.target);
      }
      if (a.hits) {
        const target = info[a.id * 3 + 1];
        const side = target <= -2 ? sides[-2 - target] & 3 : 0;
        if (!side) assert.ok(info[a.id * 3 + 2] >= 0);
        assert.equal(side, sorties.get(a.id));
        assert.ok(s.rival_hits(a.side, side) > 0);
        hits.add(a.id);
      }
      if (a.kind !== 85) continue;
      if (a.lift > 0 && a.passengers) {
        const squad = aboard.get(a.id);
        assert.equal(squad.length, a.passengers);
        assert.ok(squad.length <= 4);
        for (const i of squad) {
          assert.equal(sides[i] & 3, a.side);
          assert.equal(state[i * 8 + 3], -1);
        }
        boarded.set(a.id, squad);
      } else if (!a.passengers && boarded.has(a.id)) {
        const start = home.find((h) => h.id === a.id);
        assert.ok(Math.hypot(start.x - a.x, start.z - a.z) > 45);
        for (const i of boarded.get(a.id)) {
          assert.ok(state[i * 8 + 3] > 0);
          assert.equal(town[7 + i * 4], 0, "infantry rejoin combat");
          assert.ok(Math.hypot(state[i * 8] - a.x, state[i * 8 + 1] - a.z) < 4);
        }
        dropped.add(a.side);
        boarded.delete(a.id);
      }
    }
  }
  assert.equal(sorties.size, 9);
  assert.equal(hits.size, 6);
  assert.deepEqual(dropped, new Set([1, 2, 3]));
  const end = airSnapshot(s);
  for (const a of end.fleet) {
    const start = home.find((h) => h.id === a.id);
    if (start) {
      assert.deepEqual([a.phase, a.lift, a.x, a.z], [0, 0, start.x, start.z]);
    } else {
      // Ground fire can down a jet after its strike. A paid replacement
      // must occupy a vacated stand belonging to this same airport.
      assert.ok(
        home.some(
          (h) =>
            h.kind === a.kind &&
            h.side === a.side &&
            h.x === a.x &&
            h.z === a.z &&
            !end.fleet.some((jet) => jet.id === h.id),
        ),
      );
      assert.deepEqual([a.phase, a.lift, a.hits], [0, 0, 0]);
    }
  }
});

test("Switching raids off recalls aircraft and unloads passengers at home", async () => {
  const world = await generate(17, "triad"),
    s = matched(world, world.demoTown("rail"));
  s.enable_raids(1);
  const start = airSnapshot(s).fleet;
  let flight;
  for (let tick = 0; tick < 850 && !flight; tick++) {
    s.step(0.1);
    if (tick > 440)
      flight = airSnapshot(s).fleet.find(
        (a) => a.kind === 85 && a.passengers > 0 && a.lift === 1,
      );
  }
  assert.ok(flight);
  const { fleet, aboard } = airSnapshot(s);
  s.enable_raids(0);
  for (let i = 0; i < 700; i++) s.step(0.1);
  const end = airSnapshot(s);
  assert.equal(end.fleet.length, 6);
  for (const a of end.fleet) {
    const home = start.find((h) => h.id === a.id);
    assert.equal(a.hits, fleet.find((f) => f.id === a.id).hits);
    assert.deepEqual(
      [a.phase, a.passengers, a.lift, a.x, a.z],
      [0, 0, 0, home.x, home.z],
    );
  }
  for (const i of aboard.get(flight.id)) assert.ok(end.state[i * 8 + 3] > 0);
});
test("a custom layout matches construction, damage and an empty garrison without overwriting a live rival", async () => {
  const world = await generate(8, "crossroads");
  const town = { ...world.demoTown("bronze"), preset: undefined };
  town.buildings.push({
    kind: 0,
    x: -70,
    z: 116,
    progress: 0.4,
    health: 0.65,
    rotation: 0.7,
  });
  const sim = matched(world, town, false);
  verify(sim, world, town);
  const n = sim.enemy_count(),
    tasks = read(sim, "enemy_town_ptr", 8 + 4 * n);
  const rows = Array.from({ length: n }, (_, i) => c.taskAt(i));
  assert.equal(
    rows.filter((i) => tasks[i] === 6 && Math.abs(tasks[i + 3] - 0.4) < 0.01)
      .length,
    3,
  );
  assert.equal(
    rows.filter((i) => tasks[i] === 14 && tasks[i + 2] === 4).length,
    0,
  );
  assert.equal(sim.dev_match_layout(-84, 82), -1);
  assert.equal(sim.enemy_count(), n);
});
for (const kind of ["triad", "crossroads"]) {
  test(
    kind + " starts full Rail Cities outside immediate contact",
    async () => {
      const world = await generate(17, kind);
      const s = matched(world, world.demoTown("rail"));
      s.enable_raids(1);
      for (let frame = 0; frame < 150; frame++) s.step(0.1);
      const count = world.field.rivals.length;
      for (let side = 1; side <= count; side++)
        for (let target = 0; target <= count; target++)
          assert.equal(s.rival_hits(side, target), 0);
    },
  );
  test(
    kind + " develops in peace, then every rival fights the other towns",
    async () => {
      const w = await generate(0, kind),
        s = matched(w, w.demoTown("stone"));
      const start = s.enemy_count();
      const sides = w.field.rivals.map((_, i) => i + 1);
      const run = (seconds) => {
        for (let i = 0; i < seconds * 10; i++) s.step(0.1);
      };
      run(140);
      assert.ok(s.enemy_count() > start);
      for (const i of sides)
        for (const j of [0, ...sides]) assert.equal(s.rival_hits(i, j), 0);
      s.enable_raids(1);
      run(700);
      for (const i of sides) {
        assert.equal(s.rival_hits(i, i), 0);
        assert.ok(
          sides.some((j) => j !== i && s.rival_hits(i, j) > 0),
          "rival " + i + " fought another AI",
        );
      }
      assert.ok(sides.some((i) => s.rival_hits(i, 0) > 0));
    },
  );
}
