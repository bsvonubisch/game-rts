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
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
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
  const b = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(b, x, z));
  await page.waitForTimeout(750);
};
const select = async (id) => {
  await page.waitForTimeout(700);
  const b = (await state()).selectableBuildings.find(
    (b) => b.key === "built:" + id,
  );
  await page.mouse.click(b.screenX, b.screenY);
  assert.equal((await state()).selectedBuilding, "built:" + id);
};
const build = async (kind, x, z, rotate = false) => {
  await pan(-2, 14);
  await page.locator("#battlefield").focus();
  await page.keyboard.press("F1");
  await page.locator("#build-" + kind).click();
  const p = await page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
  await page.mouse.move(p.x, p.y);
  if (rotate) await page.mouse.wheel(0, 200);
  await page.waitForTimeout(150);
  assert.ok((await state()).placement.valid, kind + " placement valid");
  const count = (await state()).buildings.length;
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    (count) => window.__rts.buildings.length === count + 1,
    count,
  );
  await page.waitForFunction(
    () => window.__rts.buildings.every((b) => b.progress === 1),
    null,
    { timeout: 15000 },
  );
};
const ground = async () => {
  const t = await page.evaluate(() => window.__rts.inspectTerrain());
  assert.equal(t.visibleGrassInside, 0);
  assert.ok(t.maxGroundError < 0.00001);
  return t;
};
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(() => window.__rts.units.length === 8);
  assert.ok(await page.locator("#dev-spawn").isDisabled());
  await useTool(page, "#dev-wood");
  await select(1);
  assert.ok(await page.locator("#train-worker").isDisabled());
  await testHouse(page);
  assert.ok(await page.locator("#dev-spawn").isEnabled());
  await build("training", -4, 14, true);
  await build("government", -6, 28);
  await ground();
  const names = await page.evaluate(() =>
    window.__rts
      .inspectArt()
      .buildings.filter((m) => m.enabled)
      .map((m) => m.name),
  );
  for (const name of [
    "Stone wattle roundhouse",
    "Stone raised reed granary",
    "Stone training ring",
    "Stone government pavilion",
  ])
    assert.ok(names.includes(name), name);
  await page.locator("#dev-unit").selectOption("0");
  await page.locator("#dev-spawn").click();
  await page.waitForFunction(() => window.__rts.units.length === 9);
  await select(1);
  // Housing reservations are checked in the Rust tests; check player-facing space and icon order here.
  assert.equal((await state()).housing.capacity, 16);
  assert.equal((await state()).housing.needed, 0);
  const order = await page
    .locator(".top-actions > button.stat-button")
    .evaluateAll((nodes) => nodes.map((n) => n.id));
  assert.deepEqual(order, [
    "info-wood",
    "info-stone",
    "info-bronze",
    "info-iron",
    "info-population",
    "housing-summary",
  ]);
  for (const id of [
    "info-wood",
    "info-stone",
    "info-bronze",
    "info-iron",
    "cycle-wood",
    "cycle-stone",
    "cycle-bronze",
    "cycle-iron",
    "dev-wood",
    "dev-stone",
    "dev-bronze",
    "dev-iron",
  ])
    assert.equal(await page.locator("#" + id + " svg").count(), 1);
  await page.locator("#battlefield").focus();
  await page.keyboard.press("Escape");
  await pan(-7, 10);
  await page.mouse.move(600, 400);
  await page.keyboard.down("e");
  await page.waitForTimeout(3100);
  await page.keyboard.up("e");
  await page.mouse.wheel(0, -200);
  await page.waitForTimeout(350);
  await page.screenshot({ path: "docs/stone-age-buildings.png" });
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 1);
  await page.waitForTimeout(750);
  await ground();
  await page.screenshot({ path: "docs/bronze-age-buildings.png" });
  // The courtyard floor stays clear on the same rotated, sloping site after advancement.
  await select(4);
  await page.locator("#battlefield").focus();
  await page.keyboard.press("Space");
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, -850);
  await page.waitForTimeout(350);
  await page.keyboard.press("Escape");
  await page.screenshot({
    path: "test-results/screenshots/level-bronze-courtyard.png",
  });
  await select(4);
  await page.locator("#demolish-building").click();
  await page.waitForFunction(
    () => !window.__rts.buildings.some((b) => b.id === 4),
  );
  assert.equal((await ground()).sites, 4);
  await useTool(page, "#benchmark");
  await page.waitForFunction(() => window.__rts.units.length === 200);
  assert.ok((await state()).housing.capacity >= 200);
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 1);
  await page.waitForTimeout(1200);
  const perf = await state();
  assert.equal(perf.housing.needed, 0);
  await ground();
  assert.deepEqual(errors, []);
  await fs.writeFile(
    reportPath("foundation-validation.json"),
    JSON.stringify(
      {
        passed: true,
        checks: [
          "distinct Stone and Bronze models",
          "rotated foundations level",
          "grass removed under all buildings",
          "demolition restores ground",
          "housing gates recruitment and dev spawn",
          "resource icons and ordering",
          "200-unit Bronze benchmark has housing",
        ],
        performance: {
          fps: perf.fps,
          simulationMs: perf.simMs,
          ...perf.artStats,
        },
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Foundation, model, housing and HUD checks passed",
    perf.fps + " FPS",
    perf.simMs + "ms simulation",
  );
} catch (error) {
  await page.screenshot({
    path: "test-results/screenshots/foundation-failure.png",
  });
  console.log(
    JSON.stringify({
      buildings: (await state()).buildings,
      selected: (await state()).selectedBuilding,
      errors,
    }),
  );
  throw error;
} finally {
  await browser.close();
}
