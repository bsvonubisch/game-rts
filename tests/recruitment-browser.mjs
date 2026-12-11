import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { testHouse } from "./browser-helpers.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fs.mkdir("test-results/screenshots", { recursive: true });
// Test-only clock acceleration. All commands still use the real UI, economy and WASM.
await page.route("**/sim.worker.js*", async (route) => {
  const response = await route.fetch();
  await route.fulfill({
    response,
    body:
      "const nativeInterval=globalThis.setInterval;globalThis.setInterval=(callback,delay)=>nativeInterval(()=>{for(let i=0;i<6;i++)callback();},delay);\n" +
      (await response.text()),
  });
});
const debug = () => page.evaluate(() => window.__rts);
const choose = async (ids) => {
  await page.keyboard.press("Escape");
  for (let i = 0; i < ids.length; i++) {
    const u = await page.evaluate((id) => window.__rts.units[id], ids[i]);
    if (i) await page.keyboard.down("Shift");
    await page.mouse.click(u.screenX, u.screenY);
    if (i) await page.keyboard.up("Shift");
  }
  assert.deepEqual(
    (await debug()).selected.sort((a, b) => a - b),
    ids,
  );
};
const resource = (kind) =>
  page.evaluate(
    (kind) =>
      window.__rts.resources
        .filter(
          (r) =>
            r.kind === kind &&
            r.screenX > 250 &&
            r.screenX < 1050 &&
            r.screenY > 220 &&
            r.screenY < 600,
        )
        .sort((a, b) => Math.hypot(a.x + 5, a.z) - Math.hypot(b.x + 5, b.z))[0],
    kind,
  );
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts?.ready && window.__rts.units.length === 8,
  );
  assert.equal(await page.locator("#guide").isVisible(), false);
  assert.equal(await page.locator("#orders-panel").isVisible(), false);
  assert.equal(
    await page.locator("#selected-building-label").isVisible(),
    false,
  );
  assert.equal(await page.locator("#idle-count").innerText(), "3");
  await page.locator("#cycle-idle").click();
  assert.deepEqual((await debug()).selected, [5]);
  await page.locator("#cycle-idle").click();
  assert.deepEqual((await debug()).selected, [6]);
  assert.equal(await page.locator("#worker-panel").isVisible(), true);
  assert.equal(await page.locator("#orders-panel").isVisible(), false);
  await page.locator("#reset").click();
  await page.waitForTimeout(800);
  const wood = await resource("tree"),
    stone = await resource("rock");
  assert.equal(wood.capacity, 300);
  assert.equal(stone.capacity, 800);
  await page.locator("#pause").click();
  await choose([5]);
  await page.mouse.click(wood.screenX, wood.screenY, { button: "right" });
  await choose([6, 7]);
  await page.mouse.click(stone.screenX, stone.screenY, { button: "right" });
  await page.locator("#pause").click();
  await page.waitForFunction(
    () =>
      window.__rts.workerCounts.wood === 1 &&
      window.__rts.workerCounts.stone === 2,
  );
  assert.equal(await page.locator("#idle-count").innerText(), "0");
  checks.push(
    "hidden startup help, contextual orders, worker counters and cycling",
  );
  await page.waitForFunction(
    () => window.__rts.stock[0] >= 180 && window.__rts.stock[1] >= 100,
    null,
    { timeout: 60000 },
  );
  await page.keyboard.press("F1");
  await page.locator("#worker-stop").click();
  await page.waitForFunction(() => window.__rts.units.every((u) => !u.moving));
  await page.locator("#build-stable").click();
  const pos = await page.evaluate(() => window.__rts.project(-12, 26));
  await page.mouse.click(pos.x, pos.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 4);
  assert.equal(
    await page.locator("#selected-building-label").isVisible(),
    false,
  );
  await page.waitForFunction(
    () => window.__rts.buildings[3].progress === 1,
    null,
    { timeout: 15000 },
  );
  await testHouse(page);
  const b = (await debug()).selectableBuildings.find(
    (b) => b.key === "built:3",
  );
  await page.mouse.click(b.screenX, b.screenY);
  assert.equal((await debug()).selectedBuilding, "built:3");
  assert.equal(await page.locator("#building-name").innerText(), "Stable");
  assert.equal(
    await page.locator("#building-cost").innerText(),
    "120 wood · 60 stone",
  );
  assert.equal(await page.locator("#training-panel").isVisible(), true);
  assert.equal(await page.locator("#orders-panel").isVisible(), false);
  assert.equal(
    await page.locator("#selected-building-label").isVisible(),
    true,
  );
  const before = (await debug()).stock;
  await page.locator("#train-rider").click();
  await page.waitForFunction(() => window.__rts.training[21] === 1);
  await page.locator("#cancel-training").click();
  await page.waitForFunction(() => window.__rts.training[21] === 0);
  assert.deepEqual((await debug()).stock, before);
  await page.locator("#train-rider").click();
  await page.waitForFunction(() => window.__rts.training[21] === 1);
  await page.locator("#pause").click();
  await page.waitForTimeout(700);
  const progress = (await debug()).training[22];
  await page.waitForTimeout(800);
  assert.equal((await debug()).training[22], progress);
  assert.ok(await page.locator("#train-rider").isDisabled());
  await page.locator("#pause").click();
  await page.locator("#train-rider").click();
  await page.screenshot({
    path: "test-results/screenshots/training-queue.png",
  });
  await page.waitForFunction(() => window.__rts.units.length === 10, null, {
    timeout: 15000,
  });
  assert.equal((await debug()).selectedBuilding, "built:3");
  assert.equal(await page.locator("#population").innerText(), "10");
  assert.equal((await debug()).units[8].kind, 2);
  assert.equal((await debug()).units[9].kind, 2);
  checks.push(
    "build stable, recruit mounted units, refund, pause and preserve selection",
  );
  await page.keyboard.press("F2");
  assert.equal((await debug()).selected.length, 7);
  assert.equal(await page.locator("#orders-panel").isVisible(), true);
  assert.equal(await page.locator("#training-panel").isVisible(), false);
  assert.equal(
    await page.locator("#selected-building-label").isVisible(),
    false,
  );
  await choose([8]);
  await page.keyboard.press("Space");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "test-results/screenshots/horse-rider.png" });
  const map = await page.locator("#minimap").boundingBox();
  await page.mouse.click(
    map.x + (61 / 112) * map.width,
    map.y + (40 / 112) * map.height,
  );
  await page.waitForTimeout(750);
  const rider = (await debug()).units[8],
    dest = await page.evaluate(() => window.__rts.project(5, 16));
  await page.mouse.click(dest.x, dest.y, { button: "right" });
  await page.waitForFunction(
    (p) =>
      Math.hypot(window.__rts.units[8].x - p.x, window.__rts.units[8].z - p.z) >
      3,
    rider,
  );
  assert.equal(await page.locator("#orders-panel").isVisible(), true);
  checks.push("riders join army selection and accept movement orders");
  await page.locator("#reset").click();
  await page.waitForFunction(
    () =>
      window.__rts.units.length === 8 && window.__rts.buildings.length === 3,
  );
  assert.equal((await debug()).training.length, 14);
  const tree = await resource("tree");
  await page.keyboard.press("F1");
  await page.mouse.click(tree.screenX, tree.screenY, { button: "right" });
  await page.waitForFunction(
    (id) => window.__rts.resources[id].stage === "partly harvested",
    tree.id,
    { timeout: 60000 },
  );
  await page.screenshot({
    path: "test-results/screenshots/partly-harvested-tree.png",
  });
  await page.waitForFunction(
    (id) => window.__rts.resources[id].stage === "stump",
    tree.id,
    { timeout: 60000 },
  );
  await page.locator("#pause").click();
  await page.screenshot({ path: "test-results/screenshots/tree-stump.png" });
  await page.locator("#pause").click();
  await page.waitForFunction(
    (id) => window.__rts.resources[id].stage === "sapling",
    tree.id,
  );
  await page.screenshot({ path: "test-results/screenshots/tree-sapling.png" });
  await page.waitForFunction(
    (id) => window.__rts.resources[id].stage === "young tree",
    tree.id,
  );
  await page.waitForFunction(
    (id) => window.__rts.resources[id].remaining === 300,
    tree.id,
  );
  checks.push("tree harvest stages, stump, sapling and mature regrowth");
  assert.deepEqual(errors, []);
  assert.deepEqual((await debug()).errors, []);
  await fs.writeFile(
    reportPath("recruitment-validation.json"),
    JSON.stringify(
      { passed: true, clockMultiplier: 6, checks, errors },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ passed: true, checks }, null, 2));
} catch (error) {
  console.error(error);
  console.log(
    JSON.stringify(
      {
        checks,
        state: await page.evaluate(() => ({
          selected: window.__rts.selected,
          building: window.__rts.selectedBuilding,
          stock: window.__rts.stock,
          training: window.__rts.training,
          buildings: window.__rts.buildings,
        })),
        errors,
      },
      null,
      2,
    ),
  );
  await page.screenshot({
    path: "test-results/screenshots/recruitment-failure.png",
  });
  process.exitCode = 1;
} finally {
  await browser.close();
}
