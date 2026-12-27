import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { module, read } from "./support/battlefield.mjs";
const bundle = await build({
  entryPoints: ["src/multiplayer/lockstep.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const { Lockstep } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

function game(init) {
  const s = new WebAssembly.Instance(module).exports;
  for (const seat of [0, 1]) {
    s.init();
    s.set_raid_seed(123);
    init(s, seat);
    s.step(0);
    s.duel_switch();
  }
  s.duel_start();
  return s;
}
test("Only complete visible trains cross to the other seat's renderer, without stock or depot IDs", async () => {
  const code = await build({
    entryPoints: ["src/simulation/rival-trains.ts"],
    bundle: true,
    format: "esm",
    write: false,
  });
  const { rivalTrains } = await import(
    "data:text/javascript;base64," +
      Buffer.from(code.outputFiles[0].text).toString("base64")
  );
  const s = game((s, side) => {
    for (let i = 0; i < 6; i++) s.dev_advance();
    s.restore_technologies(2 ** 26 + 2 ** 45);
    const x = side ? 80 : -80;
    const source = s.add_starting_building(28, x - 14, -8, 0),
      sink = s.add_starting_building(28, x + 14, -8, 0);
    s.add_starting_building(1, x + 25, -8, 0);
    s.add_starting_building(37, x - 25, -8, 0);
    for (let i = -14; i <= 14; i += 4) s.add_starting_building(29, x + i, 0, 0);
    s.assign_workplace(s.spawn_worker(x - 14, -3), source);
    s.assign_workplace(s.spawn_worker(x + 14, -3), sink);
  });
  for (let i = 1; i <= 450; i++) s.duel_step(i);
  const sight = new Uint8Array(176 * 176);
  for (let seat = 0; seat < 2; seat++) {
    assert.equal(s.rival_rail_len(0), 7);
    sight.fill(0);
    assert.equal(rivalTrains(s, 0, true, sight), null);
    const clear = rivalTrains(s, 0, false, sight);
    assert.ok(seat === 0 ? clear.rows[0] > 0 : clear.rows[0] < 0);
    assert.deepEqual(Array.from(clear.tankers.slice(0, 4)), [0, 0, 0, 1]);
    sight.fill(2);
    assert.deepEqual(rivalTrains(s, 0, true, sight), clear);
    const [x, z] = clear.tankers.slice(4, 6);
    sight[Math.floor((z + 176) / 2) * 176 + Math.floor((x + 176) / 2)] = 1;
    assert.equal(rivalTrains(s, 0, true, sight), null);
    s.duel_switch();
  }
});

test("Both seats pay for independent, synchronized coastal shipments", () => {
  function pair() {
    return game((s, side) => {
      for (let i = 0; i < 5; i++) s.dev_advance();
      s.restore_technologies(2 ** 26);
      s.add_starting_building(28, side ? 80 : -80, 0, 0, 0);
      s.add_starting_building(1, side ? 60 : -60, 0, 0, 0);
      for (const [kind, amount] of [
        [0, 620],
        [1, 60],
        [7, 2],
      ])
        s.dev_grant(kind, amount);
    });
  }
  const a = pair(),
    b = pair();
  for (const s of [a, b]) {
    for (const side of [0, 1]) {
      assert.equal(s.freight_order(0, 0, 3, 300, 3), 0);
      assert.equal(s.freight_order(0, 0, side ? 6 : 3, 300, 0), 1);
      s.duel_switch();
    }
    for (let i = 1; i <= 900; i++) s.duel_step(i);
    for (const side of [0, 1]) {
      assert.equal(s.stock(0), 300);
      assert.equal(s.stock(7), 0);
      assert.equal(s.stock(3), side ? 0 : 60);
      assert.equal(s.stock(6), side ? 40 : 0);
      s.duel_switch();
    }
  }
  assert.equal(a.duel_hash(), b.duel_hash());
  a.freight_order(0, 0, 3, 300, 1);
  assert.notEqual(a.duel_hash(), b.duel_hash());
});

test("Grid priorities remain independent and synchronized for both towns", () => {
  function start() {
    return game((s, side) => {
      for (let i = 0; i < 6; i++) s.dev_advance();
      s.restore_technologies(2 ** 37 + 2 ** 45);
      for (const [kind, z] of [
        [1, -30],
        [22, 0],
        [32, 20],
        [37, 40],
        [28, 60],
      ])
        s.add_starting_building(kind, side ? 64 : -64, z, 0, 0);
    });
  }
  const a = start(),
    b = start();
  for (const s of [a, b]) {
    s.grid_policy(1);
    s.duel_switch();
    s.grid_policy(3);
    s.duel_switch();
    for (let i = 1; i <= 2700; i++) s.duel_step(i);
    assert.equal(s.grid_info(14), 1);
    assert.equal(s.grid_info(20), 1);
    s.duel_switch();
    assert.equal(s.grid_info(14), 3);
    s.duel_switch();
  }
  assert.equal(a.duel_hash(), b.duel_hash());
  a.grid_policy(2);
  assert.notEqual(a.duel_hash(), b.duel_hash());
});
test("Splitwater shares bridge changes even when town site IDs differ", () => {
  const s = game((s, side) => {
    s.add_starting_building(1, side ? 84 : -84, -2, 0);
    if (side) s.add_starting_building(0, 93, -1, 0);
    s.add_starting_building(3, 0, 13, 0, 32);
    if (!side) s.add_starting_building(3, 0, -40, 0, 30);
  });
  assert.equal(s.building_count(), 3);
  s.duel_switch();
  assert.equal(s.building_count(), 4);
  assert.equal(s.demolish(2), 1);
  s.duel_sites();
  s.duel_switch();
  s.duel_step(1);
  const sites = new Float32Array(s.memory.buffer, s.buildings_ptr(), 12);
  assert.ok(sites[7] < 0 && sites[11] === 1);
  assert.equal(s.demolish(2), 1);
  s.duel_sites();
  s.duel_step(2);
  s.duel_switch();
  const east = new Float32Array(s.memory.buffer, s.buildings_ptr(), 16);
  assert.ok(east[7] === 1 && east[11] < 0 && east[15] < 0);
});

test("The opponent sees actual harvesting and return loads for every field resource", () => {
  for (const raw of [0, 1, 2, 3, 4, 5]) {
    const s = game((s, side) => {
      for (let i = 0; i < 6; i++) s.dev_advance();
      const x = side ? 60 : -60;
      s.add_starting_building(1, x, 0, 0, 0);
      s.spawn_worker(x, 7);
      s.add_resource(raw, -60, 14, 1.5, 120);
    });
    assert.equal(s.gather(0, 0), 1);
    const phases = new Set();
    for (let i = 1; i <= 600; i++) {
      s.duel_step(i);
      const [, phase, amount] = read(s, "details_ptr", 5);
      if (phase !== 3 && phase !== 4) continue;
      s.duel_switch();
      const [action, carried, cargo] = read(s, "enemy_town_ptr", 11).slice(7);
      assert.equal(action, phase);
      assert.equal(carried, amount);
      assert.equal(cargo, raw);
      s.duel_switch();
      phases.add(phase);
      if (phases.size === 2) break;
    }
    assert.deepEqual([...phases], [3, 4]);
  }
});
test("Duel separates stock, housing, fog and orders, shares depletion and blocks duplicate plots", () => {
  const s = game((s, seat) => {
    const x = seat ? 60 : -60;
    s.add_starting_building(1, x, 0, 0, 0);
    s.add_starting_building(0, x, 14, 0, 0);
    s.spawn_worker(x, 7);
    s.add_resource(0, -60, 10, 1, 10);
    s.set_fog(1);
    if (!seat) s.dev_grant_all();
  });
  assert.equal(s.attack_enemy(0, 0), 0);
  assert.ok(s.stock(0) > 0);
  assert.equal(s.gather(0, 0), 1);
  for (let n = 1; n < 650; n++) assert.equal(s.duel_step(n), 0);
  assert.equal(read(s, "resources_ptr", 1)[0], 0);
  assert.ok(s.build_rotated(0, 0, -36, 0, 0, 0) >= 0);
  s.step(0);
  s.duel_sites();
  s.duel_switch();
  assert.equal(s.stock(0), 0);
  assert.equal(read(s, "resources_ptr", 1)[0], 0);
  assert.equal(s.building_count(), 2);
  assert.equal(s.can_place(0, -20, 0), 0); // Unexplored by the second seat.
  s.set_fog(0);
  assert.equal(s.can_place(0, -36, 0), 0);
  assert.ok(s.can_place(0, -20, 0));
  assert.equal(read(s, "state_ptr", 1)[0], 60);
});

test("Duel resolves simultaneous damage on both actual armies without AI", () => {
  const s = game((s, i) => {
    const sign = i ? 1 : -1;
    s.add_starting_building(1, sign * 60, 0, 0, 0);
    s.spawn_kind(0, sign * 0.6, 0);
    s.spawn_worker(sign * 60, 10);
  });
  const start = read(s, "unit_combat_ptr", 1)[0];
  for (let n = 1; n < 8; n++) s.duel_step(n);
  const a = read(s, "unit_combat_ptr", 1)[0];
  assert.ok(a < start);
  s.duel_switch();
  assert.equal(read(s, "unit_combat_ptr", 1)[0], a);
  assert.equal(read(s, "enemies_ptr", 4)[3], a);
  assert.equal(s.unit_count(), 2);
});

test("In a duel archers fire at maximum range, then target workers and the building face in reach", () => {
  const s = game((s, side) => {
    if (!side) {
      s.add_starting_building(1, -60, 0, 0);
      s.spawn_kind(3, 0, 0);
    } else {
      s.add_starting_building(1, 14, 0, 0);
      s.spawn_worker(0, 6);
      s.spawn_kind(3, 0, 12);
    }
  });
  s.duel_step(1);
  assert.equal(read(s, "unit_combat_ptr", 4)[2], 2, "fighter first");
  s.duel_switch();
  assert.equal(s.move_unit(1, 0, 40, 2), 1);
  s.duel_switch();
  for (let i = 2; i <= 240; i++) s.duel_step(i);
  s.duel_switch();
  assert.equal(read(s, "unit_combat_ptr", 1)[0], 0, "worker in range");
  assert.ok(
    read(s, "building_health_ptr", 1)[0] < 400,
    "storehouse edge in range",
  );
  assert.ok(read(s, "state_ptr", 8)[5] > 35, "retreat kept going");
});

test("Either human town automatically sends a detachment when its hall is hit", () => {
  for (const home of [0, 1]) {
    const s = game((s, seat) => {
      s.add_starting_building(1, seat === home ? -90 : 75, 0, 0);
      if (seat === home) {
        s.add_starting_building(4, 0, 0, 0);
        for (let i = 0; i < 8; i++) s.spawn_kind(3, -80, i * 1.6 - 6);
      } else s.spawn_kind(3, 8, 0);
    });
    if (home === 0) s.duel_switch();
    assert.equal(s.attack_enemy(0, 3), 1);
    if (home === 0) s.duel_switch();
    for (let i = 1; i <= 150; i++) s.duel_step(i);
    if (home === 1) s.duel_switch();
    const before = read(s, "building_health_ptr", 4)[2];
    assert.ok(before > 0 && before < 600);
    const positions = read(s, "state_ptr", 32);
    assert.equal(positions.filter((x, i) => i % 4 === 0 && x > -75).length, 2);
  }
});
test("Duel ends only after both storehouse and workers are lost", () => {
  const s = game((s, i) => {
    if (i === 1) {
      s.restore_building(1, 0, 0, 0, 1, 0.01, 0);
      s.spawn_worker(0, 8);
    } else {
      s.add_starting_building(1, -60, 0, 0, 0);
      for (let j = 0; j < 5; j++) s.spawn_kind(3, j - 2, 10);
    }
  });
  for (let j = 0; j < 5; j++) assert.equal(s.attack_enemy(j, 1), 1);
  let result = 0;
  for (let i = 1; i <= 800 && !result; i++) result = s.duel_step(i);
  assert.equal(result, 2);
  s.duel_switch();
  assert.equal(read(s, "building_health_ptr", 1)[0], 0);
  assert.equal(read(s, "unit_combat_ptr", 1)[0], 0);
});

test("Turn stream tolerates asymmetric latency, jitter and a short stall with identical state and bounded queues", () => {
  const log = [[], []],
    links = [[], []],
    failure = [];
  let now = 0;
  const peers = [0, 1].map(
    (side) =>
      new Lockstep(side, {
        send(packet) {
          const lag =
            (side ? 85 : 55) +
            Math.round(Math.sin(now * 0.04) * 21) +
            (now > 4400 && now < 4700 ? 300 : 0);
          links[1 - side].push([now + lag, packet]);
        },
        run(player, order) {
          log[side].push([player, order.node, peers[side].tick]);
        },
        hash() {
          return log[side].length;
        },
        step() {
          return 0;
        },
        finish(m) {
          failure.push(m);
        },
      }),
  );
  for (const p of peers) p.start();
  for (; now < 30000; now += 5) {
    if (now % 310 === 0 && now < 29000)
      peers[now % 620 ? 1 : 0].order({ type: "gather", ids: [1], node: now });
    for (const [side, p] of peers.entries()) {
      const q = links[side];
      while (q.length && q[0][0] <= now) p.receive(q.shift()[1], now);
      p.advance(now);
      assert.ok(q.length < 24);
    }
  }
  assert.deepEqual(failure, []);
  assert.deepEqual(log[0], log[1]);
  assert.equal(log[0].length, 94);
  assert.ok(
    peers.every((p) => p.tick >= 870 && p.tick <= 903),
    peers.map((p) => p.tick).join(","),
  );
});

test("A missing or invalid turn or divergent checkpoint stops play. Developer commands never enter the match.", () => {
  for (const invalid of [
    [0, 0, 8],
    [2, []],
    [1, [{ type: "devGrantAll" }]],
    [1, [{ type: "move", orders: [null] }]],
    [1, [{ type: "reset" }]],
    [1, [{ type: "gridPolicy", mode: 5 }]],
    [1, [{ type: "gridPolicy" }]],
  ]) {
    let stopped = false;
    const packets = [];
    const p = new Lockstep(0, {
      send(v) {
        packets.push(JSON.parse(v));
      },
      step() {
        throw Error("unexpected step");
      },
      hash() {
        return 7;
      },
      finish() {
        stopped = true;
      },
    });
    p.order({ type: "devAdvance" });
    p.start();
    assert.deepEqual(packets[1], [1, []]);
    if (invalid[0] !== 0) p.receive("[0,0,7]", 0);
    p.receive(JSON.stringify(invalid), 1);
    assert.ok(stopped);
  }
});
