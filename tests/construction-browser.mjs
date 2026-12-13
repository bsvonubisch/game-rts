import { useTool } from "./support/toolbar.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const state = () => page.evaluate(() => window.__rts);
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(() => window.__rts.units.length === 8);
  assert.equal(await page.locator(".construction-label").count(), 0);
  await useTool(page, "#dev-wood");
  await useTool(page, "#dev-stone");
  await page.keyboard.press("F1");
  await page.locator("#build-hut").click();
  const p = await page.evaluate(() => window.__rts.project(5, 27));
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(100);
  assert.ok((await state()).placement.valid);
  await page.mouse.click(p.x, p.y);
  const label = page.locator('.construction-label[data-building="2"]');
  await label.waitFor({ state: "visible" });
  await page.waitForFunction(() => window.__rts.buildings[3]?.progress > 0.1);
  await page.locator("#pause").click();
  await page.waitForTimeout(150);
  assert.match(await label.innerText(), /Construction paused/);
  const progress = await label
    .locator("[role=progressbar]")
    .getAttribute("aria-valuenow");
  assert.ok(Number(progress) > 0 && Number(progress) < 100);
  await page.waitForTimeout(250);
  assert.equal(
    await label.locator("[role=progressbar]").getAttribute("aria-valuenow"),
    progress,
  );
  const before = await label.boundingBox();
  await page.keyboard.down("e");
  await page.waitForTimeout(300);
  await page.keyboard.up("e");
  const after = await label.boundingBox();
  assert.ok(
    Math.hypot(before.x - after.x, before.y - after.y) > 5,
    "label follows the camera",
  );
  await page.screenshot({
    path: "test-results/screenshots/construction-progress.png",
  });
  await page.locator("#pause").click();
  await page.keyboard.press("F1");
  await page.locator("#worker-stop").click();
  await page.waitForFunction(
    () =>
      document.querySelector(".construction-label small")?.textContent ===
      "Needs builders",
  );
  await page.keyboard.press("Escape");
  assert.ok(
    await label.isVisible(),
    "unfinished buildings remain marked without selection",
  );
  await page.keyboard.press("F1");
  await page.locator("#task-build").click();
  await page.waitForFunction(
    () => window.__rts.buildings[3].progress === 1,
    null,
    { timeout: 30000 },
  );
  assert.equal(await page.locator(".construction-label").count(), 0);
  await page.locator("#reset").click();
  await page.click("#layout-accept");
  await page.waitForFunction(() => window.__rts.buildings.length === 3);
  await useTool(page, "#dev-wood");
  await useTool(page, "#dev-stone");
  await page.keyboard.press("F1");
  await page.locator("#build-hut").click();
  const q = await page.evaluate(() => window.__rts.project(5, 27));
  await page.mouse.move(q.x, q.y);
  await page.mouse.click(q.x, q.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 4);
  await page.locator("#worker-stop").click();
  await page.waitForTimeout(750);
  const b = (await state()).selectableBuildings.find(
    (b) => b.key === "built:3",
  );
  await page.mouse.click(b.screenX, b.screenY);
  if ((await state()).selectedBuilding !== "built:3") {
    const ground = await page.evaluate(() => window.__rts.project(5, 27));
    await page.mouse.click(ground.x, ground.y);
  }
  assert.equal((await state()).selectedBuilding, "built:3");
  await page.locator("#demolish-building").click();
  await page.waitForFunction(() => window.__rts.buildings.length === 3);
  assert.equal(await page.locator(".construction-label").count(), 0);
  assert.deepEqual(errors, []);
  await fs.writeFile(
    reportPath("construction-validation.json"),
    JSON.stringify(
      {
        passed: true,
        checks: [
          "only unfinished buildings marked",
          "live percentage and bar",
          "pause state",
          "camera tracking",
          "needs builders",
          "visible without selection",
          "completion removes label",
          "demolition removes label",
        ],
      },
      null,
      2,
    ) + "\n",
  );
  console.log("Construction indicator checks passed");
} catch (error) {
  await page.screenshot({
    path: "test-results/screenshots/construction-failure.png",
  });
  console.log({
    errors,
    selected: (await state()).selectedBuilding,
    buildings: (await state()).buildings,
  });
  throw error;
} finally {
  await browser.close();
}
