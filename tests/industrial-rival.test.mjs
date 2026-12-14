import { GRID_SIZE } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { world as w } from "./support/battlefield.mjs";
import { readFile } from "node:fs/promises";
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
// Seed the actual valley rather than a hand-picked clearing.
function simulate(playerAge, seconds, coal = true, raids = true) {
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
    s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span);
  for (let i = 0; i < playerAge; i++) s.dev_advance();

  // A hall belongs to one settlement and must never block the other.
  assert.ok(s.add_starting_building(4, -10, 12, 0) >= 0);
  s.enable_raids(Number(raids));
  const arr = (ptr, n) => Array.from(new Float32Array(s.memory.buffer, ptr, n));
  const ages = new Map(),
    armies = new Map(),
    phases = new Set(),
    sites = new Set(),
    mineLevels = new Set(),
    working = new Set(),
    loads = new Set();
  // Track deliveries of timber, coal and mixed ore independently of the purchase price.
  const inboundLoads = () => {
    const n = s.enemy_count(),
      rows = new Float32Array(s.memory.buffer, s.enemy_town_ptr(), 8 + 4 * n);
    const loads = [];
    for (let i = 0; i < n; i++)
      if (rows[7 + 4 * i] === 4) {
        const amount = rows[8 + 4 * i],
          cargo = rows[9 + 4 * i];
        loads.push([
          i,
          [
            cargo === 0 ? amount : 0,
            cargo === 5 ? amount : cargo === 10 ? 4 : 0,
          ],
        ]);
      }
    return loads;
  };
  let firstVehicle = -1,
    crew = 0;
  let lastStock,
    advancing = false,
    assembling = false;
  for (let sec = 1; sec <= seconds; sec++) {
    for (let i = 0; i < 30; i++) {
      // Check the payment on the actual order tick. The mine can deliver
      // coal or a lumber crew can return ten wood on the purchase tick.
      if (ages.has(5) && !assembling) {
        const returning = inboundLoads();
        const before = [s.enemy_stock(0), s.enemy_stock(6), s.enemy_stock(7)];
        s.step(1 / 30);
        if (new Float32Array(s.memory.buffer, s.enemy_town_ptr(), 6)[5] === 9) {
          const remaining = new Map(inboundLoads());
          const delivered = [0, 0];
          for (const [id, goods] of returning)
            if (!remaining.has(id)) {
              delivered[0] += goods[0];
              delivered[1] += goods[1];
            }
          assert.deepEqual(
            [
              before[0] - s.enemy_stock(0) + delivered[0],
              before[1] - s.enemy_stock(6),
              before[2] - s.enemy_stock(7) + delivered[1],
            ],
            [120, 60, 20],
          );
          assembling = true;
        }
      } else s.step(1 / 30);
    }
    const count = s.enemy_count(),
      town = arr(s.enemy_town_ptr(), 8 + 4 * count),
      kinds = arr(s.enemy_info_ptr(), 3 * count),
      state = arr(s.enemies_ptr(), 8 * count);
    const age = town.at(-1);
    if (!ages.has(age)) ages.set(age, sec);
    crew = town[3];
    let active = 0,
      guards = 0,
      workshops = 0,
      beds = 0,
      population = 0;
    let hallActive = false;
    for (let id = 0; id < count; id++) {
      if (!state[8 * id + 3]) continue;
      const kind = kinds[3 * id],
        phase = town[7 + id * 4];
      phases.add(phase);
      if (
        kind === 15 &&
        (phase === 18 || phase === 19 || (phase >= 23 && phase <= 26))
      ) {
        const project = town[8 + id * 4];
        assert.ok(project >= 0 && project <= 37); // Trade charter is project zero.
        if (phase === 18) assert.equal(project, 21);
        if (phase === 25) assert.equal(project, 14);
      }
      if (phase === 27 && town[8 + id * 4] > 0) {
        working.add(kind);
        if (kind === 24) mineLevels.add(town[9 + id * 4]);
      }
      if (kind === 1 && phase === 4 && town[8 + id * 4] > 0) {
        const cargo = town[9 + id * 4];
        if (!coal && cargo === 5)
          assert.ok(
            sites.has(31),
            "coal needs a completed colliery without surface deposits",
          );
        loads.add(cargo);
      }
      if (kind === 12 && phase === 16) hallActive = true;
      if (kind === 8 || kind >= 10) {
        if (phase !== 6) {
          sites.add(kind);
          if (kind === 32) beds += 24;
          if (kind === 10) beds += s.enemy_technologies() & (1 << 10) ? 10 : 8;
          if ([14, 16, 17, 18, 26, 35, 37].includes(kind)) workshops++;
        }
        if (phase === 12) population++;
      } else {
        population++;
        if (kind !== 1 && kind !== 5) {
          if (town[7 + id * 4 + 2] === 1) guards++;
          else if (phase !== 14) active++;
        }
      }
      if (kind === 9 && firstVehicle < 0) firstVehicle = sec;
    }
    const stock = Array.from({ length: 8 }, (_, k) => s.enemy_stock(k));
    if (hallActive && !advancing && age === 4) {
      assert.equal(
        lastStock[6] - stock[6],
        200,
        "Industrial requires the full refined metal payment",
      );
    }
    lastStock = stock;
    advancing = hallActive;
    assembling = town[5] === 9;
    assert.ok(active <= Math.ceil(crew / 3) + workshops);
    armies.set(age, Math.max(armies.get(age) ?? 0, active));
    if (sec === seconds && age === 5) assert.equal(guards, 7);
    assert.ok(population <= beds, "recruits need completed housing");
    if (!raids) {
      assert.equal(active, 0);
      assert.equal(town[6], 0);
    }
    if (age < 1) assert.equal(s.enemy_stock(2), 0);
    if (age < 2) assert.equal(s.enemy_stock(3), 0);
    if (age < 4)
      assert.equal(s.enemy_stock(5) + s.enemy_stock(6) + s.enemy_stock(4), 0);
    if (age < 5) assert.equal(s.enemy_stock(7), 0);
  }
  return {
    s,
    ages,
    armies,
    phases,
    sites,
    firstVehicle,
    crew,
    mineLevels,
    working,
    loads,
  };
}
test("Scout cars reveal stationary snipers for either side only inside their local range", () => {
  const { s } = simulate(6, 0, true, false);
  assert.equal(s.dev_grow_rival(0), 1);
  s.step(0);
  const n = s.enemy_count(),
    ids = Array.from({ length: n }, (_, i) => i);
  const read = (key, n) => new Float32Array(s.memory.buffer, s[key](), n);
  const enemy = (i) => read("enemies_ptr", 8 * n).slice(8 * i, 8 * i + 8);
  // New recruits can move the backing array while the scout travels.
  const kind = (i) => read("enemy_info_ptr", 3 * s.enemy_count())[3 * i];

  const phase = (id) => read("details_ptr", 5 * s.unit_count())[5 * id + 1];
  const hidden = ids.find((i) => kind(i) === 0 && enemy(i)[3] === -1);
  const [x, z] = enemy(hidden);
  const car = s.spawn_kind(17, x + 5, z);
  s.step(0);
  assert.ok(enemy(hidden)[3] > 0);
  assert.equal(s.move_unit(car, x, z + 25, 2), 1);
  for (let f = 0; f < 450; f++) s.step(1 / 30);
  assert.equal(
    enemy(hidden)[3],
    -1,
    "concealment resumes after the scout leaves",
  );
  const rival = ids.find((i) => kind(i) === 2);
  const [a, b] = enemy(rival);
  const near = s.spawn_kind(4, a + 4, b),
    far = s.spawn_kind(4, -20, 60);
  for (let f = 0; f < 5; f++) s.step(1 / 30);
  assert.notEqual(phase(near), 27);
  assert.equal(phase(far), 27);
});
test("A stationary sniper engages visible guards in a tower without moving", () => {
  const { s } = simulate(6, 0, true, false);
  assert.equal(s.dev_grow_rival(0), 1);
  s.step(0);
  const n = s.enemy_count(),
    ids = Array.from({ length: n }, (_, i) => i);
  const read = (key, n) => new Float32Array(s.memory.buffer, s[key](), n);
  const info = read("enemy_info_ptr", 3 * n),
    town = read("enemy_town_ptr", 8 + 4 * n);
  const enemy = (i) => read("enemies_ptr", 8 * n).slice(8 * i, 8 * i + 8);
  const kind = (i) => info[3 * i];
  const tower = (i) => town[9 + 4 * i] === 4;

  const guards = ids.filter((i) => kind(i) === 3 && tower(i));
  const guard = guards[0],
    [x, z] = enemy(guard);
  const id = s.spawn_kind(4, x - 12, z);
  s.step(0);
  const start = read("state_ptr", 4 * s.unit_count()).slice(4 * id, 4 * id + 2);
  assert.equal(s.attack_enemy(id, guard), 1);
  const hp = enemy(guard)[3];
  // A fallen unit's slot can be reused by the next building. Record
  // damage while the original occupant is still in the snapshot.
  const hit = new Set();
  for (let f = 0; f < 110; f++) {
    s.step(1 / 30);
    for (const i of guards) if (enemy(i)[3] < hp) hit.add(i);
  }
  assert.equal(hit.values().next().value, guard, "explicit guard order");
  assert.ok(hit.size >= 2, "follows up on another guard");
  assert.deepEqual(
    read("state_ptr", 4 * s.unit_count()).slice(4 * id, 4 * id + 2),
    start,
  );
});
test("A matched rival expands beyond the original walls, staffs the second district and leaves room for its runway", () => {
  const { s } = simulate(6, 0, true, false);
  assert.equal(s.dev_grow_rival(0), 1);
  const worked = new Set();
  const read = () => {
    const n = s.enemy_count();
    const town = new Float32Array(
      s.memory.buffer,
      s.enemy_town_ptr(),
      8 + 4 * n,
    );
    const status = new Float32Array(s.memory.buffer, s.enemies_ptr(), 8 * n);
    const info = new Float32Array(s.memory.buffer, s.enemy_info_ptr(), 3 * n);
    const plots = [],
      fleet = [];
    for (let i = 0; i < n; i++) {
      if (status[8 * i + 3] <= 0 || town[7 + 4 * i] === 6) continue;
      const kind = info[3 * i];
      if (town[7 + 4 * i] === 27 && town[8 + 4 * i] > 0) worked.add(kind);
      const point = { kind, x: status[8 * i], z: status[8 * i + 1] };
      if (kind === 84 || kind === 85) fleet.push(point);
      if (kind === 8 || (kind >= 10 && kind < 64 && kind !== 28))
        plots.push(point);
    }
    return { plots, fleet, workers: town[3] };
  };
  s.step(0.1);
  const start = read(),
    home = start.plots.find((b) => b.kind === 8);
  assert.equal(start.workers, 25);
  for (const kind of [25, 26, 27, 29, 30, 31, 32, 33, 34, 35, 36, 37])
    assert.ok(
      start.plots.some((b) => b.kind === kind),
      "missing completed building on load " + kind,
    );
  for (let second = 0; second < 1050; second++) {
    for (let frame = 0; frame < 10; frame++) s.step(0.1);
    if (second % 10 === 0) read();
  }
  const { plots, fleet, workers } = read();
  assert.equal(s.raid_wave(), 0);
  assert.ok(workers > start.workers);
  assert.ok(plots.length > start.plots.length);
  assert.ok(plots.some((b) => b.kind === 33 && b.z < home.z - 62));
  for (const kind of [29, 30, 31, 32, 33, 34, 35, 36, 37])
    assert.ok(
      plots.some((b) => b.kind === kind),
      "missing expansion " + kind,
    );
  for (const kind of [17, 29, 33, 36])
    assert.equal(worked.has(kind), false, "automatic site took a worker");
  for (const kind of [30, 31, 34])
    assert.ok(worked.has(kind), "never staffed " + kind);
  assert.ok(plots.filter((b) => b.kind === 23).length >= 3);
  assert.ok(plots.some((b) => b.kind === 19 && b.z > home.z + 34));
  const runway = plots.find((b) => b.kind === 35);
  assert.ok(runway.z > home.z + 34);
  assert.deepEqual(fleet.map((a) => a.kind).sort(), [84, 84, 85]);
  for (const a of fleet)
    assert.ok(
      Math.abs(a.x - runway.x) < 16 && Math.abs(a.z - runway.z) < 8,
      "peaceful rival parks aircraft on the apron",
    );
  assert.ok(
    plots
      .filter((b) => b !== runway)
      .every(
        (b) => Math.abs(b.x - runway.x) >= 18 || Math.abs(b.z - runway.z) >= 10,
      ),
  );
});
test("Practice outposts stay near the requested position even with a fortified rival", () => {
  const { s } = simulate(2, 0, true, false);
  assert.equal(s.dev_grow_rival(0), 1);
  const marker = s.spawn_enemy_kind(8, -48, 32);
  assert.ok(marker >= 0);
  s.step(0);
  const [x, z, , , hp] = new Float32Array(
    s.memory.buffer,
    s.enemies_ptr() + marker * 8 * 4,
    8,
  );
  assert.equal(hp, 420);
  assert.ok(Math.hypot(x + 48, z - 32) < 20);
});
test("Match rival builds a working settlement in every era without advancing the player or triggering raids", () => {
  for (let age = 0; age <= 6; age++) {
    const raids = age % 2 === 1;
    const { s } = simulate(age, 0, true, raids);
    s.dev_grant(0, 500);
    s.spawn_worker(-9, 6);
    s.step(0);
    const read = (ptr, n) =>
      Array.from(new Float32Array(s.memory.buffer, ptr, n));
    const player = () => [
      s.age(),
      s.stock(0),
      s.raid_wave(),
      ...read(s.state_ptr(), 4),
      ...read(s.buildings_ptr(), s.building_count() * 4),
    ];
    const before = player();
    assert.equal(s.dev_grow_rival(0), 1, "matching age " + age);
    s.step(0);
    assert.deepEqual(player(), before);
    const n = s.enemy_count(),
      town = read(s.enemy_town_ptr(), 8 + 4 * n),
      kinds = read(s.enemy_info_ptr(), 3 * n).filter((_, i) => i % 3 === 0);
    assert.equal(town[0], raids ? 1 : 2);
    assert.equal(town.at(-1), age);
    if (age === 6) {
      const positions = read(s.enemies_ptr(), 8 * n),
        f = kinds.indexOf(17) * 8,
        p = kinds.indexOf(25) * 8;
      assert.ok(
        Math.hypot(
          positions[f] - positions[p],
          positions[f + 1] - positions[p + 1],
        ) <= 22,
        "rival factory in range",
      );
    }
    assert.equal(town[3], [7, 10, 14, 20, 23, 25, 25][age]);
    const roles = [];
    for (const [id, k] of kinds.entries()) {
      if (k === 8 || k >= 10) assert.notEqual(town[7 + id * 4], 6);
      if ([0, 2, 3, 7, 9].includes(k)) roles.push(town[9 + id * 4]);
      if (k === 24) assert.equal(town[9 + id * 4], [0, 0, 3, 3, 4, 5, 5][age]);
    }
    for (const [from, required] of [
      [0, [0, 3, 8, 10, 11, 12]],
      [1, [5, 13, 15, 21, 23]],
      [2, [7, 14, 19, 20, 22, 24]],
      [4, [16, 18]],
      [5, [9, 17]],
      [6, [25, 26, 27, 35]],
    ])
      for (const k of required)
        assert.equal(
          kinds.includes(k),
          age >= from,
          "role " + k + " at " + age,
        );
    const towers = kinds.filter((k) => k === 21).length;
    if (age === 6) assert.ok(towers >= 10);
    assert.equal(
      roles.filter((v) => v === 4).length,
      towers * Math.min(age, 4),
    );
    assert.equal(roles.filter((v) => v === 1).length, age === 6 ? 14 : age + 2);
    assert.ok(
      roles.filter((v) => v === 0).length >= [3, 4, 6, 7, 10, 12, 12][age],
    );
    if (age >= 2) {
      const positions = read(s.enemies_ptr(), 8 * n);
      const outerDistrict = positions[kinds.indexOf(8) * 8 + 1] + 34;
      assert.equal(
        kinds.filter(
          (k, i) => k >= 19 && k <= 22 && positions[8 * i + 1] <= outerDistrict,
        ).length,
        72,
      );
    }
    assert.equal(s.dev_grow_rival(0), 1);
    assert.equal(s.enemy_count(), n, "no duplicate population on repeat");
  }
});
test("Advance rival grows the same town by one era and matching never downgrades it", () => {
  const { s } = simulate(0, 1, true, false);
  for (let i = 1; i <= 6; i++) {
    assert.equal(s.dev_grow_rival(1), 1, "advance to " + i);
    s.step(0);
    const town = () =>
      new Float32Array(
        s.memory.buffer,
        s.enemy_town_ptr(),
        8 + 4 * s.enemy_count(),
      );
    assert.equal(town().at(-1), i);
    assert.equal(s.age(), 0);
    assert.equal(s.dev_grow_rival(0), 1);
    s.step(0);
    assert.equal(town().at(-1), i);
    assert.equal(town()[0], 2);
  }
  assert.equal(s.raid_wave(), 0);
});

