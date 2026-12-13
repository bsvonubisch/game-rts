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
await fs.mkdir("test-results/screenshots", { recursive: true });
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
      process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off",
      { waitUntil: "networkidle" },
    );
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.resources.length > 0,
    );
    const state = () => page.evaluate(() => window.__rts);
    async function pan(x, z) {
      const b = await page.locator("#minimap").boundingBox();
      await page.mouse.click(...minimapPoint(b, x, z));
      await page.waitForTimeout(750);
    }
    async function select(id) {
      const b = (await state()).buildings.find((b) => b.id === id);
      await page.keyboard.press("Escape");
      await pan(b.x, b.z);
      const p = (await state()).selectableBuildings.find(
        (b) => b.key === "built:" + id,
      );
      await page.mouse.click(p.screenX, p.screenY);
      await page.waitForFunction(
        (id) => window.__rts.selectedBuilding === "built:" + id,
        id,
      );
    }
    async function workers() {
      await page.keyboard.press("Escape");
      await page.locator("#battlefield").focus();
      await page.keyboard.press("F1");
    }
    async function build(kind, positions) {
      await workers();
      await pan(-2, 10);
      await page
        .locator(
          "#build-" +
            [
              "hut",
              "storehouse",
              "training",
              "bridge",
              "government",
              "tower",
              "stable",
            ][kind],
        )
        .click();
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
        if (kind === 4) {
          await workers();
          assert.ok(
            await page.locator("#build-government").isDisabled(),
            "foundation reserves government slot",
          );
        }
        await page.waitForFunction(
          (id) =>
            window.__rts.buildings.find((b) => b.id === id)?.progress === 1,
          b.id,
          { timeout: 30000 },
        );
        return b.id;
      }
      throw Error("No placement for " + kind);
    }
    for (let i = 0; i < 6; i++) {
      await useTool(page, "#dev-wood");
      await useTool(page, "#dev-stone");
    }
    const hall = await build(4, [
      [-4, 26],
      [-4, 36],
    ]);
    await build(0, [
      [5, 27],
      [7, 37],
    ]);
    const army = await build(2, [
      [-4, 14],
      [7, 4],
      [-14, 30],
    ]);
    await workers();
    assert.ok(await page.locator("#build-stable").isHidden());
    const producer = { 0: army, 1: 1, 2: -1, 3: army };
    const button = { 0: "warrior", 1: "worker", 2: "rider", 3: "ranged" };
    async function checkRecruit(kind, age) {
      await select(producer[kind]);
      const btn = page.locator("#train-" + button[kind]);
      await page.waitForFunction(
        (id) => document.querySelector(id + " img")?.naturalWidth === 256,
        "#train-" + button[kind],
      );
      assert.match(
        await btn.locator("img").getAttribute("src"),
        new RegExp(`age-${age}-unit-${kind}`),
      );
      assert.ok(
        await page.locator("#building-secondary").evaluate((el) => !el.open),
      );
      assert.ok(await page.locator("#building-purpose").isHidden());
      assert.ok(await page.locator("#building-health").isVisible());
      assert.equal(
        await page.locator("#training-queue .queue-slot").count(),
        5,
      );
      assert.equal(await page.locator("#queue-count").innerText(), "0 / 5");
      const before = (await state()).stock;
      const cost = [
        [20, 10, 0, 0],
        [30, 0, 0, 0],
        [40, 20, 0, 0],
        [30, 20, 0, 0],
      ][kind];
      if (age) cost[age + 1] = kind === 1 ? 5 : kind === 2 ? 20 : 10;
      for (let i = 0; i < 4; i++)
        if (cost[i])
          assert.ok(
            await btn
              .locator(".icon-" + ["wood", "stone", "bronze", "iron"][i])
              .count(),
          );
      await btn.click();
      await page.waitForFunction(
        (id) => window.__rts.training[id * 7] === 1,
        producer[kind],
      );
      assert.deepEqual(
        (await state()).stock,
        before.map((v, i) => v - cost[i]),
      );
      assert.equal(await page.locator("#training-queue .occupied").count(), 1);
      const queued = page.locator("#training-queue button.occupied");
      if (kind === 3) {
        await queued.focus();
        await page.keyboard.press("Enter");
      } else await queued.click();
      await page.waitForFunction(
        (id) => window.__rts.training[id * 7] === 0,
        producer[kind],
      );
      assert.deepEqual((await state()).stock, before);
    }
    for (const kind of [0, 1, 3]) await checkRecruit(kind, 0);
    await select(army);
    for (const id of ["warrior", "ranged", "warrior", "ranged", "warrior"])
      await page.locator("#train-" + id).click();
    await page.locator("#pause").click();
    await page.waitForTimeout(150);
    assert.equal(await page.locator("#queue-count").innerText(), "5 / 5");
    assert.equal(await page.locator("#training-queue .occupied").count(), 5);
    const progress = (await state()).training[army * 7 + 1];
    const queuedIds = (await state()).trainingIds.slice(army * 5, army * 5 + 5);
    assert.ok(
      await page
        .locator("#training-queue button.occupied")
        .first()
        .isDisabled(),
    );
    await page.waitForTimeout(300);
    assert.equal((await state()).training[army * 7 + 1], progress);
    assert.ok(await page.locator("#train-warrior").isDisabled());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(200);
    const bounds = await page.locator("#demolish-building").boundingBox();
    assert.ok(
      bounds.y + bounds.height < 665,
      "demolition and queue visible without scrolling at 720p",
    );
    assert.ok(
      await page
        .locator(".hud")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    );
    await page.screenshot({
      path: `test-results/screenshots/recruitment-queue-${fallback ? "webgl" : "webgpu"}.png`,
    });
    await page.locator("#pause").click();
    for (const i of [2, 4, 1, 3]) {
      await page
        .locator(`#training-queue button[data-recruit="${queuedIds[i]}"]`)
        .click();
      await page.waitForFunction(
        (id) => !window.__rts.trainingIds.includes(id),
        queuedIds[i],
      );
    }
    assert.ok(
      (await state()).training[army * 7 + 1] >= progress,
      "active progress survives cancellation of waiting recruits",
    );
    await page.waitForFunction(
      (id) => window.__rts.training[id * 7] === 0,
      army,
      { timeout: 15000 },
    );
    await page.waitForFunction(() => window.__rts.units.length === 9);
    await page.locator("#building-secondary > summary").click();
    assert.ok(await page.locator("#set-rally").isVisible());
    await page.locator("#building-secondary > summary").click();
    await page.setViewportSize({ width: 1440, height: 960 });
    await select(hall);
    await page.locator("#advance-age").click();
    await page.waitForFunction(() => window.__rts.ageProgress > 0.02);
    const badge = page.locator('[data-badge="research:' + hall + '"]');
    await badge.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await page.locator("#pause").click();
    await page.waitForTimeout(250);
    assert.match(await badge.innerText(), /Paused/);
    const paused = (await state()).ageProgress;
    await page.waitForTimeout(300);
    assert.equal((await state()).ageProgress, paused);
    const percent = Number(
      await badge.locator("[role=progressbar]").getAttribute("aria-valuenow"),
    );
    assert.ok(percent > 0 && percent < 100);
    await page.screenshot({
      path: `test-results/screenshots/government-research-${fallback ? "webgl" : "webgpu"}.png`,
    });
    await page.locator("#pause").click();
    await page.waitForFunction(() => window.__rts.age === 1, null, {
      timeout: 15000,
    });
    await page.waitForFunction(
      () => !document.querySelector(".world-badge.research"),
    );
    const stable = await build(6, [
      [-14, 40],
      [-24, 32],
      [7, 4],
      [-4, -13],
    ]);
    producer[2] = stable;
    await select(stable);
    assert.ok(
      await page.locator("#train-rider").isDisabled(),
      "Bronze riders need bronze",
    );
    await useTool(page, "#dev-bronze");
    for (const kind of [0, 1, 2, 3]) await checkRecruit(kind, 1);
    await select(hall);
    await page.locator("#advance-age").click();
    await badge.waitFor({ state: "visible" });
    await page.waitForFunction(() => window.__rts.age === 2, null, {
      timeout: 20000,
    });
    await select(stable);
    assert.ok(
      await page.locator("#train-rider").isDisabled(),
      "Iron cavalry need iron even when bronze is available",
    );
    await useTool(page, "#dev-iron");
    for (const kind of [0, 1, 2, 3]) await checkRecruit(kind, 2);
    await select(stable);
    await page.locator("#train-rider").click();
    await page.locator("#train-rider").click();
    await page.screenshot({
      path: `test-results/screenshots/recruitment-cavalry-${fallback ? "webgl" : "webgpu"}.png`,
    });
    const before = (await state()).units.length;
    await page.waitForFunction(
      (n) => window.__rts.units.length === n + 2,
      before,
      { timeout: 20000 },
    );
    await select(hall);
    await page.locator("#demolish-building").click();
    await page.waitForFunction(
      (id) => !window.__rts.buildings.some((b) => b.id === id),
      hall,
    );
    await workers();
    assert.ok(
      await page.locator("#build-government").isEnabled(),
      "demolition releases government slot",
    );
    assert.deepEqual(errors, []);
    results.push({
      renderer: (await state()).renderer,
      passed: true,
      checks: [
        "12 age/unit prices and portraits",
        "missing metal disables recruitment",
        "cancellation refunds",
        "five-slot queue and housing reservations",
        "pause and completion",
        "1280x720 primary controls without scrolling",
        "secondary details expandable",
        "government foundation uniqueness and replacement",
        "world advancement bar while deselected, pause and completion",
        "Iron cavalry recruitment",
      ],
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("recruitment-ui-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
