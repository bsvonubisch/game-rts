import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { testHouse } from "./browser-helpers.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
      waitUntil: "networkidle",
    });
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.resources.length > 0,
    );
    await p.waitForTimeout(1000);
    const initial = await p.evaluate(() => window.__rts.inspectRoads());
    assert.equal(initial.textureResolution, 2048);
    assert.ok(
      initial.detailScale > 2,
      "sharp streets at the normal camera height",
    );
    assert.ok(initial.meadowDetails > 1500);
    assert.ok(initial.detailedRoadNodes > 0);
    await testHouse(p);
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(750);
    };
    await pan(-2, 10);
    await p.locator("#battlefield").focus();
    await p.keyboard.press("F1");
    await p.locator("#build-training").click();
    const point = await p.evaluate(() => window.__rts.project(-4, 14));
    await p.mouse.move(point.x, point.y);
    await p.waitForTimeout(150);
    assert.ok(await p.evaluate(() => window.__rts.placement.valid));
    await p.mouse.click(point.x, point.y);
    await p.waitForFunction(
      () =>
        window.__rts.buildings.some((b) => b.kind === 2 && b.progress === 1),
      null,
      { timeout: 30000 },
    );
    await p.keyboard.press("Escape");
    await pan(-3, 19);
    await p.mouse.move(650, 500);
    await p.mouse.wheel(0, -550);
    await p.waitForTimeout(1000);
    const ages = [];
    for (let age = 0; age < 7; age++) {
      if (age) {
        await p.locator("#dev-advance").click();
        await p.waitForFunction((age) => window.__rts.age === age, age);
        await p.waitForTimeout(800);
      }
      // Compare a close view with the middle of the playable zoom range.
      await p.mouse.move(650, 500);
      if (age) await p.mouse.wheel(0, -620);
      await p.waitForFunction(
        () => window.__rts.inspectRoads().detailScale > 4,
      );
      await p.mouse.wheel(0, 620);
      await p.waitForFunction(() => window.__rts.camera.radius > 60);
      await p.waitForTimeout(200);
      const roads = await p.evaluate(() => window.__rts.inspectRoads());
      assert.ok(roads.detailScale > 2, "mid-zoom road detail at age " + age);
      assert.ok(roads.linkedCells > initial.linkedCells);
      assert.ok(roads.paintedVertices > 0);
      assert.equal(
        roads.roadSurface,
        [
          "Foot-worn earth",
          "Compacted clay with wheel ruts",
          "Irregular stone paving",
          "Cobbled stone",
          "Dressed stone",
          "Granite setts and sidewalks",
          "Asphalt with painted lanes",
        ][age],
      );
      const foundation = await p.evaluate(() => window.__rts.inspectTerrain());
      assert.equal(foundation.visibleGrassInside, 0);
      assert.ok(foundation.maxGroundError < 0.01);
      await p.screenshot({
        path: `test-results/screenshots/terrain-${age}-${fallback ? "webgl" : "webgpu"}.png`,
      });
      ages.push(roads);
    }
    await p.mouse.wheel(0, 1300);
    await p.waitForFunction(() => window.__rts.camera.radius > 110);
    assert.ok(
      await p.evaluate(() => window.__rts.inspectRoads().detailScale > 1),
    );
    await useTool(p, "#benchmark");
    await p.waitForFunction(() => window.__rts.units.length === 200);
    await p.locator("#dev-advance").click();
    await p.waitForFunction(() => window.__rts.age === 1);
    await p.locator("#dev-advance").click();
    await p.waitForFunction(() => window.__rts.age === 2);
    await p.locator("#battlefield").focus();
    await p.keyboard.press("F2");
    const target = await p.evaluate(() => window.__rts.project(4, 22));
    await p.mouse.click(target.x, target.y, { button: "right" });
    await p.waitForTimeout(1800);
    const samples = [];
    for (let i = 0; i < 6; i++) {
      await p.waitForTimeout(400);
      samples.push(
        await p.evaluate(() => ({
          fps: window.__rts.fps,
          ...window.__rts.artStats,
          ...window.__rts.inspectRoads(),
        })),
      );
    }
    assert.ok(samples.every((s) => s.fps > 0 && s.drawCalls > 0));
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      passed: true,
      initial,
      ages,
      units: 200,
      samples,
      errors,
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("terrain-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
