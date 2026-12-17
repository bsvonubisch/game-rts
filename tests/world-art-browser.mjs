import { minimapPoint } from "./support/map.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
  }),
  results = [];
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.goto("http://127.0.0.1:4173/?raids=off");
    await p.waitForFunction(() => window.__rts?.ready);
    await p.waitForTimeout(1000);
    const stats = await p.evaluate(() => window.__rts.inspectRoads());
    assert.deepEqual(stats.treeSpecies, ["oak", "alder", "pine"]);
    assert.ok(stats.treeCounts.every((n) => n > 10));
    assert.equal(stats.depositVariants, 15);
    assert.equal(stats.depositBatches, 5);
    assert.equal(stats.waterLayers, 2);
    assert.ok(stats.bankDetails > 150);
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(800);
    };
    await p.mouse.move(700, 500);
    await p.mouse.wheel(0, -500);
    await p.waitForTimeout(700);
    for (const [name, x, z] of [
      ["river", 30, 13],
      ["grove", -30, -20],
      ["minerals", 8, -14],
      ["shore-deposits", 20, -28],
      ["settlement", -14, -1],
    ]) {
      await pan(x, z);
      await p.mouse.move(20, 500);
      await p.screenshot({
        path:
          "test-results/screenshots/art-" +
          name +
          "-" +
          (fallback ? "webgl" : "webgpu") +
          ".png",
      });
    }
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      stats,
      errors,
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("world-art-validation.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(results);
} finally {
  await browser.close();
}
