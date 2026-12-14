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
