import test from "node:test";
import assert from "node:assert/strict";
import { world as w, valley, read, generate } from "./support/battlefield.mjs";
import { catalog as c, activeUnit } from "../scripts/support/roster.mjs";

const edge = (k) => (k === 5 ? 2 : c.BUILDINGS[k].half);
const width = (k) => (k === 5 ? 2 : c.halfWidth(k));

for (const [age, town] of c.towns.entries()) {
  test(
    town.name + " fits, fills all posts and produces every current resource",
    () => {
      const city = c.townLayout(age),
        sites = city.buildings;
      const s = valley(age);
      s.restore_technologies(city.technologies);
      for (const [id, b] of sites.entries()) {
        const i = s.restore_building(
          b.kind,
          b.x,
          b.z,
          b.rotation,
          1,
          1,
          b.span ?? 0,
        );
        assert.equal(i, id);
        if (b.mineLevel) s.restore_mine_level(i, b.mineLevel);
        b.routes?.forEach((r, j) => r && s.set_trade_route(i, j, ...r));
      }
      c.deployTown(s, city, true);
      s.enable_raids(0);
      const vacant = s.dev_staff_layout(1);
      s.step(0);
      assert.ok(w.validLayout(city));
      assert.equal(city.age, age);
      assert.equal(city.preset, town.id);
      assert.equal(city.technologies, c.availableProjects(age));
      assert.equal(vacant, 0);
      const kinds = sites.map((b) => b.kind);
      for (const k of c.BUILDINGS.keys())
        assert.equal(kinds.includes(k), c.buildingAge(k) <= age, "kind " + k);
      assert.equal(kinds.filter((k) => k === 11).length, age >= 2 ? 4 : 0);
      for (const [id, b] of sites.entries())
        for (const other of sites.slice(0, id)) {
          if ([b.kind, other.kind].includes(3)) continue;
          assert.ok(
            Math.abs(b.x - other.x) >= width(b.kind) + width(other.kind) ||
              Math.abs(b.z - other.z) >= edge(b.kind) + edge(other.kind),
            "overlap at site " + id,
          );
        }
      const pop = s.unit_count(),
        cap =
          kinds.filter((k) => k === 0).length *
            c.homeCapacity(city.technologies) +
          24 * kinds.filter((k) => k === 25).length;
      assert.ok(pop < cap);
      const roles = read(s, "details_ptr", 5 * pop).filter(
        (_, i) => i % 5 === 0,
      );
      assert.equal(
        roles.some((k) => k === 6 || k === 13),
        age >= 2,
      );
      for (const k of new Set(roles))
        assert.ok(activeUnit(k, age), "unexpected role " + k);
      const before = Array.from({ length: 8 }, (_, k) => s.stock(k));
      for (let i = 0; i < 1800; i++) s.step(0.1);
      const available = [2, 3, 4, 4, 7, 8, 8][age];
      for (const [k, v] of before.entries()) {
        if (k < available)
          assert.ok(s.stock(k) > v, "no net production of good " + k);
        else assert.equal(s.stock(k), 0);
      }
    },
  );
}
test("A tree at a shifted mine entrance cannot block staffing on a shuffled map", async () => {
  const alt = await generate(1192, "plains");
  const town = w.layoutOnMap(c.townLayout(5), alt.field);
  const s = valley(5, alt);
  s.restore_technologies(town.technologies);
  for (const [id, b] of town.buildings.entries()) {
    assert.equal(
      s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, b.span ?? 0),
      id,
    );
    if (b.mineLevel) s.restore_mine_level(id, b.mineLevel);
  }
  c.deployTown(s, town, true);
  assert.equal(s.dev_staff_layout(1), 0);
});

test("Every island accommodates the full town at every age, including on shuffled terrain", async () => {
  for (const kind of ["plains", "coast", "river"])
    for (const seed of [0, 17, 1192, 2273000652]) {
      const alt = await generate(seed, kind);
      for (let age = 0; age < c.towns.length; age++) {
        const home = c.townLayout(age),
          copy = w.layoutOnMap(home, alt.field);
        assert.ok(copy, kind + " missing age " + age + " on seed " + seed);
        assert.equal(copy.preset, home.preset);
        const land = (plan) => plan.buildings.filter((b) => b.kind !== 3);
        assert.deepEqual(
          land(copy).map((b) => b.kind),
          land(home).map((b) => b.kind),
        );
        assert.equal(
          copy.buildings.length - land(copy).length,
          Number(kind === "river"),
        );
        assert.ok(w.validLayout(copy));
        const s = valley(age, alt);
        s.restore_technologies(copy.technologies);
        for (const [id, b] of copy.buildings.entries()) {
          if (b.kind !== 3) assert.ok(alt.field.clearance(b.x, b.z) > 0);
          assert.equal(
            s.restore_building(b.kind, b.x, b.z, b.rotation, 1, 1, b.span ?? 0),
            id,
          );
          if (b.mineLevel) s.restore_mine_level(id, b.mineLevel);
          b.routes?.forEach((r, j) => r && s.set_trade_route(id, j, ...r));
        }
        c.deployTown(s, copy, true);
        assert.equal(
          s.dev_staff_layout(1),
          0,
          kind + " missing staff in age " + age + " seed " + seed,
        );
        assert.equal(home.map, "river");
      }
    }
});
test("Modern preset preserves the original Rail City and cannot load at an earlier age", () => {
  const plan = c.townLayout(6);
  assert.deepEqual(
    plan,
    c.railCity({
      ...w.startingBuildings.find((b) => b.kind === 3),
      progress: 1,
      health: 1,
    }),
  );
  assert.equal(w.validLayout({ ...c.townLayout(0), preset: "rail" }), false);
});
