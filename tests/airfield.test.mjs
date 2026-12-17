import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { generate } from "./support/battlefield.mjs";
import { GRID_SIZE } from "./support/map.mjs";
const wasm = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
test("Aircraft hold a steady cruise across each mountain and stay on the apron when parked", async () => {
  for (const map of ["river", "plains", "coast", "triad", "crossroads"]) {
    const { field, aircraftHeight, cruiseHeight, height } = await generate(
      3279527557,
      map,
    );
    for (const { x, z, w, h } of field.ridges) {
      for (const plane of [true, false]) {
        const base = plane ? 12.78 : 9.55;
        assert.equal(
          aircraftHeight(x, z, plane, 0, () => 0.15),
          0.15 + (plane ? 0.78 : 1.55),
        );
        for (let dz = -h; dz <= h; dz += 2) {
          let last;
          for (let dx = -w - 65; dx <= w + 65; dx++) {
            const y = aircraftHeight(x + dx, z + dz, plane, 1, height);
            assert.ok(
              y > height(x + dx, z + dz) + 0.5,
              map + " peak clearance",
            );
            if (last !== undefined)
              assert.ok(
                Math.abs(y - last) <= 0.3001,
                map + " gradual approach",
              );
            assert.equal(y, cruiseHeight(x + dx, z + dz, base));
            last = y;
          }
        }
      }
    }
  }
});
function city() {
  const s = new WebAssembly.Instance(wasm).exports;
  s.init();
  s.enable_raids(0);
  s.add_starting_building(0, -40, -27, 0);
  for (let i = 0; i < 5; i++) s.dev_advance();
  for (const kind of [20, 21]) assert.equal(s.dev_spawn(kind, -50, -15), -1);
  s.dev_advance();
  s.dev_grant_all();
  s.add_starting_building(32, -40, 70, 0);
  s.add_starting_building(32, 50, 70, 0);
  const a = s.add_starting_building(33, -40, 0, 0),
    b = s.add_starting_building(33, 50, 0, Math.PI / 2);
  const tick = (n) => {
    for (let i = 0; i < n; i++) s.step(1 / 30);
  };
  const pos = (id) =>
    Array.from(new Float32Array(s.memory.buffer, s.state_ptr() + id * 16, 2));
  const parked = (id, x, z) => {
    const p = pos(id);
    assert.ok(Math.hypot(p[0] - x, p[1] - z) < 0.1, p + " vs " + [x, z]);
    assert.equal(
      new Float32Array(s.memory.buffer, s.details_ptr() + id * 20, 5)[3],
      0,
    );
  };
  return { s, a, b, tick, pos, parked };
}
test("All airports and dev spawns share two plane slots and one helicopter slot, including reservations", () => {
  const { s, a, b, tick, parked } = city();
  const resources = () => [0, 6, 7].map((i) => s.stock(i));
  assert.equal(s.train(a, 20), 1);
  assert.equal(s.train(b, 20), 1);
  const stock = resources();
  assert.equal(s.train(a, 20), -8);
  assert.equal(s.dev_spawn(20, 0, 8), -8);
  assert.deepEqual(resources(), stock);
  assert.equal(s.cancel_training(b), 1);
  assert.equal(s.train(a, 20), 1);
  assert.deepEqual(resources(), stock);
  assert.equal(s.train(b, 21), 1);
  assert.equal(s.train(a, 21), -8);
  tick(2400);
  assert.equal(s.unit_count(), 3);
  parked(0, 53, 2);
  parked(1, -52.48, 0.62);
  parked(2, -48.54, 0.62);
  assert.equal(s.train(b, 20), -8);
  assert.equal(s.train(b, 18), 1);
  assert.equal(s.relocate_building(a, -40, 45, Math.PI / 2, 0), 1);
  tick(2);
  parked(1, -39.38, 57.48);
  parked(2, -39.38, 53.54);
});
test("A plane completes one ordered pass then returns, recharges and can fly again", () => {
  const { s, a, tick, parked } = city();
  assert.equal(s.train(a, 20), 1);
  tick(1200);
  const target = s.spawn_enemy_kind(8, -5, 18);
  const hp = () =>
    new Float32Array(s.memory.buffer, s.enemies_ptr() + target * 32, 8)[3];
  tick(1);
  assert.equal(s.attack_enemy(0, target), 1);
  tick(240);
  assert.equal(hp(), 240);
  assert.equal(s.attack_enemy(0, target), 0);
  tick(300);
  parked(0, -52.48, 0.62);
  tick(60);
  assert.equal(s.attack_enemy(0, target), 1);
  tick(570);
  assert.equal(hp(), 60);
  parked(0, -52.48, 0.62);
});
test("Two planes queue, taxi, roll and land on the rotated runway before returning to separate bays", () => {
  const { s, b, tick, pos, parked } = city();
  for (let i = 0; i < 2; i++) assert.equal(s.train(b, 20), 1);
  tick(2400);
  // Airport B is rotated a quarter turn. Measure progress in runway coordinates.
  const sample = (id) => {
    const [x, z] = pos(id);
    return {
      x: -z,
      z: x - 50,
      lift: new Float32Array(s.memory.buffer, s.details_ptr() + id * 20, 5)[3],
    };
  };
  const tracks = [[], []];
  assert.equal(s.move_unit(0, 6, 6, 0), 1);
  assert.equal(s.move_unit(1, 8, 7, 0), 1);
  const length = s.refresh_routes();
  const routes = new Float32Array(s.memory.buffer, s.routes_ptr(), length);
  let index = 0;
  for (const [id, goal] of [
    [0, [6, 6]],
    [1, [8, 7]],
  ]) {
    assert.equal(routes[index++], id);
    const count = routes[index++];
    assert.ok(count > 4);
    index += count * 2;
    assert.ok(
      Math.abs(routes[index - 4] - (50 - 5.76)) < 0.01,
      "runway aligned before the destination",
    );
    assert.deepEqual([...routes.slice(index - 2, index)], goal);
  }
  assert.equal(index, length);
  for (let frame = 0; frame < 1200; frame++) {
    tick(1);
    let onStrip = 0;
    for (const [id, track] of tracks.entries()) {
      const p = sample(id);
      const old = track.at(-1);
      if (old)
        assert.ok(
          Math.hypot(p.x - old.x, p.z - old.z) < 1,
          "no jump from the bay or on final approach",
        );
      if (p.lift < 1 && p.lift > 0)
        assert.ok(
          Math.abs(p.z + 5.76) < 0.01,
          "climb and descent follow the strip",
        );
      if (p.lift < 1 && Math.abs(p.z + 5.76) < 0.1) onStrip++;
      track.push(p);
    }
    assert.ok(onStrip <= 1);
  }
  assert.ok(
    tracks[1].slice(0, 100).every((p) => Math.abs(p.z - 0.62) < 0.01),
    "second plane waits at its stand",
  );
  for (const track of tracks) {
    const up = track.findIndex((p) => p.lift > 0);
    const down = track.findIndex((p, i) => i > up && p.lift === 0);
    assert.ok(up > 0 && down > up);
    // The thresholds can fall between consecutive 30 Hz samples.
    assert.ok(track[up - 1].x <= 3 && track[up].x > 3);
    assert.ok(track[down - 1].x < -3 && track[down].x >= -3);
    const groundRoll = (segment) =>
      segment.filter((p) => Math.abs(p.z + 5.76) < 0.01 && p.lift === 0);
    for (const segment of [track.slice(0, up), track.slice(down)]) {
      const strip = groundRoll(segment);
      assert.ok(strip.at(-1).x - strip[0].x > 14);
    }
    assert.ok(
      track
        .slice(down)
        .some((p) => Math.abs(p.z + 2.62) < 0.01 && Math.abs(p.x) < 0.15),
      "returns along the taxiway",
    );
    assert.ok(track.some((p) => p.lift === 1));
  }
  parked(0, 50.62, 12.48);
  parked(1, 50.62, 8.54);
});

