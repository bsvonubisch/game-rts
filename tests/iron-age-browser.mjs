import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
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
    await page.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    await page.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?seed=0&raids=off",
      { waitUntil: "networkidle" },
    );
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.resources.length > 0,
    );
    const state = () => page.evaluate(() => window.__rts);
    const pan = async (x, z) => {
      const b = await page.locator("#minimap").boundingBox();
      await page.mouse.click(...minimapPoint(b, x, z));
      await page.waitForTimeout(750);
    };
    const selectBuilding = async (id) => {
      const b = (await state()).buildings.find((b) => b.id === id);
      await pan(b.x, b.z);
      const p = (await state()).selectableBuildings.find(
        (b) => b.key === "built:" + id,
      );
      await page.mouse.click(p.screenX, p.screenY);
      await page.waitForTimeout(150);
      assert.equal((await state()).selectedBuilding, "built:" + id);
    };
    async function build(kind, positions) {
      const ids = [
        "hut",
        "storehouse",
        "training",
        "bridge",
        "government",
        "tower",
        "stable",
      ];
      await page.keyboard.press("Escape");
      await pan(-2, 10);
      await page.locator("#battlefield").focus();
      await page.keyboard.press("F1");
      await page.locator("#build-" + ids[kind]).click();
      for (const [x, z] of positions) {
        const p = await page.evaluate(
          ([x, z]) => window.__rts.project(x, z),
          [x, z],
        );
        await page.mouse.move(p.x, p.y);
        await page.waitForTimeout(160);
        if (!(await state()).placement.valid) continue;
        const count = (await state()).buildings.length;
        await page.mouse.click(p.x, p.y);
        await page.waitForFunction(
          (n) => window.__rts.buildings.length > n,
          count,
        );
        const b = (await state()).buildings.at(-1);
        await page.waitForFunction(
          (id) =>
            window.__rts.buildings.find((b) => b.id === id)?.progress === 1,
          b.id,
          { timeout: 30000 },
        );
        return b.id;
      }
      throw Error("No valid test placement for " + ids[kind]);
    }
    assert.equal(
      (await state()).resources.filter((r) => r.kind === "iron").length,
      14,
    );
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".world-badge.idle").count(), 3);
    for (let i = 0; i < 4; i++) {
      await useTool(page, "#dev-wood");
      await useTool(page, "#dev-stone");
    }
    await useTool(page, "#dev-bronze");
    const hall = await build(4, [
      [-4, 26],
      [-4, 36],
    ]);
    await page.waitForTimeout(250);
    assert.ok(
      await page.locator('[data-badge="advance:' + hall + '"]').count(),
    );
    await selectBuilding(hall);
    await page.locator("#advance-age").click();
    await page.waitForFunction(() => window.__rts.age === 1, null, {
      timeout: 15000,
    });
    assert.equal(await page.locator("#age-name").innerText(), "Bronze Age");
    assert.ok(await page.locator("#dev-advance").isEnabled());
    assert.ok(await page.locator("#advance-age").isEnabled());
    const chariot = await page.evaluate(() => window.__rts.inspectArt(4));
    assert.ok(chariot.models.some((n) => n.includes("horse drawn chariot")));
    assert.equal(chariot.wheels.length, 2);
    const bronzeWorker = await page.evaluate(
      () => window.__rts.inspectArt(5).models,
    );
    assert.ok(bronzeWorker.some((n) => n.includes("Bronze clay worker")));
    const house = await build(0, [
      [5, 27],
      [7, 37],
    ]);
    const stable = await build(6, [
      [-4, 14],
      [7, 4],
      [-14, 30],
    ]);
    await selectBuilding(stable);
    assert.ok(await page.locator("#train-rider").isVisible());
    assert.ok(await page.locator("#train-ranged").isHidden());
    await page.locator("#train-rider").click();
    await page.waitForFunction(() => window.__rts.units.length === 9, null, {
      timeout: 15000,
    });
    const tower = await build(5, [
      [-15, 33],
      [8, 40],
      [-24, 37],
      [7, -21],
    ]);
    await selectBuilding(tower);
    await page.waitForTimeout(100);
    assert.deepEqual(
      await page.evaluate(() => ({
        visible: window.__rts.inspectRange().visible,
        radius: window.__rts.inspectRange().radius,
      })),
      { visible: true, radius: 18 },
    );
    await page.keyboard.press("Escape");
    await page.mouse.move(200, 850);
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => window.__rts.inspectRange().visible),
      false,
    );
    const tp = (await state()).selectableBuildings.find(
      (b) => b.key === "built:" + tower,
    );
    await page.mouse.move(tp.screenX, tp.screenY);
    await page.waitForTimeout(150);
    assert.equal(
      await page.evaluate(() => window.__rts.inspectRange().visible),
      true,
    );
    assert.equal((await state()).selectedBuilding, null);
    await selectBuilding(hall);
    const stock = (await state()).stock;
    await page.locator("#advance-age").click();
    await page.waitForFunction(() => window.__rts.ageProgress > 0);
    assert.deepEqual(
      (await state()).stock,
      stock.map((v, i) => v - [500, 400, 200, 0][i]),
    );
    await page.waitForFunction(() => window.__rts.age === 2, null, {
      timeout: 20000,
    });
    assert.equal(await page.locator("#age-name").innerText(), "Iron Age");
    assert.ok(await page.locator("#dev-advance").isEnabled());
    const models = await page.evaluate(() => window.__rts.inspectArt(5));
    assert.ok(models.models.some((n) => n.includes("Iron clay worker")));
    assert.ok(
      models.buildings.some(
        (b) => b.enabled && b.name === "Iron columned civic hall",
      ),
    );
    const mounted = await page.evaluate(() => window.__rts.inspectArt(4));
    assert.ok(!mounted.models.some((n) => n.includes("horse drawn chariot")));
    assert.equal(mounted.wheels.length, 0);
    await selectBuilding(stable);
    assert.match(await page.locator("#building-name").innerText(), /Cavalry/);
    assert.match(await page.locator("#train-rider").innerText(), /cavalry/i);
    await useTool(page, "#dev-iron");
    const before = (await state()).units.length;
    await page.locator("#train-rider").click();
    await page.waitForFunction((n) => window.__rts.units.length > n, before, {
      timeout: 15000,
    });
    await page.keyboard.press("Escape");
    await pan(-8, -18);
    await page.locator("#battlefield").focus();
    await page.keyboard.press("F1");
    const ironBeforeMining = (await state()).stock[3];
    await page.locator("#task-iron").click();
    await page.waitForFunction(() => window.__rts.workerCounts.iron === 3);
    await page.waitForFunction(
      () => window.__rts.inspectOrders().routes.length > 0,
    );
    await page.waitForFunction(
      () => !document.querySelector('.world-badge.idle[data-badge="idle:5"]'),
    );
    await page.waitForFunction(
      (amount) => window.__rts.stock[3] > amount,
      ironBeforeMining,
      {
        timeout: 25000,
      },
    );
    await page.locator("#info-iron").click();
    assert.match(await page.locator("#economy-info-title").innerText(), /Iron/);
    await page.keyboard.press("Escape");
    assert.equal(
      await page.evaluate(() => window.__rts.inspectRoads().style),
      "Stone paving",
    );
    await pan(-4, 15);
    await page.mouse.move(280, 700);
    await page.screenshot({
      path:
        "test-results/screenshots/iron-settlement-" +
        (fallback ? "webgl" : "webgpu") +
        ".png",
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(300);
    assert.ok(
      await page
        .locator(".topbar")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
      "top bar fits",
    );
    await useTool(page, "#dev-raid");
    await page.waitForFunction(
      () => window.__rts.inspectCombat().rival[6] >= 1,
    );
    const kinds = await page.evaluate(() =>
      window.__rts.inspectCombat().enemyInfo.filter((_, i) => i % 3 === 0),
    );
    assert.ok(kinds.includes(0) && kinds.includes(3));
    await page.screenshot({
      path:
        "test-results/screenshots/iron-ui-" +
        (fallback ? "webgl" : "webgpu") +
        ".png",
    });
    await useTool(page, "#benchmark");
    await page.waitForFunction(
      () => window.__rts.units.length === 200 && window.__rts.age === 0,
    );
    await page.locator("#dev-advance").click();
    await page.waitForFunction(() => window.__rts.age === 1);
    await page.locator("#dev-advance").click();
    await page.waitForFunction(() => window.__rts.age === 2);
    await page.locator("#battlefield").focus();
    await page.keyboard.press("F2");
    const destination = await page.evaluate(() => window.__rts.project(4, 22));
    await page.mouse.click(destination.x, destination.y, { button: "right" });
    await page.waitForTimeout(2000);
    const performanceSample = await page.evaluate(() => ({
      fps: window.__rts.fps,
      ...window.__rts.artStats,
    }));
    assert.ok(performanceSample.fps > 0 && performanceSample.drawCalls > 0);
    assert.deepEqual(errors, []);
    results.push({
      renderer: (await state()).renderer,
      performanceSample,
      passed: true,
      checks: [
        "paid Stone-Bronze-Iron advancement",
        "distinct models and builders",
        "stable recruitment and cavalry",
        "valley iron deposits and age-gated mining",
        "selected worker routes",
        "idle and age-ready badges",
        "tower selection and hover range",
        "1280px topbar",
        "mixed raid",
      ],
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("iron-age-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
