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
const state = () => page.evaluate(() => window.__rts);
const combat = () => page.evaluate(() => window.__rts.inspectCombat());
const pan = async (x, z) => {
  const b = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(b, x, z));
  await page.waitForTimeout(750);
};
const select = async (id) => {
  const b = (await state()).buildings.find((b) => b.id === id);
  await pan(b.x, b.z);
  const p = (await state()).selectableBuildings.find(
    (b) => b.key === "built:" + id,
  );
  await page.mouse.click(p.screenX, p.screenY);
  assert.equal((await state()).selectedBuilding, "built:" + id);
};
const point = (x, z) =>
  page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
const moveGroup = async (key, x, z) => {
  await pan(x, z);
  await page.keyboard.press(key);
  await page.keyboard.press("m");
  const p = await point(x, z);
  await page.mouse.click(p.x, p.y);
};
try {
  await fs.mkdir("test-results/screenshots", { recursive: true });
  await page.route("**/sim.worker.js*", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      response: r,
      body:
        "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
        (await r.text()),
    });
  });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts.ready && window.__rts.units.length === 8,
  );
  await page.waitForTimeout(800);
  const initialRoads = await page.evaluate(() => window.__rts.inspectRoads());
  assert.equal(initialRoads.style, "Worn earth");
  assert.equal(initialRoads.wornCells, 0);
  assert.ok(initialRoads.linkedCells > 0 && initialRoads.linkedCells < 20);
  await page.screenshot({
    path: "test-results/screenshots/natural-roads-stone.png",
  });
  await page.keyboard.press("F1");
  assert.ok(await page.locator("#task-repair").isVisible());
  assert.equal(await page.locator("#task-repair svg").count(), 1);
  await page.locator("#task-repair").click();
  await page.waitForFunction(() =>
    document
      .querySelector("#toast")
      .textContent.includes("No reachable damaged"),
  );
  await testHouse(page);
  await select(1);
  await page.locator("#building-secondary > summary").click();
  await page.locator("#set-rally").click();
  let p = await point(-10, 14);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    () => window.__rts.rallies[3] === 1 && window.__rts.rallyVisible,
  );
  assert.match(
    await page.locator("#rally-status").innerText(),
    /Rally point set/,
  );
  await page.screenshot({
    path: "test-results/screenshots/storehouse-rally.png",
  });
  await page.locator("#train-worker").click();
  await page.waitForFunction(() => window.__rts.units.length === 9);
  await page.waitForFunction(
    () =>
      Math.hypot(window.__rts.units[8].x + 10, window.__rts.units[8].z - 14) <
        2 && !window.__rts.units[8].moving,
  );
  p = await point(-5, 14);
  await page.mouse.click(p.x, p.y, { button: "right" });
  await page.waitForFunction(() => Math.abs(window.__rts.rallies[4] + 5) < 0.1);
  assert.ok(
    Math.hypot(
      (await state()).units[8].x + 10,
      (await state()).units[8].z - 14,
    ) < 2,
    "existing recruit keeps its order",
  );
  await page.locator("#set-rally").click();
  p = await point(-10, -2);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() =>
    document.querySelector("#toast").textContent.includes("Choose open ground"),
  );
  await page.keyboard.press("Escape");
  assert.equal((await state()).selectedBuilding, "built:1");
  await page.locator("#clear-rally").click();
  await page.waitForFunction(
    () => window.__rts.rallies[3] === 0 && !window.__rts.rallyVisible,
  );
  await pan(-2, 14);
  await page.keyboard.press("F1");
  await page.locator("#build-training").click();
  p = await point(-12, 26);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(80);
  assert.ok((await state()).placement.valid);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    () =>
      window.__rts.buildings.length === 5 &&
      window.__rts.buildings[4].progress === 1,
  );
  await select(4);
  await page.locator("#building-secondary > summary").click();
  await page.locator("#set-rally").click();
  p = await point(-5, 12);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => window.__rts.rallies[12] === 1);
  await page.locator("#train-ranged").click();
  await page.waitForFunction(() => window.__rts.units.length === 10);
  await page.waitForFunction(
    () =>
      Math.hypot(window.__rts.units[9].x + 5, window.__rts.units[9].z - 12) <
        3 && !window.__rts.units[9].moving,
  );
  const roadsBefore = await page.evaluate(() => window.__rts.inspectRoads());
  assert.ok(roadsBefore.wornCells > 0);
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 1);
  assert.equal((await state()).rallies[12], 1);
  const roadsAfter = await page.evaluate(() => window.__rts.inspectRoads());
  assert.equal(roadsAfter.style, "Packed clay");
  assert.ok(roadsAfter.spread > roadsBefore.spread);
  assert.equal(roadsAfter.linkedCells, roadsBefore.linkedCells);
  await page.keyboard.press("Escape");
  await pan(-10, 8);
  await page.screenshot({
    path: "test-results/screenshots/natural-roads-bronze.png",
  });
  await moveGroup("F2", -42, -40);
  await moveGroup("F1", -42, -32);
  await page.waitForFunction(
    () => window.__rts.units.every((u) => !u.moving),
    null,
    { timeout: 30000 },
  );
  await useTool(page, "#dev-enemy");
  await page.waitForFunction(
    () =>
      window.__rts
        .inspectCombat()
        .buildings.some((v, i, a) => i % 2 === 0 && v < a[i + 1]),
    null,
    { timeout: 30000 },
  );
  await page.waitForFunction(
    () => window.__rts.inspectCombat().battle[4] > 0,
    null,
    { timeout: 30000 },
  );
  const health = (await combat()).buildings,
    damaged = health.findIndex((v, i) => i % 2 === 0 && v < health[i + 1]) / 2;
  assert.ok(damaged >= 0);
  const initial = health[damaged * 2],
    max = health[damaged * 2 + 1];
  await page.locator("#pause").click();
  await page.keyboard.press("F1");
  await page.locator("#task-repair").click();
  await page.waitForFunction(() =>
    document
      .querySelector("#toast")
      .textContent.includes("assigned to nearest repair"),
  );
  await page.locator("#pause").click();
  await page.waitForFunction(
    ({ id, hp }) => window.__rts.inspectCombat().buildings[id * 2] > hp + 1,
    { id: damaged, hp: initial },
    { timeout: 30000 },
  );
  await page.locator("#pause").click();
  const partial = (await combat()).buildings[damaged * 2];
  const repairLabel = page.locator(
    `.building-damage-label[data-building="${damaged}"]`,
  );
  await page.waitForFunction(
    () =>
      document.querySelector(
        ".building-damage-label.repairing .badge-description",
      )?.textContent === "Repair paused",
  );
  await page.waitForTimeout(300);
  assert.equal((await combat()).buildings[damaged * 2], partial);
  assert.ok(partial < max);
  await page.locator("#worker-stop").click();
  await pan(
    (await state()).buildings[damaged].x,
    (await state()).buildings[damaged].z + 12,
  );
  await page.keyboard.press("F1");
  const target = (await state()).selectableBuildings.find(
    (b) => b.key === "built:" + damaged,
  );
  await page.mouse.click(target.screenX, target.screenY, { button: "right" });
  await page.waitForFunction(() =>
    document.querySelector("#toast").textContent.includes("assigned to repair"),
  );
  await page.screenshot({
    path: "test-results/screenshots/worker-repairs.png",
  });
  await page.locator("#pause").click();
  await page.waitForFunction(
    ({ id, max }) => window.__rts.inspectCombat().buildings[id * 2] === max,
    { id: damaged, max },
    { timeout: 15000 },
  );
  await repairLabel.waitFor({ state: "detached" });
  await select(damaged);
  assert.match(
    await page.locator("#building-health").innerText(),
    new RegExp(`${max} / ${max} HP`),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press("F1");
  await page.locator("#task-repair").scrollIntoViewIfNeeded();
  const bounds = await page.locator(".worker-tasks").boundingBox();
  assert.ok(bounds.width < 320);
  assert.equal(await page.locator(".worker-tasks button").count(), 6);
  assert.ok(
    await page
      .locator(".worker-tasks")
      .evaluate((el) => el.scrollWidth === el.clientWidth),
  );
  await page.screenshot({
    path: "test-results/screenshots/worker-tools-1280.png",
  });
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  const result = {
    passed: true,
    checks: [
      "repair control and icon",
      "storehouse rally and worker arrival",
      "right-click change, invalid target and clear",
      "training-ground rally and ranged arrival",
      "age upgrade preserves rally",
      "no preset road",
      "traffic-worn routes",
      "Bronze road appearance",
      "building damage from a raid",
      "nearest repair and right-click repair",
      "pause freezes repairs",
      "full health restored",
      "six worker controls fit compact dock",
    ],
  };
  await fs.writeFile(
    reportPath("maintenance-validation.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(result);
} catch (error) {
  await page.screenshot({
    path: "test-results/screenshots/maintenance-failure.png",
  });
  const debug = await state();
  delete debug.resources;
  console.log(
    JSON.stringify(
      {
        errors,
        state: debug,
        combat: await combat(),
        toast: await page.locator("#toast").innerText(),
      },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await browser.close();
}
