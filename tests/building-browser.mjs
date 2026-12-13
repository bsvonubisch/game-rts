import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
await fs.mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const scenario of [
    { width: 1440, height: 960, dpr: 1, fallback: false },
    { width: 1280, height: 720, dpr: 2, fallback: true },
  ]) {
    const page = await browser.newPage({
      viewport: { width: scenario.width, height: scenario.height },
      deviceScaleFactor: scenario.dpr,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (scenario.fallback)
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
      () =>
        window.__rts?.ready && window.__rts.selectableBuildings.length === 3,
    );
    if (await page.locator("#begin").isVisible())
      await page.locator("#begin").click();
    const hut = await page.evaluate(() =>
      window.__rts.selectableBuildings.find((b) => b.key === "built:0"),
    );
    await page.mouse.click(hut.screenX, hut.screenY);
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      hut.key,
    );
    assert.equal(await page.locator("#building-name").innerText(), "Hut");
    assert.equal(
      await page.locator("#building-status").innerText(),
      "Complete",
    );
    assert.equal(
      await page.locator("#building-cost").innerText(),
      "Included at start",
    );
    assert.equal(
      await page.locator("#building-progress").getAttribute("aria-valuenow"),
      "100",
    );
    assert.ok(await page.locator("#move-mode").isDisabled());
    assert.ok(await page.locator("#stop").isDisabled());
    assert.equal(await page.locator("#focus").isDisabled(), false);
    await page.keyboard.press("Space");
    await page.waitForTimeout(700);
    const camera = await page.evaluate(() => window.__rts.camera);
    assert.ok(Math.hypot(camera.x - hut.x, camera.z - hut.z) < 0.1);
    await page.keyboard.press("Escape");
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      null,
    );
    assert.equal(await page.locator("#building-details").isVisible(), false);
    const camp = await page.evaluate(() =>
      window.__rts.selectableBuildings.find((b) => b.key === "built:1"),
    );
    await page.mouse.click(camp.screenX, camp.screenY);
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      "built:1",
    );
    assert.equal(
      await page.locator("#building-name").innerText(),
      "Storehouse",
    );
    assert.equal(await page.locator("#building-stored-wood").innerText(), "0");
    assert.equal(await page.locator("#building-stored-stone").innerText(), "0");
    await page.keyboard.press("Space");
    await page.waitForTimeout(700);
    await page.screenshot({
      path: `test-results/screenshots/building-stats-${scenario.width}.png`,
    });
    await page.keyboard.press("F1");
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      null,
    );
    assert.equal(await page.evaluate(() => window.__rts.selected.length), 3);
    assert.equal(await page.locator("#building-details").isVisible(), false);
    assert.equal(await page.locator("#unit-summary").isVisible(), true);
    const campAgain = await page.evaluate(() =>
      window.__rts.selectableBuildings.find((b) => b.key === "built:1"),
    );
    await page.mouse.click(campAgain.screenX, campAgain.screenY);
    assert.equal(await page.evaluate(() => window.__rts.selected.length), 0);
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      "built:1",
    );
    const ground = await page.evaluate(() => window.__rts.project(5, 16));
    await page.mouse.click(ground.x, ground.y);
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      null,
    );
    await page.mouse.click(campAgain.screenX, campAgain.screenY);
    await page.locator("#reset").click();
    await page.click("#layout-accept");
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      null,
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
    results.push({
      viewport: `${scenario.width}x${scenario.height}`,
      dpr: scenario.dpr,
      renderer: await page.evaluate(() => window.__rts.renderer),
      checks: [
        "starting huts",
        "starting storehouse",
        "stats and progress",
        "focus",
        "unit switching",
        "empty ground deselect",
        "escape and reset",
      ],
      passed: true,
    });
    await page.close();
  }
  console.log(JSON.stringify({ passed: true, results }, null, 2));
  await fs.writeFile(
    reportPath("building-validation.json"),
    JSON.stringify({ passed: true, results }, null, 2),
  );
} catch (error) {
  console.error(error);
  for (const context of browser.contexts())
    for (const page of context.pages()) {
      console.log(
        await page.evaluate(() => ({
          selected: window.__rts.selected,
          building: window.__rts.selectedBuilding,
          selectable: window.__rts.selectableBuildings,
        })),
      );
      await page.screenshot({
        path: "test-results/screenshots/building-stats-failure.png",
      });
    }
  process.exitCode = 1;
} finally {
  await browser.close();
}
