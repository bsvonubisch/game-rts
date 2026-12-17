import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
function game() {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  s.enable_raids(0);
  for (let i = 0; i < 6; i++) s.dev_advance();
  function tick(n) {
    for (let i = 0; i < n; i++) s.step(1 / 30);
  }
  const hp = (id) =>
    new Float32Array(s.memory.buffer, s.enemies_ptr(), 8 * s.enemy_count())[
      8 * id + 3
    ];
  const battle = () =>
    Array.from(new Float32Array(s.memory.buffer, s.battle_ptr(), 21));
  return { s, tick, hp, battle };
}
test("Modern vehicles face the road around an obstacle while pursuing a target", () => {
  for (const kind of [11, 15, 16, 17]) {
    const { s, tick } = game();
    s.add_starting_building(1, 0, 0, 0);
    const id = s.spawn_kind(kind, -24, 0);
    const goal = s.spawn_enemy_kind(8, 24, 0);
    assert.equal(s.attack_enemy(id, goal), 1);
    s.step(0);
    let turns = 0;
    let x = -24,
      z = 0;
    for (let i = 0; i < 320; i++) {
      tick(1);
      const [px, pz, yaw, moving] = new Float32Array(
        s.memory.buffer,
        s.state_ptr(),
        4,
      );
      const dx = px - x,
        dz = pz - z;
      x = px;
      z = pz;
      const stride = Math.hypot(dx, dz);
      if (!moving || stride < 0.05 || i === 0) continue;
      if (Math.abs(dz) > 0.05) turns++;
      assert.ok(
        (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / stride > 0.99,
        `vehicle ${kind} slid at tick ${i}`,
      );
    }
    assert.ok(turns > 10);
  }
});
test("Air cover is automatic, ignores ground units and overlapping circles do not stack", () => {
  const { s, tick, hp } = game();
  s.add_starting_building(36, -40, 0, 0, 0);
  s.add_starting_building(36, -40, 16, 0, 0);
  const air = s.spawn_enemy_kind(18, -21, 8),
    ground = s.spawn_enemy_kind(0, -21, 9),
    outside = s.spawn_enemy_kind(18, 15, 0);
  assert.ok(air >= 0 && ground >= 0 && outside >= 0);
  tick(1);
  const unit = hp(ground);
  assert.equal(hp(air), 41);
  tick(60);
  assert.equal(hp(air), 0);
  assert.equal(hp(ground), unit);
  assert.equal(hp(outside), 65);
});
test("A mobile flak team intercepts a drone before engaging closer infantry", () => {
  const { s, tick, hp } = game();
  s.restore_technologies(2 ** 44);
  s.spawn_kind(22, 0, 0);
  const infantry = s.spawn_enemy_kind(0, 6, 0);
  const drone = s.spawn_enemy_kind(18, 12, 0);
  tick(6);
  assert.equal(hp(drone), 21);
  assert.equal(hp(infantry), 110);
  tick(56);
  assert.equal(hp(drone), 0);
});
test("Modern RPG infantry prefer nearby game vehicles and have a separate building bonus", () => {
  for (const [type, start, loss] of [
    [0, 110, 16],
    [7, 190, 105],
    [8, 420, 105],
  ]) {
    const { s, tick, hp } = game();
    s.spawn_kind(19, 0, 0);
    const id = s.spawn_enemy_kind(type, 10, 0);
    const closer = type === 7 ? s.spawn_enemy_kind(0, 5, 0) : -1;
    tick(6);
    assert.equal(hp(id), start - loss, "target type " + type);
    if (closer >= 0) assert.equal(hp(closer), 110);
  }
});
test("Airport drones stay on station until ordered and spend one unit per hit", () => {
  const { s, tick, hp, battle } = game();
  const id = s.spawn_kind(18, 0, 0),
    site = s.spawn_enemy_kind(8, 28, 0),
    air = s.spawn_enemy_kind(18, 0, 5);
  const own = () => new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 4);
  tick(90);
  assert.equal(hp(site), 420);
  assert.equal(s.attack_enemy(id, air), 0);
  assert.equal(s.attack_enemy(id, site), 1);
  tick(12);
  assert.equal(s.move_unit(id, 0, 0, 0), 1);
  tick(80);
  assert.equal(hp(site), 420);
  assert.equal(own()[0], 65);
  assert.equal(s.attack_enemy(id, site), 1);
  tick(80);
  assert.equal(hp(site), 275);
  assert.equal(own()[0], 0);
  assert.equal(own()[3], 1);
  assert.equal(battle()[0], 0);
  assert.equal(s.attack_enemy(id, site), 0);
});
test("A second drone keeps its housing slot and stops when the first ends the fight", () => {
  const { s, tick, hp } = game();
  const a = s.spawn_kind(18, -3, 0),
    b = s.spawn_kind(18, -28, 0);
  const first = s.spawn_enemy_kind(0, 0, 0),
    other = s.spawn_enemy_kind(0, 10, 0);
  tick(1);
  for (const id of [a, b]) assert.equal(s.attack_enemy(id, first), 1);
  tick(100);
  assert.equal(hp(first), 0);
  assert.equal(hp(other), 110);
  assert.equal(s.move_unit(b, -30, 10, 0), 1);
});
test("Modern guards become snipers, favor infantry, and only movement reveals them", () => {
  const { s, tick, hp } = game();
  const sniper = s.spawn_kind(4, 0, 0);
  const phase = () => new Float32Array(s.memory.buffer, s.details_ptr(), 5)[1];
  tick(3);
  assert.equal(phase(), 27);
  const vehicle = s.spawn_enemy_kind(7, 8, 0),
    infantry = s.spawn_enemy_kind(0, 24, 0);
  tick(4);
  assert.equal(hp(vehicle), 190);
  assert.equal(hp(infantry), 38);
  assert.equal(phase(), 27, "firing while stationary");
  assert.equal(s.move_unit(sniper, -12, 0, 0), 1);
  tick(10);
  assert.notEqual(phase(), 27);
  tick(105);
  assert.equal(phase(), 27);
});
test("Snipers stay put and reject vehicles, buildings and targets beyond reach", () => {
  const { s, tick, hp } = game();
  const id = s.spawn_kind(4, 0, 0);
  const site = s.spawn_enemy_kind(8, 12, 0),
    vehicle = s.spawn_enemy_kind(7, 8, 7),
    far = s.spawn_enemy_kind(0, -27, 0);
  tick(2);
  for (const target of [site, vehicle, far])
    assert.equal(s.attack_enemy(id, target), 0);
  tick(120);
  assert.deepEqual(
    Array.from(new Float32Array(s.memory.buffer, s.state_ptr(), 2)),
    [0, 0],
  );
  assert.equal(hp(site), 420);
  assert.equal(hp(vehicle), 190);
  assert.equal(hp(far), 110);
  assert.equal(s.move_unit(id, -11, 0, 0), 1);
  tick(100);
  assert.ok(
    Math.abs(new Float32Array(s.memory.buffer, s.state_ptr(), 2)[0] + 11) <
      0.12,
  );
});
test("A hidden stationary sniper is ignored in close contact, even while firing", () => {
  const { s, tick, hp } = game();
  s.spawn_kind(4, 0, 0);
  const enemy = s.spawn_enemy_kind(0, 1.3, 0);
  tick(35);
  assert.equal(hp(enemy), 38);
  assert.equal(
    new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 4)[0],
    120,
  );
});
test("Modern mixed crews can leave, return, and hold four places", () => {
  const { s, tick } = game();
  const site = s.add_starting_building(5, 0, 0, 0);
  const ids = [3, 3, 4, 19].map((k, i) => s.spawn_kind(k, -4 + i * 2, 5));
  for (const id of ids) assert.equal(s.garrison_unit(id, site), 1);
  tick(155);
  const crew = () =>
    Array.from(new Float32Array(s.memory.buffer, s.towers_ptr(), 8));
  assert.deepEqual(crew(), [0, 1, 1, 1, 2, 1, 3, 1]);
  assert.equal(s.ungarrison(site, 2), 1);
  assert.equal(s.garrison_unit(2, site), 1);
  tick(155);
  assert.deepEqual(crew(), [0, 1, 1, 1, 2, 1, 3, 1]);
});
test("A Modern map effect levels full-health buildings of both sides inside the circle", () => {
  const { s, tick, hp } = game();
  const silo = s.add_starting_building(35, -90, 0, 0);
  const hall = s.add_starting_building(4, -6, 0, 0);
  const far = s.add_starting_building(0, -26, 0, 0);
  const site = s.spawn_enemy_kind(8, 11, 0);
  assert.ok(Math.min(silo, hall, far, site) >= 0);
  const progress = (i) =>
    new Float32Array(s.memory.buffer, s.buildings_ptr(), 12)[i * 4 + 3];
  assert.equal(s.launch(silo, 0, 0), 1);
  tick(150);
  assert.equal(progress(hall), 1);
  assert.equal(hp(site), 420);
  tick(35);
  assert.equal(progress(hall), -1);
  assert.equal(hp(site), 0);
  assert.equal(progress(far), 1);
});
test("A map effect reaches the crew of a staffed tower", () => {
  const { s, tick } = game();
  const tower = s.add_starting_building(5, 0, 0, 0);
  const silo = s.add_starting_building(35, -90, 0, 0);
  for (const [i, kind] of [3, 3, 4, 19].entries()) {
    const unit = s.spawn_kind(kind, -4 + i * 2, 5);
    assert.equal(s.garrison_unit(unit, tower), 1);
  }
  tick(160);
  assert.deepEqual(
    Array.from(new Float32Array(s.memory.buffer, s.towers_ptr(), 8)),
    [0, 1, 1, 1, 2, 1, 3, 1],
  );
  assert.equal(s.launch(silo, 0, 0), 1);
  tick(185);
  const units = new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 16);
  for (let id = 0; id < 4; id++) assert.equal(units[id * 4], 0);
});
test("Map effects hit both armies, including friendly and concealed units, only inside the circle", () => {
  const { s, tick, hp } = game();
  const silo = s.add_starting_building(35, -90, 0, 0, 0);
  const own = s.spawn_kind(4, 2, 0),
    worker = s.spawn_kind(1, 0, 3),
    far = s.spawn_kind(1, 24, 0);
  const enemy = s.spawn_enemy_kind(18, 0, 0);
  assert.equal(s.launch(silo, 0, 0), 1);
  const health = (i) =>
    new Float32Array(s.memory.buffer, s.unit_combat_ptr(), 4 * s.unit_count())[
      4 * i
    ];
  tick(150);
  assert.ok(health(own) > 0 && health(worker) > 0 && hp(enemy) > 0);
  tick(35);
  assert.equal(hp(enemy), 0);
  assert.equal(health(own), 0);
  assert.equal(health(worker), 0);
  assert.ok(health(far) > 0);
});
test("A single completed silo grants a delayed map effect with a persistent game cooldown", () => {
  const { s, tick, hp, battle } = game();
  const incomplete = s.restore_building(35, -90, 0, 0, 0.5, 1, 0);
  assert.ok(incomplete >= 0);
  assert.equal(s.launch(incomplete, 40, 0), 0);
  assert.equal(s.demolish(incomplete), 1);
  const id = s.add_starting_building(35, -90, 0, 0, 0);
  assert.ok(id >= 0);
  assert.ok(s.add_starting_building(35, -70, 0, 0, 0) < 0);
  assert.equal(s.launch(id, NaN, 0), 0);
  assert.equal(s.launch(id, 180, 0), 0);
  const enemy = s.spawn_enemy_kind(18, 40, 0),
    far = s.spawn_enemy_kind(18, 60, 0);
  assert.equal(s.launch(id, 40, 0), 1);
  assert.equal(s.launch(id, 40, 0), 0);
  tick(150);
  assert.equal(hp(enemy), 65);
  assert.equal(battle()[11], 0);
  tick(35);
  assert.equal(hp(enemy), 0);
  assert.equal(hp(far), 65);
  assert.equal(battle()[11], 1);
  assert.equal(s.demolish(id), 1);
  const next = s.add_starting_building(35, -70, 0, 0, 0);
  assert.equal(s.launch(next, 60, 0), 0);
  tick(30 * 295);
  assert.equal(s.launch(next, 60, 0), 1);
  tick(1);
  assert.equal(battle()[12], 2);
});
