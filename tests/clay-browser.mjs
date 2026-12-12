import { useTool } from "./support/toolbar.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { testHouse } from "./browser-helpers.mjs";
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
    await page.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off",
      {
        waitUntil: "networkidle",
      },
    );
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    await page.waitForTimeout(700);
    assert.equal(
      await page.evaluate(() => window.__rts.artStyle),
      "clay-diorama",
    );
    const initial = await page.evaluate(() => window.__rts.inspectArt());
    assert.ok(
      initial.buildings
        .filter((b) => b.enabled)
        .every((b) => b.vertices > 1000),
    );
    assert.ok(
      initial.pick.every((p) => p.hit),
      "merged buildings retain accurate picking",
    );
    if (fallback)
      assert.equal(await page.evaluate(() => window.__rts.renderer), "WebGL2");
    const b = await page.evaluate(() => window.__rts.selectableBuildings[0]);
    await page.mouse.click(b.screenX, b.screenY);
    assert.equal(
      await page.evaluate(() => window.__rts.selectedBuilding),
      "built:0",
    );
    await page.keyboard.press("Escape");
    await testHouse(page);
    // The opening rider is the only one available before Bronze.
    assert.equal(
      await page.evaluate(
        () => window.__rts.units.filter((u) => u.kind === 2).length,
      ),
      1,
    );
    await page.locator("#battlefield").focus();
    await page.keyboard.press("F2");
    const target = await page.evaluate(() => window.__rts.project(5, 20));
    await page.mouse.click(target.x, target.y, { button: "right" });
    await page.waitForFunction(() =>
      window.__rts.units.some((u) => u.kind === 2 && u.moving),
    );
    const rider = await page.evaluate(() =>
      window.__rts.units.findIndex((u) => u.kind === 2),
    );
    const joints = await page.evaluate(
      (id) => window.__rts.inspectArt(id).joints,
      rider,
    );
    await page.waitForTimeout(180);
    assert.notDeepEqual(
      await page.evaluate((id) => window.__rts.inspectArt(id).joints, rider),
      joints,
      "horse legs animate while moving",
    );
    await page.keyboard.press("p");
    await page.waitForTimeout(80);
    const paused = await page.evaluate(
      (id) => window.__rts.inspectArt(id).joints,
      rider,
    );
    await page.waitForTimeout(180);
    assert.deepEqual(
      await page.evaluate((id) => window.__rts.inspectArt(id).joints, rider),
      paused,
      "pause freezes animation",
    );
    await page.keyboard.press("p");
    await page.keyboard.press("x");
    await page.keyboard.press("Escape");
    // Close-up from the building entrances, using the same camera controls as the player.
    const house = await page.evaluate(
      () => window.__rts.selectableBuildings[1],
    );
    await page.mouse.click(house.screenX, house.screenY);
    await page.keyboard.press("Space");
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 650); // framing before orbit
    await page.keyboard.down("e");
    await page.waitForTimeout(3350);
    await page.keyboard.up("e");
    await page.mouse.wheel(0, -1050);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    await page.screenshot({
      path:
        "test-results/screenshots/clay-close-" +
        (fallback ? "webgl" : "webgpu") +
        ".png",
    });
    await useTool(page, "#benchmark");
    await page.waitForFunction(() => window.__rts.units.length === 200);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 850);
    await page.keyboard.press("F2");
    const t = await page.evaluate(() => window.__rts.project(4, 22));
    await page.mouse.click(t.x, t.y, { button: "right" });
    await page.waitForTimeout(1800);
    const samples = [];
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(350);
      samples.push(
        await page.evaluate(() => ({
          fps: window.__rts.fps,
          ...window.__rts.artStats,
        })),
      );
    }
    assert.ok(samples.every((s) => s.fps > 0 && s.drawCalls > 0));
    assert.equal(errors.length, 0);
    assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
    results.push({
      renderer: await page.evaluate(() => window.__rts.renderer),
      checks: [
        "clay assets loaded",
        "merged building picking",
        "rider gait",
        "pause freezes joints",
        "200 unit moving army",
      ],
      samples,
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("clay-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
