import { GRID_SIZE, centerCell } from "./support/map.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { ageGuide, buildingProjects } from "../scripts/age-guide.mjs";
import { catalog } from "../scripts/support/roster.mjs";

const wasm = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
const {
  hasBuilding,
  recruits,
  retired,
  unitLocked,
  producerFor,
  projects,
  knows,
  completedProject,
  enemyHint,
  rivalUnit,
  metalYield,
  availableProjects,
  unitLabel,
  mineSummary,
  specialistInfo,
  queueTime,
  productionRate,
  recruitCost,
  portrait,
  BUILDINGS,
  STATUE_BRONZE,
  buildingAge,
  buildingLabel,
  buildIds,
  INDUSTRIAL_BUILDINGS,
} = catalog;
test("unlock words keep buildings 0, 31, 32 and 33 independent", () => {
  const bits = [0x80000000, 1];
  for (const k of [0, 1, 31, 32, 33, 64])
    assert.equal(hasBuilding(bits, k), k === 31 || k === 32);
});
test("Project completion stays distinct across both 32-bit words", () => {
  const all = availableProjects(6);
  assert.equal(completedProject(all, all), -1);
  assert.equal(metalYield(0), 5);
  assert.equal(metalYield(all), 6.5);
  for (const [id] of projects.entries()) {
    assert.equal(completedProject(0, 2 ** id), id);
    assert.equal(completedProject(all - 2 ** id, all), id);
  }
});
test("Rival research hints name the actual project instead of defaulting to Artillery", () => {
  for (const id of [3, 10, 23, 37]) {
    const hint = enemyHint(
      0,
      new Float32Array([15, 0, 0]),
      new Float32Array([1, 0, 0, 0, 0, 0, 0, 23, id, 0, 0.5, 6]),
    );
    assert.ok(hint.includes(projects[id][0] + " 50%"), hint);
  }
});
test("Rival roles use the same age upgrades with stable snapshot ids", () => {
  for (const [kind, models] of [
    [0, [0, 0, 0, 0, 4, 4, 4]],
    [2, [2, 2, 2, 2, 2, 17, 17]],
    [3, [3, 3, 3, 3, 3, 3, 3]],
    [5, [12, 12, 12, 12, 12, 12, 12]],
    [7, [7, 7, 7, 9, 11, 11, 16]],
    [9, [15, 15, 15, 15, 15, 15, 15]],
  ])
    assert.deepEqual(
      models.map((_, age) => rivalUnit(kind, age)),
      models,
    );
});
test("mounted and ranged roles follow the same historical progression through the seven ages", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((a) => unitLabel(2, a)),
    [
      "Horse rider",
      "Chariot",
      "Iron cavalry",
      "Light cavalry",
      "Dragoon",
      "Mounted scout",
      "Scout car",
    ],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((a) => unitLabel(3, a)),
    [
      "Archer",
      "Archer",
      "Archer",
      "Crossbow unit",
      "Musketeer",
      "Rifle infantry",
      "Machine gun infantry",
    ],
  );
  assert.equal(buildingLabel(6, 1), "Chariot workshop");
  assert.equal(buildingLabel(6, 2), "Cavalry stable");
  assert.equal(buildingLabel(6, 6), "Scout garage");
  assert.equal(unitLabel(17, 6), "Scout car");
  assert.equal(unitLabel(15, 6), "Armored carrier");
  assert.equal(unitLabel(16, 6), "Tank");
});
test("Mine and researcher guidance follows the current age", () => {
  for (let age = 1; age < 7; age++) {
    assert.ok(
      specialistInfo(12, 0, 0, -1, age).includes(buildingLabel(15, age)),
    );
    assert.ok(
      specialistInfo(12, 0, 0, 0, age).includes(buildingLabel(15, age)),
    );
    if (age >= 2) {
      assert.equal(mineSummary(age).includes("sulfur"), age >= 4);
      assert.equal(mineSummary(age).includes("coal"), age >= 5);
    }
  }
});
test("vehicle training times include progress, research and power without staff", () => {
  assert.deepEqual(queueTime([13], 0, 0), { next: 18, total: 18 });
  assert.deepEqual(queueTime([13], 0, 0, 1.5), { next: 12, total: 12 });
  assert.deepEqual(queueTime([13, 15], 3, 0), { next: 15, total: 41 });
  assert.equal(productionRate(14, 0), 1);
  assert.equal(productionRate(16, 2 ** 24), 1.3);
  assert.equal(productionRate(13, 2 ** 11 + 2 ** 24), 1.625);
});
const expected = [
  [0, 1, 3],
  [0, 1, 2, 3, 4, 5, 12],
  [0, 1, 2, 3, 4, 5, 6, 7, 12],
  [0, 1, 2, 3, 4, 5, 6, 8, 9, 12],
  [1, 2, 3, 4, 5, 6, 8, 10, 11, 12],
  [1, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17],
  [1, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22],
];
test("The player reference matches the current game catalog", async () => {
  assert.equal(
    (await readFile("docs/age-reference.md", "utf8")).replaceAll("\r\n", "\n"),
    ageGuide(),
    "Regenerate with node scripts/age-guide.mjs",
  );
});
function researchStates(age) {
  const all = availableProjects(age);
  return new Set([
    0,
    all,
    ...projects.flatMap((p, id) =>
      p[4] <= age ? [2 ** id, all - 2 ** id] : [],
    ),
  ]);
}
test("All building unlocks, layout ages and model names agree in every era", () => {
  for (let age = 0; age <= 6; age++) {
    for (const mask of researchStates(age)) {
      const s = new WebAssembly.Instance(wasm).exports;
      s.init();
      for (let i = 0; i < age; i++) s.dev_advance();
      assert.ok(s.restore_technologies(mask));
      s.add_starting_building(4, 0, 20, 0);
      for (const [k, id] of buildIds.entries()) {
        const available = buildingAge(k) <= age;
        const enabled = hasBuilding([s.unlocks(), s.unlock_word(1)], k);
        assert.equal(
          enabled,
          available &&
            (!buildingProjects.has(k) || knows(mask, buildingProjects.get(k))),
          id + " age " + age,
        );
        if (available) assert.ok(buildingLabel(k, age, mask)?.length, id);
        else assert.equal(s.restore_building(k, 0, 0, 0, 1, 1), -1, id);
      }
    }
  }
});
test("Every construction order spends exactly its menu price in each eligible age", () => {
  for (let age = 0; age <= 6; age++)
    for (const [k, item] of BUILDINGS.entries()) {
      if (buildingAge(k) > age) continue;
      const s = new WebAssembly.Instance(wasm).exports;
      s.init();
      for (let i = 0; i < age; i++) s.dev_advance();
      assert.ok(s.restore_technologies(availableProjects(age)));
      s.dev_grant_all();
      if (k === 7 && age === 0) s.add_starting_building(4, 16, 0, 0);
      if (k === 3)
        for (let z = 0; z < GRID_SIZE; z++)
          for (let x = centerCell - 2; x <= centerCell + 1; x++)
            s.set_blocked(x, z, 1);
      const worker = s.spawn_worker(-10, 0);
      const stock = () => Array.from({ length: 8 }, (_, i) => s.stock(i));
      const before = stock(),
        label = buildingLabel(k, age) + " in age " + (age + 1);
      const id = s.build_rotated(worker, k, 0, 0, 0);
      assert.ok(id >= 0, label + " returned " + id);
      const cost = [item.wood, item.stone, k === 20 ? STATUE_BRONZE : 0];
      assert.deepEqual(
        stock(),
        before.map((n, i) => n - (cost[i] ?? 0)),
        label,
      );
    }
});
const html = await readFile("public/index.html", "utf8");
test("Every building has a unique menu entry, description, name and unlock bit", () => {
  assert.equal(BUILDINGS.length, 38);
  assert.equal(INDUSTRIAL_BUILDINGS.length, 32);
  assert.equal(new Set(buildIds).size, BUILDINGS.length);
  for (const [k, id] of buildIds.entries()) {
    assert.ok(
      html.includes('id="build-' + id + '"') &&
        BUILDINGS[k].description &&
        buildingLabel(k, 6),
      id,
    );
  }
});
for (const [age, units] of expected.entries())
  test(
    "Age " +
      (age + 1) +
      " has one producer per current unit and matches charges and refunds with and without research",
    async () => {
      assert.deepEqual(
        recruits.flatMap((r, k) =>
          age >= r.age && !retired(k, age) ? [k] : [],
        ),
        units,
      );
      for (const k of units) await access("public/" + portrait(age, k));
      for (const mask of researchStates(age)) {
        const s = new WebAssembly.Instance(wasm).exports;
        s.init();
        for (let i = 0; i < age; i++) s.dev_advance();
        assert.ok(s.restore_technologies(mask));
        s.add_starting_building(0, 0, -15, 0);
        for (let i = 0; i < 8; i++) s.dev_grant(i, 2000);
        const stock = () => Array.from({ length: 8 }, (_, i) => s.stock(i));
        let x = -42;
        for (const site of new Set(recruits.map((r) => r.producer))) {
          if (!hasBuilding([s.unlocks(), s.unlock_word(1)], site)) continue;
          const b = s.add_starting_building(site, x, 0, 0);
          x += 10;
          assert.ok(b >= 0, site);
          for (const [k, r] of recruits.entries()) {
            const before = stock(),
              ok =
                producerFor(k, age) === site &&
                units.includes(k) &&
                !unitLocked(k, mask, age);
            const label = site + " / " + unitLabel(k, age, mask);
            assert.equal(s.train(b, k), ok ? 1 : -2, label);
            if (ok) {
              const prices = recruitCost(k, age, mask);
              assert.deepEqual(
                stock(),
                before.map((v, i) => v - (prices[i] ?? 0)),
                label,
              );
              assert.equal(s.cancel_training(b), 1);
            }
            assert.deepEqual(stock(), before, label);
          }
        }
        if (age === 5)
          for (const k of [20, 30, 31]) assert.ok(s.unlocks() & (1 << k));
      }
    },
  );