test("Four passengers can board the helipad, fly across blocked ground, unload, and leave the helicopter to return", () => {
  const { s, a, tick, parked, pos } = city();
  for (let i = 0; i < GRID_SIZE; i++) s.set_blocked(GRID_SIZE / 2, i, 1);
  assert.equal(s.train(a, 21), 1);
  tick(900);
  parked(0, -42, 3);
  const seat = (id) =>
    new Int32Array(s.memory.buffer, s.transport_ptr() + id * 8, 2)[1];
  const ids = [3, 4, 19, 5].map((k, i) => s.spawn_kind(k, -45 + 2 * i, 14));
  for (const id of ids) assert.equal(s.board_unit(id, 0), 1);
  tick(180);
  assert.deepEqual(ids.map(seat), [1, 1, 1, 1]);
  assert.equal(s.unload_at(0, 1, 22), 0);
  assert.equal(s.unload_at(0, 28, 22), 1);
  tick(260);
  assert.deepEqual(ids.map(seat), [0, 0, 0, 0]);
  for (const id of ids) assert.ok(pos(id)[0] > 20);
  tick(420);
  parked(0, -42, 3);
});

test("Return home cancels a queued departure and recalls a plane before its distant waypoint", () => {
  const { s, a, tick, parked, pos } = city();
  for (let i = 0; i < 2; i++) assert.equal(s.train(a, 20), 1);
  tick(2400);
  assert.equal(s.return_aircraft(0), 0);
  for (let i = 0; i < 2; i++) assert.equal(s.move_unit(i, 112, 25, 0), 1);
  tick(30);
  assert.equal(s.return_aircraft(1), 1);
  tick(130);
  parked(1, -48.54, 0.62);
  assert.equal(s.return_aircraft(0), 1);
  s.step(0);
  assert.equal(new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1], 31);
  for (let i = 0; i < 18; i++) {
    tick(30);
    assert.ok(pos(0)[0] < 30, "recalled plane skipped the far waypoint");
  }
  parked(0, -52.48, 0.62);
  parked(1, -48.54, 0.62);
});

