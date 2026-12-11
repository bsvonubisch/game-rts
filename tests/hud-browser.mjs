import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const viewport of [
    { width: 1440, height: 960 },
    { width: 1280, height: 720 },
  ]) {
    const page = await browser.newPage({ viewport }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (viewport.width === 1280)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await page.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off",
      {
        waitUntil: "networkidle",
      },
    );
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    await page.waitForTimeout(600);
    assert.equal(await page.locator("#selection-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    assert.equal(await page.locator("#worker-panel").isVisible(), false);
    assert.equal(await page.locator("#training-panel").isVisible(), false);
    assert.equal(await page.locator(".scenario").count(), 0);
    const map = await page.locator(".minimap-panel").boundingBox(),
      bar = await page.locator(".topbar").boundingBox(),
      counts = await page.locator("#worker-summary").boundingBox();
    assert.ok(map.x < 30 && map.y >= bar.height && map.y < 120);
    assert.ok(counts.y >= bar.y && counts.y + counts.height <= bar.height);
    await page.screenshot({
      path: `test-results/screenshots/hud-empty-${viewport.width}.png`,
    });
    await page.locator("#cycle-idle").click();
    assert.equal(await page.locator("#selection-panel").isVisible(), true);
    assert.equal(await page.locator("#worker-panel").isVisible(), true);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    const panel = await page.locator("#selection-panel").boundingBox(),
      worker = await page.locator("#worker-panel").boundingBox();
    assert.ok(panel.x > viewport.width - 370);
    assert.ok(worker.x > viewport.width - 370);
    assert.equal(
      await page
        .locator("#worker-panel")
        .evaluate((e) => e.closest(".hud") !== null),
      true,
    );
    await page.screenshot({
      path: `test-results/screenshots/hud-workers-${viewport.width}.png`,
    });
    await page.keyboard.press("F2");
    assert.equal(await page.locator("#worker-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), true);
    const orders = await page.locator("#orders-panel").boundingBox();
    assert.ok(orders.x > viewport.width - 370);
    await page.screenshot({
      path: `test-results/screenshots/hud-army-${viewport.width}.png`,
    });
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#selection-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    await page.locator("#help-toggle").click();
    assert.equal(await page.locator("#guide").isVisible(), true);
    await page.locator("#close-guide").click();
    assert.deepEqual(errors, []);
    results.push({
      viewport,
      passed: true,
      checks: [
        "no empty selection panel",
        "minimap top left",
        "worker counts in top bar and tools on right",
        "selection and orders on right",
        "deselect hides controls",
        "optional help",
      ],
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("hud-validation.json"),
    JSON.stringify({ passed: true, results }, null, 2),
  );
  console.log(JSON.stringify({ passed: true, results }, null, 2));
} catch (error) {
  console.error(error);
  for (const context of browser.contexts())
    for (const page of context.pages())
      await page.screenshot({
        path: "test-results/screenshots/hud-failure.png",
      });
  process.exitCode = 1;
} finally {
  await browser.close();
}
