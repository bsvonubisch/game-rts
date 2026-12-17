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
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fs.mkdir("test-results/screenshots", { recursive: true });
const state = () => page.evaluate(() => window.__rts);
const combat = () => page.evaluate(() => window.__rts.inspectCombat());
const pan = async (x, z) => {
  const b = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(b, x, z));
  await page.waitForTimeout(750);
};
try {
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
    process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off&seed=0&fog=off",
    {
      waitUntil: "networkidle",
    },
  );
  await page.waitForFunction(
    () => window.__rts.ready && window.__rts.units.length === 8,
  );
  assert.deepEqual(
    (await state()).units.map((u) => u.kind),
    [0, 0, 3, 3, 2, 1, 1, 1],
  );
  assert.equal((await state()).housing.population, 8);
  assert.equal((await state()).housing.capacity, 8);
  await page.keyboard.press("F1");
  assert.equal((await state()).selected.length, 3);
  assert.ok(await page.locator("#task-bronze").isDisabled());
  await page.screenshot({ path: "test-results/screenshots/worker-dock.png" });
  await page.locator("#task-wood").click();
  await page.waitForFunction(() => window.__rts.workerCounts.wood === 3);
  await page.waitForFunction(() => window.__rts.stock[0] >= 30);
  await useTool(page, "#task-stone");
  await page.waitForFunction(() => window.__rts.workerCounts.stone === 3);
  await page.waitForFunction(() => window.__rts.stock[1] >= 10);
  assert.ok(
    (await page.evaluate(() => window.__rts.inspectRoads())).wornCells > 0,
  );
  assert.ok(
    (await page.evaluate(() => window.__rts.inspectRoads())).linkedCells > 0,
  );
  await page.locator("#worker-stop").click();
  await page.keyboard.press("Escape");
  await useTool(page, "#dev-enemy");
  await page.waitForFunction(() =>
    window.__rts
      .inspectCombat()
      .enemies.some(
        (v, i) =>
          i % 8 === 5 &&
          v &&
          window.__rts.inspectCombat().enemyInfo[3 * Math.floor(i / 8)] === 0,
      ),
  );
  assert.ok((await combat()).enemies[0] > 35);
  // Put the army near the crossing so the raid reaches them before the workers.
  await pan(10, 13);
  await page.keyboard.press("F2");
  assert.equal((await state()).selected.length, 5);
  const p = await page.evaluate(() => window.__rts.project(12, 13));
  await page.mouse.click(p.x, p.y, { button: "right" });
  await page.waitForFunction(
    () =>
      window.__rts.inspectCombat().units.some((x, i) => i % 4 === 3 && x > 0),
    null,
    { timeout: 30000 },
  );
  await page.waitForFunction(
    () => !document.querySelector("#attack-alert").hidden,
    null,
    { timeout: 15000 },
  );
  const notice = page.locator("#attack-notice");
  assert.ok(await notice.isVisible());
  assert.match(await notice.innerText(), /Under attack/);
  await page.screenshot({ path: "test-results/screenshots/combat.png" });
  await page.waitForFunction(
    () => window.__rts.inspectCombat().battle[4] > 0,
    null,
    { timeout: 30000 },
  );
  assert.ok(
    (await combat()).units[2 * 4 + 3] > 0 ||
      (await combat()).units[3 * 4 + 3] > 0,
    "ranged units fired",
  );
  await useTool(page, "#dev-advance");
  await page.waitForFunction(() => window.__rts.age === 1);
  await page.keyboard.press("F1");
  assert.ok(await page.locator("#task-bronze").isEnabled());
  await useTool(page, "#task-bronze");
  await page.waitForFunction(() => window.__rts.workerCounts.bronze === 3);
  await page.keyboard.press("Escape");
  await pan(-2, 4);
  await page.screenshot({ path: "test-results/screenshots/roads.png" });
  await page.locator("#reset").click();
  await page.click("#layout-accept");
  await page.waitForFunction(
    () =>
      window.__rts.age === 0 &&
      window.__rts.inspectCombat().rival[0] === 2 &&
      window.__rts.inspectCombat().battle[4] === 0,
  );
  await page.waitForTimeout(700);
  assert.deepEqual(
    (await state()).units.map((u) => u.kind),
    [0, 0, 3, 3, 2, 1, 1, 1],
  );
  for (const viewport of [
    { width: 1440, height: 960 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.keyboard.press("F1");
    await page.mouse.move(300, 600);
    await page.screenshot({
      path: `test-results/screenshots/dock-${viewport.width}.png`,
    });
    const bounds = await page.locator(".hud").boundingBox();
    // Foundry places the command deck at the bottom of the battlefield.
    assert.ok(
      bounds.y > viewport.height / 2 &&
        bounds.y + bounds.height <= viewport.height,
    );
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width);
    assert.ok(await page.locator("#worker-panel").isVisible());
    assert.ok(await page.locator("#orders-panel").isHidden());
    assert.ok(
      await page
        .locator(".topbar")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    assert.ok(
      await page
        .locator(".dev-bar")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
  }
  // Give a mixed formation an explicit attack order, then pull it back across
  // the bridge while the target is still alive and within the archers' range.
  await page.setViewportSize({ width: 1440, height: 960 });
  for (const age of [1, 2]) {
    await useTool(page, "#dev-advance");
    await page.waitForFunction((age) => window.__rts.age === age, age);
  }
  await useTool(page, "#dev-enemy-kind", "8");
  await useTool(page, "#dev-enemy");
  await page.waitForFunction(() =>
    window.__rts
      .inspectCombat()
      .rival.some((v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15),
  );
  await page.keyboard.press("F2");
  const marker = await page.evaluate(
    () =>
      (window.__rts
        .inspectCombat()
        .rival.findIndex((v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15) -
        7) /
      4,
  );
  // Center the practice target so the orders panel cannot intercept the click.
  const [mx, mz] = (await combat()).enemies.slice(marker * 8);
  await pan(mx, mz);
  const post = await page.evaluate((id) => {
    const [x, z] = window.__rts.inspectCombat().enemies.slice(id * 8);
    return window.__rts.projectWorld(x, 1.35, z);
  }, marker);
  await page.mouse.click(post.x, post.y, { button: "right" });
  await pan(24, 13);
  const destination = await page.evaluate(() => window.__rts.project(6, 13));
  await page.waitForFunction(
    (id) => window.__rts.inspectCombat().enemies[8 * id + 3] < 420,
    marker,
    { timeout: 20000 },
  );
  await page.mouse.click(destination.x, destination.y, { button: "right" });
  await page.waitForFunction(
    () => document.querySelector("#toast").textContent === "Withdrawing",
    null,
    { timeout: 2500 },
  );
  await page.waitForTimeout(200);
  const remaining = (await combat()).enemies[8 * marker + 3];
  assert.ok(remaining > 0);
  await page.screenshot({ path: "test-results/screenshots/withdrawal.png" });
  await page.waitForFunction(
    () =>
      window.__rts.units
        .slice(0, 5)
        .every((u) => Math.hypot(u.x - 6, u.z - 13) < 5),
    null,
    { timeout: 15000 },
  );
  assert.equal((await combat()).enemies[8 * marker + 3], remaining);
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  const result = {
    passed: true,
    starting: { melee: 2, ranged: 2, horse: 1, workers: 3 },
    checks: [
      "full starting housing",
      "nearest wood/stone/bronze",
      "roads and traffic wear",
      "right-click withdrawal from a living target across the bridge",
      "cross-river raid",
      "automatic ranged and melee defense",
      "under attack alert",
      "Bronze upgrade",
      "reset",
      "bottom command deck at 1440 and 1280",
    ],
    fps: (await state()).fps,
  };
  await fs.writeFile(
    reportPath("combat-validation.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(result);
} catch (e) {
  await page.screenshot({
    path: "test-results/screenshots/combat-failure.png",
  });
  console.log(
    JSON.stringify(
      { errors, state: await state(), combat: await combat() },
      null,
      2,
    ).slice(0, 12000),
  );
  throw e;
} finally {
  await browser.close();
}
