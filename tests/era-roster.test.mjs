import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { build } from "esbuild";

const wasm = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
const { outputFiles } = await build({
  stdin: {
    contents: `
 export * from "./src/game/roster";
 export * from "./src/game/technologies";
 export * from "./src/ui/recruitment";
 export * from "./src/game/buildings";
 export * from "./src/game/ages";
 `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const {
  recruits,
  retired,
  unitLocked,
  availableProjects,
  unitLabel,
  recruitCost,
  portrait,
  BUILDINGS,
  buildingAge,
  buildingLabel,
  buildIds,
  INDUSTRIAL_BUILDINGS,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
test("mounted and ranged roles follow the same historical progression through the first six ages", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((a) => unitLabel(2, a)),
    [
      "Horse rider",
      "Chariot",
      "Iron cavalry",
      "Light cavalry",
      "Dragoon",
      "Mounted scout",
    ],
  );
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((a) => unitLabel(3, a)),
    [
      "Archer",
      "Archer",
      "Archer",
      "Crossbow unit",
      "Musketeer",
      "Rifle infantry",
    ],
  );
  assert.equal(buildingLabel(6, 1), "Chariot workshop");
  assert.equal(buildingLabel(6, 2), "Cavalry stable");
});
const expected = [
  [0, 1, 3],
  [0, 1, 2, 3, 4, 5, 12],
  [0, 1, 2, 3, 4, 5, 6, 7, 12],
  [0, 1, 2, 3, 4, 5, 6, 8, 9, 12],
  [1, 2, 3, 4, 5, 6, 8, 10, 11, 12],
  [1, 3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17],
];
test("All building unlocks, layout ages and model names agree in every era", () => {
  const gated = [16, 22, 24, 25, 26, 28, 29];
  for (let age = 0; age <= 5; age++) {
    for (const mask of [0, availableProjects(age)]) {
      const s = new WebAssembly.Instance(wasm).exports;
      s.init();
      for (let i = 0; i < age; i++) s.dev_advance();
      assert.ok(s.restore_technologies(mask));
      s.add_starting_building(4, 0, 20, 0);
      for (const [k, id] of buildIds.entries()) {
        const available = buildingAge(k) <= age;
        const enabled = !!(s.unlocks() & (1 << k));
        assert.equal(
          enabled,
          available && (!gated.includes(k) || mask !== 0),
          id + " age " + age,
        );
        if (available) assert.ok(buildingLabel(k, age, mask)?.length, id);
        else assert.equal(s.restore_building(k, 0, 0, 0, 1, 1), -1, id);
      }
    }
  }
});
const html = await readFile("public/index.html", "utf8");
test("Every Industrial building has a unique menu entry, description, name and unlock bit", () => {
  assert.equal(BUILDINGS.length, 32);
  assert.equal(INDUSTRIAL_BUILDINGS.length, BUILDINGS.length);
  assert.equal(new Set(buildIds).size, BUILDINGS.length);
  for (const [k, id] of buildIds.entries()) {
    assert.ok(
      html.includes('id="build-' + id + '"') &&
        BUILDINGS[k].description &&
        INDUSTRIAL_BUILDINGS[k],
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
      for (const mask of new Set([0, availableProjects(age)])) {
        const s = new WebAssembly.Instance(wasm).exports;
        s.init();
        for (let i = 0; i < age; i++) s.dev_advance();
        assert.ok(s.restore_technologies(mask));
        s.add_starting_building(0, 0, -15, 0);
        for (let i = 0; i < 8; i++) s.dev_grant(i, 2000);
        const stock = () => Array.from({ length: 8 }, (_, i) => s.stock(i));
        let x = -42;
        for (const site of new Set(recruits.map((r) => r.producer))) {
          if (!(s.unlocks() & (1 << site))) continue;
          const b = s.add_starting_building(site, x, 0, 0);
          x += 10;
          assert.ok(b >= 0, site);
          for (const [k, r] of recruits.entries()) {
            const before = stock(),
              ok =
                r.producer === site &&
                units.includes(k) &&
                !unitLocked(k, mask);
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
