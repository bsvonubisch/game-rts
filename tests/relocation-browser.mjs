import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { browserExecutable } from "./support/browser.mjs";
import { testHouse } from "./browser-helpers.mjs";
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
    await p.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    await p.goto("http://127.0.0.1:4173/?raids=off");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    const state = () => p.evaluate(() => window.__rts),
      point = (x, z) =>
        p.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(800);
    };
    const select = async (id) => {
      await p.keyboard.press("Escape");
      const b = (await state()).buildings.find((b) => b.id === id);
      await pan(b.x, b.z);
      const at = (await state()).selectableBuildings.find(
        (b) => b.key === "built:" + id,
      );
      await p.mouse.click(at.screenX, at.screenY);
      await p.waitForTimeout(300);
      if ((await state()).selectedBuilding !== "built:" + id) {
        await p.screenshot({
          path: "test-results/screenshots/relocate-select-failure.png",
        });
        console.log({
          errors,
          id,
          at,
          selected: (await state()).selectedBuilding,
          art: await p.evaluate(() => window.__rts.inspectArt()),
        });
      }
      await p.waitForFunction(
        (id) => window.__rts.selectedBuilding === "built:" + id,
        id,
      );
    };
    await testHouse(p);
    await select(1);
    await p.waitForFunction(() => window.__rts.inspectFootprint().visible);
    assert.equal(
      await p.evaluate(() => window.__rts.inspectFootprint().gridVisible),
      false,
    );
    assert.equal(
      await p.evaluate(() => window.__rts.inspectRange().visible),
      false,
    );
    await p.locator("#train-worker").click();
    await p.waitForFunction(() => window.__rts.training[7] === 1);
    const before = (await state()).buildings[1];
    await p.locator("#move-building").click();
    await p.keyboard.press("Escape");
    assert.equal((await state()).buildings[1].x, before.x);
    await p.locator("#move-building").click();
    const at = await point(0, -2);
    await p.mouse.move(at.x, at.y);
    await p.waitForFunction(() => window.__rts.placement?.valid);
    assert.equal((await state()).placement.gridVisible, true);
    const target = (await state()).placement;
    const queue = (await state()).trainingIds.slice(5, 10),
      stock = (await state()).stock;
    await p.mouse.click(at.x, at.y);
    await p.waitForFunction((x) => window.__rts.buildings[1].x === x, target.x);
    assert.deepEqual((await state()).trainingIds.slice(5, 10), queue);
    assert.deepEqual((await state()).stock, stock);
    await p.waitForFunction(() => window.__rts.placement === null);
    await p.waitForFunction(() => window.__rts.units.length === 9, null, {
      timeout: 15000,
    });
    assert.equal(
      await p.evaluate(() => window.__rts.inspectFootprint().gridVisible),
      false,
    );
    await p.keyboard.press("Escape");
    await pan(0, 15);
    await p.keyboard.press("F1");
    await useTool(p, "#dev-advance");
    await p.waitForFunction(() => window.__rts.age === 1);
    await useTool(p, "#build-tower");
    let chosen;
    for (const [x, z] of [
      [2, 12],
      [-2, 16],
      [0, 24],
      [-6, 20],
      [-4, 12],
    ]) {
      const pt = await point(x, z);
      await p.mouse.move(pt.x, pt.y);
      await p.waitForTimeout(120);
      if ((await state()).placement.valid) {
        chosen = pt;
        break;
      }
    }
    assert.ok(chosen);
    assert.equal(
      await p.evaluate(() => window.__rts.inspectRange().radius),
      18,
    );
    await p.mouse.click(chosen.x, chosen.y);
    await p.waitForFunction(
      () =>
        window.__rts.buildings.some((b) => b.kind === 5 && b.progress === 1),
      null,
      { timeout: 30000 },
    );
    const tower = (await state()).buildings.find((b) => b.kind === 5);
    await select(tower.id);
    await p.waitForFunction(() => window.__rts.inspectRange().visible);
    assert.equal(
      await p.evaluate(() => window.__rts.inspectFootprint().gridVisible),
      false,
    );
    await p.mouse.move(20, 500);
    await p.screenshot({
      path:
        "test-results/screenshots/range-and-relocation-" +
        (fallback ? "webgl" : "webgpu") +
        ".png",
    });
    await useTool(p, "#dev-advance");
    await p.waitForFunction(() => window.__rts.inspectRange().radius === 18);
    await p.locator("#move-building").click();
    const pt = await point(-4, 22);
    await p.mouse.move(pt.x, pt.y);
    await p.waitForTimeout(250);
    assert.equal(
      await p.evaluate(() => window.__rts.inspectRange().visible),
      true,
    );
    await p.keyboard.press("Escape");
    await p.setViewportSize({ width: 1280, height: 720 });
    await select(1);
    const action = await p.locator("#move-building").boundingBox();
    assert.ok(action.y + action.height < 665);
    assert.deepEqual(errors, []);
    results.push({ renderer: (await state()).renderer, passed: true });
    await p.close();
  }
  await fs.writeFile(
    reportPath("relocation-validation.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(results);
} finally {
  await browser.close();
}
