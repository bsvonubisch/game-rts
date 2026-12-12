import { useTool } from "./support/toolbar.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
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
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off");
    await p.waitForFunction(() => window.__rts?.ready);
    await useTool(p, "#benchmark");
    await p.waitForFunction(() => window.__rts.units.length === 200);
    for (let age = 1; age <= 2; age++) {
      await p.locator("#dev-advance").click();
      await p.waitForFunction((age) => window.__rts.age === age, age);
    }
    await p.locator("#battlefield").focus();
    await p.keyboard.press("F2");
    const point = await p.evaluate(() => window.__rts.project(4, 22));
    await p.mouse.click(point.x, point.y, { button: "right" });
    await p.waitForTimeout(2000);
    const samples = [];
    for (let i = 0; i < 5; i++) {
      await p.waitForTimeout(350);
      samples.push(
        await p.evaluate(() => ({
          fps: window.__rts.fps,
          ...window.__rts.artStats,
        })),
      );
    }
    assert.deepEqual(errors, []);
    assert.ok(samples.every((s) => s.fps > 0 && s.drawCalls > 0));
    assert.match(await p.locator(".prototype").innerText(), /PROTOTYPE/);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      units: 200,
      age: "Iron",
      samples,
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("iron-performance-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
