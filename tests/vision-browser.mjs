import "./support/output.mjs";
import { useTool } from "./support/toolbar.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { minimapPoint } from "./support/map.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } }),
      errors = [];
    p.on("pageerror", (e) => {
      errors.push(String(e));
      console.log(String(e));
    });
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = async (label) => {
      await p.waitForTimeout(740);
      await p.screenshot({
        path:
          "test-results/screenshots/vision-" +
          label +
          "-" +
          (fallback ? "gl" : "gpu") +
          ".png",
      });
    };
    const seen = () =>
      p.evaluate(() => [
        window.__rts.inspectSight(-10, -2),
        window.__rts.inspectSight(116, 12),
        window.__rts.inspectCombat().visuals.alive,
      ]);
    await p.goto("http://127.0.0.1:4173/?seed=17&raids=off");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    await shot("home");
    assert.deepEqual(await seen(), [2, 0, 0]);
    const mini = await p.locator("#minimap").boundingBox();
    await p.mouse.click(...minimapPoint(mini, 116, 12));
    await shot("hidden");
    assert.deepEqual(await seen(), [2, 0, 0]);
    await useTool(p, "#dev-fog");
    await p.waitForFunction(
      () => window.__rts.inspectCombat().visuals.alive > 0,
    );
    await shot("revealed");
    assert.ok((await seen())[2] > 0);
    await useTool(p, "#dev-fog");
    await p.waitForFunction(
      () => window.__rts.inspectCombat().visuals.alive === 0,
    );
    assert.deepEqual(await seen(), [2, 0, 0]);
    await useTool(p, "#dev-valley");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.mapSeed !== 17,
    );
    assert.deepEqual(await seen(), [2, 0, 0]);
    assert.deepEqual(errors, []);
    console.log(
      "Visibility, panning, fog toggle and new valley passed",
      await p.evaluate(() => window.__rts.renderer),
    );
    await p.close();
  }
} finally {
  await browser.close();
}
