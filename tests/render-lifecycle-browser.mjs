import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    // Simulate one controlled casualty and replacement in the copied render
    // snapshot. Real death and recruitment are covered by simulation tests.
    await page.addInitScript((fallback) => {
      if (fallback)
        Object.defineProperty(navigator, "gpu", { value: undefined });
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener("message", ({ data }) => {
            if (data.type !== "state" || data.details.length !== 1000) return;
            if (window.casualty === "lost") data.combat[0] = 0;
            if (window.casualty === "replaced") data.details[0] = 3;
          });
        }
      };
    }, fallback);
    await page.goto("http://127.0.0.1:4173/?seed=0&raids=off");
    await page.waitForFunction(() => window.__rts?.ready);
    const markerCount = async (count) => {
      await page.waitForFunction(
        (n) => window.__rts.artStats.selectionRings === n,
        count,
        { timeout: 5000 },
      );
      assert.equal(
        await page.evaluate(() => window.__rts.selected.length),
        count,
      );
    };
    await page.keyboard.press("F2");
    await markerCount(5);
    await page.keyboard.press("Escape");
    await markerCount(0);
    const ids = () =>
      page.evaluate(() =>
        window.__rts.units.map((_, i) => window.__rts.inspectArt(i).rigId),
      );
    const sizes = [];
    for (let cycle = 0; cycle < 4; cycle++) {
      await useTool(page, "#benchmark");
      await page.waitForFunction(() => window.__rts.units.length === 200);
      await page.keyboard.press("F2");
      await markerCount(200);
      const before = await ids();
      assert.equal(new Set(before).size, 200);
      assert.notEqual(await page.evaluate(() => window.__rts.units[0].kind), 3);
      await page.evaluate(() => (window.casualty = "lost"));
      await page.waitForFunction(() => !window.__rts.units[0].alive);
      await page.evaluate(() => (window.casualty = "replaced"));
      await page.waitForFunction(
        () => window.__rts.units[0].kind === 3 && window.__rts.units[0].alive,
      );
      const after = await ids();
      assert.notEqual(before[0], after[0]);
      assert.deepEqual(before.slice(1), after.slice(1));
      await page.evaluate(() => (window.casualty = null));
      await useTool(page, "#benchmark");
      await page.waitForFunction(() => window.__rts.units.length === 8);
      await page.keyboard.press("Escape");
      await markerCount(0);
      sizes.push(await page.evaluate(() => window.__rts.artStats.meshes));
    }
    assert.ok(
      Math.max(...sizes) - Math.min(...sizes) < 10,
      "scene meshes after repeated resets " + sizes,
    );
    assert.deepEqual(errors, []);
    console.log(
      await page.evaluate(() => window.__rts.renderer),
      "199 unaffected rigs retained on every replacement, scene meshes after resets",
      sizes,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
