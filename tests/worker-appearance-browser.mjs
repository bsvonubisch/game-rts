import { useTool } from "./support/toolbar.mjs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { testHouse } from "./browser-helpers.mjs";

// Test-only fixture: the existing 200-unit scenario contains workers instead of warriors.
// Keep its housing, navigation, world and simulation clock unchanged.
const source = await readFile("src/sim.worker.ts", "utf8");
const spawn = "count === STARTING_WARRIORS ? [0, 0, 3, 3, 2][i] : 0";
assert.ok(source.includes(spawn));
const bundle = await build({
  stdin: {
    contents: source.replace(spawn, spawn.slice(0, -1) + "1"),
    resolveDir: process.cwd() + "/src",
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  write: false,
});
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 960 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await page.route("**/sim.worker.js*", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: bundle.outputFiles[0].text,
      }),
    );
    await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off");
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    const identities = () =>
      page.evaluate(() =>
        window.__rts.units.flatMap((u, id) =>
          u.kind === 1
            ? [
                {
                  id,
                  appearance: window.__rts.inspectArt(id).appearance,
                  body: window.__rts
                    .inspectArt(id)
                    .models.find((n) => n.includes("worker body")),
                },
              ]
            : [],
        ),
      );
    const initial = await identities();
    assert.equal(
      new Set(initial.map((p) => p.appearance)).size,
      3,
      "starting workers differ",
    );
    await testHouse(page);
    await page.locator("#dev-unit").selectOption("1");
    for (let i = 0; i < 3; i++) await page.locator("#dev-spawn").click();
    await page.waitForFunction(() => window.__rts.units.length === 11);
    const original = (await identities()).map(({ id, appearance }) => ({
      id,
      appearance,
    }));
    assert.equal(
      new Set(original.map((p) => p.appearance)).size,
      6,
      "six available appearances",
    );
    await page.locator("#battlefield").focus();
    await page.keyboard.press("F1");
    await page.locator("#task-wood").click();
    await page.waitForFunction(() => window.__rts.workerCounts.wood === 6);
    const woodBefore = await page.evaluate(() => window.__rts.stock[0]);
    for (let age = 1; age <= 2; age++) {
      await page.locator("#dev-advance").click();
      await page.waitForFunction((a) => window.__rts.age === a, age);
      await page.waitForTimeout(600);
      const current = await identities();
      assert.deepEqual(
        current.map(({ id, appearance }) => ({ id, appearance })),
        original,
        "age change keeps every person's identity",
      );
      assert.ok(
        current.every((p) => p.body.startsWith(age === 1 ? "Bronze" : "Iron")),
      );
      assert.equal(
        await page.evaluate(() => window.__rts.workerCounts.wood),
        6,
        "workers keep gathering through upgrades",
      );
    }
    await page.waitForFunction(
      (before) => window.__rts.stock[0] > before,
      woodBefore,
      { timeout: 30000 },
    );
    await useTool(page, "#benchmark");
    await page.waitForFunction(
      () => window.__rts.units.length === 200 && window.__rts.age === 0,
    );
    assert.ok(
      await page.evaluate(() => window.__rts.units.every((u) => u.kind === 1)),
    );
    const samples = [];
    for (let age = 0; age < 3; age++) {
      if (age) {
        await page.locator("#dev-advance").click();
        await page.waitForFunction((a) => window.__rts.age === a, age);
      }
      const people = await identities();
      assert.equal(new Set(people.map((p) => p.appearance)).size, 6);
      assert.ok(people.every((p) => p.appearance >= 0 && p.appearance < 6));
      await page.locator("#battlefield").focus();
      await page.keyboard.press("F1");
      const point = await page.evaluate(
        (a) => window.__rts.project(a % 2 ? -25 : 4, 22),
        age,
      );
      await page.mouse.click(point.x, point.y, { button: "right" });
      await page.waitForTimeout(2000);
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(350);
        samples.push(
          await page.evaluate(() => ({
            age: window.__rts.age,
            fps: window.__rts.fps,
            ...window.__rts.artStats,
          })),
        );
      }
      await page.screenshot({
        path: `test-results/screenshots/worker-crowd-${age}-${fallback ? "webgl" : "webgpu"}.png`,
      });
    }
    assert.ok(
      samples.every((s) => s.fps > 0 && s.drawCalls < 180),
      "bounded crowd render cost",
    );
    await page.locator("#reset").click();
    await page.waitForFunction(() => window.__rts.units.length === 8);
    assert.deepEqual(
      await identities(),
      initial,
      "reset reuses the same appearance templates",
    );
    assert.deepEqual(errors, []);
    results.push({
      renderer: await page.evaluate(() => window.__rts.renderer),
      passed: true,
      samples,
    });
    await page.close();
  }
  await writeFile(
    reportPath("worker-appearance-validation.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