test("Return home cancels helicopter drop-off, retains passengers and supports a later unload", () => {
  const { s, a, tick, parked, pos } = city();
  assert.equal(s.train(a, 21), 1);
  tick(900);
  const rider = s.spawn_kind(3, -42, 14);
  const seated = () =>
    new Int32Array(s.memory.buffer, s.transport_ptr() + rider * 8, 2)[1];
  assert.equal(s.board_unit(rider, 0), 1);
  tick(180);
  assert.equal(seated(), 1);
  assert.equal(s.unload_at(0, 70, 22), 1);
  tick(90);
  assert.ok(pos(0)[0] > -38);
  assert.equal(s.return_aircraft(rider), -1);
  assert.equal(s.return_aircraft(0), 1);
  tick(1);
  assert.equal(new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1], 31);
  tick(240);
  parked(0, -42, 3);
  assert.equal(seated(), 1);
  assert.equal(s.unload_unit(0, rider), 1);
  tick(1);
  assert.equal(seated(), 0);
});

test("Losing aircraft frees their berths and the next replacements can queue", () => {
  const { s, a, b, tick } = city();
  const base = s.add_starting_building(35, -90, -50, 0);
  for (const kind of [20, 20, 21]) assert.equal(s.train(a, kind), 1);
  tick(3300);
  assert.equal(s.train(b, 21), -8);
  assert.equal(s.train(b, 20), -8);
  assert.equal(s.launch(base, -46, 1), 1);
  tick(200);
  assert.equal(s.train(b, 21), 1);
  assert.equal(s.train(b, 20), 1);
});