test("After catch-up the rival resumes normal development with its raid countdown intact", () => {
  const { s } = simulate(0, 0);
  assert.equal(s.dev_grow_rival(0), 1);
  for (let i = 0; i < 60 * 30; i++) s.step(1 / 30);
  assert.equal(s.raid_wave(), 0);
  for (let i = 0; i < 320 * 30; i++) s.step(1 / 30);
  assert.ok(s.raid_wave() > 0);
  assert.ok(
    new Float32Array(
      s.memory.buffer,
      s.enemy_town_ptr(),
      8 + 4 * s.enemy_count(),
    ).at(-1) >= 1,
  );
});
test("Rival pays for Bronze while the player remains in Stone", () => {
  const { ages } = simulate(0, 400);
  assert.deepEqual([...ages.keys()], [0, 1]);
  assert.ok(ages.get(1) <= 400 && ages.get(1) > 120);
});
test("Rival delivers, refines, advances, studies and assembles an Industrial vehicle in a full match", () => {
  const { ages, armies, phases, sites, firstVehicle, crew } = simulate(5, 2800);
  assert.deepEqual([...armies.values()], [1, 4, 6, 8, 11, 13]);
  assert.deepEqual([...ages.keys()], [0, 1, 2, 3, 4, 5]);
  assert.equal(crew, 25);
  for (const phase of [3, 4, 6, 12, 16, 17, 18, 19, 20, 21, 22, 23])
    assert.ok(phases.has(phase), "Missing activity " + phase);
  for (const k of [8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 23, 24])
    assert.ok(sites.has(k), "Missing site " + k);
  // Two trained researchers and 26 seconds of assembly at the powered plant.
  assert.ok(firstVehicle >= ages.get(5) + (240 + 300) / 2 + 26 / 1.3);
});
test("Raids off from launch still pays for an Industrial city and vehicle without a single attack", () => {
  const { ages, firstVehicle, crew } = simulate(0, 3200, true, false);
  assert.deepEqual([...ages.keys()], [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(crew, 25);
  assert.ok(firstVehicle > ages.get(5));
});
test("A paid Industrial raid crosses the river while the home guard fights independently and returns to post", () => {
  // Start before the rival advances out of the Industrial Age.
  const { s } = simulate(5, 2950, true, false);
  const run = (seconds) => {
    for (let i = 0; i < seconds * 30; i++) s.step(1 / 30);
  };
  function armies() {
    const n = s.enemy_count();
    const town = new Float32Array(
      s.memory.buffer,
      s.enemy_town_ptr(),
      8 + 4 * n,
    );
    const info = new Float32Array(s.memory.buffer, s.enemy_info_ptr(), 3 * n);
    const state = new Float32Array(s.memory.buffer, s.enemies_ptr(), 8 * n);
    const troops = [],
      forts = [];
    for (let id = 0; id < n; id++) {
      const kind = info[3 * id];
      if (
        kind >= 19 &&
        kind <= 22 &&
        state[8 * id + 3] > 0 &&
        town[7 + 4 * id] !== 6
      )
        forts.push({ id, kind, x: state[8 * id], z: state[8 * id + 1] });
      // A stationary Modern guard reports -1 HP to the player when concealed.
      if (![0, 2, 3, 7, 9].includes(kind) || state[8 * id + 3] === 0) continue;
      troops.push({
        id,
        kind,
        x: state[8 * id],
        z: state[8 * id + 1],
        hits: state[8 * id + 6],
        active: town[7 + 4 * id] !== 14,
        returning: town[7 + 4 * id + 2] === 2,
        tower: town[7 + 4 * id + 2] === 4 ? town[7 + 4 * id + 3] : -1,
        guard: town[7 + 4 * id + 2] === 1,
      });
    }
    return {
      troops,
      forts,
      guards: troops.filter((e) => e.guard),
      raiders: troops.filter((e) => !e.guard && e.active),
    };
  }
  const before = armies();
  assert.ok(
    before.forts.length >= 72,
    "the first district has its full perimeter before reaching Modern",
  );
  assert.equal(before.forts.filter((f) => f.kind === 20).length, 3);
  const towers = before.forts.filter((f) => f.kind === 21);
  assert.equal(towers.length, 2);
  for (const tower of towers) {
    const crew = before.troops.filter((e) => e.tower === tower.id);
    assert.equal(crew.length, 4);
    assert.equal(new Set(crew.map((e) => e.x + "," + e.z)).size, 4);
    assert.ok(
      crew.every(
        (e) => e.kind === 3 && Math.hypot(e.x - tower.x, e.z - tower.z) < 2,
      ),
    );
  }
  assert.equal(before.guards.length, 7);
  assert.equal(before.raiders.length, 0);
  s.enable_raids(1);
  run(121);
  const party = armies().raiders;
  assert.equal(party.length, 13);
  for (const kind of [0, 2, 3, 7, 9])
    assert.ok(
      party.some((e) => e.kind === kind),
      "missing role " + kind,
    );
  for (const e of party)
    assert.ok(before.troops.some((b) => !b.guard && b.id === e.id));
  run(32);
  assert.ok(
    armies().raiders.every((e) => e.x < w.riverX(e.z)),
    "all raiders crossed",
  );
  // An incursion at home still triggers a response with a full force away.
  const worker = s.spawn_worker(106, 12);
  assert.ok(worker >= 0);
  run(1 / 30);
  assert.ok(armies().guards.every((g) => g.active));
  assert.equal(armies().raiders.length, party.length);
  run(15);
  const after = armies();
  assert.ok(after.guards.some((g) => g.hits > 0));
  for (const g of before.guards) {
    const now = after.guards.find((e) => e.id === g.id);
    assert.ok(!now.active && Math.hypot(now.x - g.x, now.z - g.z) < 3);
  }
  s.enable_raids(0);
  run(1 / 30);
  assert.equal(armies().troops.filter((e) => e.returning).length, party.length);
  run(30);
  assert.ok(
    armies().troops.every((e) => !e.active && !e.returning && e.x > 58),
  );
});
test("A staffed rival lodge and upgraded mine supply industry even without surface coal", () => {
  const { sites, firstVehicle, working, loads, mineLevels } = simulate(
    5,
    3200,
    false,
  );
  assert.ok(sites.has(17));
  assert.ok(working.has(23) && working.has(24));
  assert.ok(mineLevels.has(5));
  assert.ok(loads.has(10), "a miner carries coal in a deep mine load");
  assert.ok(
    sites.has(31) && loads.has(5),
    "the separate coal mine also supplies the town",
  );
  assert.ok(firstVehicle > 0);
});
