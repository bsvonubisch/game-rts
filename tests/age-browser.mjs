import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
        viewport: fallback
          ? { width: 1280, height: 720 }
          : { width: 1440, height: 960 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await page.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<6;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    const state = () => page.evaluate(() => window.__rts);
    const pan = async (x, z) => {
      await clickMinimap(page, x, z);
      await page.waitForTimeout(750);
    };
    await page.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?seed=0&raids=off",
      { waitUntil: "networkidle" },
    );
    await page.waitForFunction(
      () => window.__rts.ready && window.__rts.resources.length > 0,
    );
    assert.equal((await state()).age, 0);
    assert.equal(
      (await state()).resources.filter((r) => r.kind === "bronze").length,
      13,
    );
    await pan(6, -18);
    await page.keyboard.press("F1");
    const ore = (await state()).resources.find(
      (r) => r.kind === "bronze" && r.x === 6,
    );
    await page.mouse.click(ore.screenX, ore.screenY, { button: "right" });
    assert.match(
      await page.locator("#toast").innerText(),
      /Requires the Bronze Age/,
    );
    assert.equal((await state()).stock[2], 0);
    await pan(-2, 4);
    await useTool(page, "#dev-wood");
    await useTool(page, "#dev-stone");
    await page.locator("#battlefield").focus();
    await page.keyboard.press("F1");
    await page.locator("#build-government").click();
    const p = await page.evaluate(() => window.__rts.project(-4, 26));
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(80);
    assert.equal((await state()).placement.valid, true);
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction(
      () =>
        window.__rts.buildings.some((b) => b.kind === 4 && b.progress === 1),
      null,
      { timeout: 15000 },
    );
    const id = (await state()).buildings.find((b) => b.kind === 4).id,
      b = (await state()).selectableBuildings.find(
        (b) => b.key === "built:" + id,
      );
    await page.mouse.click(b.screenX, b.screenY);
    assert.equal((await state()).selectedBuilding, "built:" + id);
    assert.ok(await page.locator("#government-controls").isVisible());
    assert.ok(await page.locator("#training-panel").isHidden());
    assert.ok(await page.locator("#advance-age").isEnabled());
    assert.equal(await page.locator("#age-requirements td.ready").count(), 2);
    const before = (await state()).stock;
    await page.locator("#advance-age").click();
    await page.waitForFunction(() => window.__rts.ageProgress > 0.05);
    assert.deepEqual((await state()).stock, [
      before[0] - 300,
      before[1] - 200,
      0,
      0,
    ]);
    assert.ok(await page.locator("#advance-age").isDisabled());
    assert.ok(await page.locator("#age-requirements").isHidden());
    await page.locator("#pause").click();
    await page.waitForTimeout(100);
    const progress = (await state()).ageProgress;
    await page.waitForTimeout(250);
    assert.equal((await state()).ageProgress, progress);
    assert.equal((await state()).age, 0);
    await page.locator("#pause").click();
    await page.waitForFunction(() => window.__rts.age === 1, null, {
      timeout: 10000,
    });
    assert.equal((await state()).units.length, 8);
    assert.equal((await state()).selectedBuilding, "built:" + id);
    assert.equal((await state()).buildings.length, 4);
    assert.equal(await page.locator("#age-name").innerText(), "Bronze Age");
    const models = await page.evaluate(() =>
      window.__rts
        .inspectArt()
        .buildings.filter((m) => m.enabled)
        .map((m) => m.name),
    );
    assert.ok(models.some((n) => n === "Bronze adobe house"));
    assert.ok(models.some((n) => n === "Bronze warehouse"));
    assert.ok(models.some((n) => n === "Bronze government hall"));
    await page.locator("#battlefield").focus();
    await page.keyboard.press("Space");
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, -350);
    await page.keyboard.down("e");
    await page.waitForTimeout(3100);
    await page.keyboard.up("e");
    await page.keyboard.press("Escape");
    await page.mouse.move(250, 650);
    await page.screenshot({
      path:
        "test-results/screenshots/bronze-age-" +
        (fallback ? "webgl" : "webgpu") +
        ".png",
    });
    await pan(6, -18);
    await page.keyboard.press("F1");
    const metal = (await state()).resources.find((r) => r.id === ore.id);
    await page.mouse.click(metal.screenX, metal.screenY, { button: "right" });
    await page.waitForFunction(() => window.__rts.workerCounts.bronze > 0);
    await page.waitForFunction(() => window.__rts.stock[2] > 0, null, {
      timeout: 15000,
    });
    assert.ok(Number(await page.locator("#bronze-count").innerText()) > 0);
    await page.locator("#info-bronze").click();
    assert.match(
      await page.locator("#economy-info-title").innerText(),
      /Bronze/,
    );
    await page.locator("#reset").click();
    await page.click("#layout-accept");
    await page.waitForFunction(
      () => window.__rts.age === 0 && window.__rts.buildings.length === 3,
    );
    await page.locator("#dev-advance").click();
    await page.waitForFunction(() => window.__rts.age === 1);
    assert.deepEqual((await state()).stock, [0, 0, 0, 0]);
    assert.ok(await page.locator("#dev-advance").isEnabled());
    await page.locator("#dev-advance").click();
    await page.waitForFunction(() => window.__rts.age === 2);
    assert.ok(await page.locator("#dev-advance").isEnabled());
    await page.locator("#reset").click();
    await page.click("#layout-accept");
    await page.waitForFunction(() => window.__rts.age === 0);
    assert.deepEqual(errors, []);
    assert.deepEqual((await state()).errors, []);
    const rects = await page
      .locator(".topbar")
      .evaluate((el) => ({ width: el.clientWidth, scroll: el.scrollWidth }));
    assert.ok(rects.scroll <= rects.width, "top bar fits viewport");
    results.push({
      renderer: (await state()).renderer,
      passed: true,
      checks: [
        "Stone Age bronze restriction",
        "government construction",
        "paid timed research and pause",
        "whole settlement model replacement",
        "bronze mining and delivery",
        "dev advance without costs",
        "reset to Stone Age",
        "no topbar overflow",
      ],
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("age-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
