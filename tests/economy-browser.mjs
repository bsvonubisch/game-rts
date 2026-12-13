import { useTool } from "./support/toolbar.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
  args: ["--enable-webgl", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
const results = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  await page.route("**/sim.worker.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<6;i++)cb()},ms);\n" +
        (await response.text()),
    });
  });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts?.ready && window.__rts.units.length === 8,
  );
  if (await page.locator("#begin").isVisible())
    await page.locator("#begin").click();
  await page.keyboard.press("F1");
  assert.equal(await page.evaluate(() => window.__rts.selected.length), 3);
  assert.ok(await page.locator("#build-hut").isDisabled());
  results.push("three separate workers and unaffordable building controls");
  const choose = async (ids) => {
    await page.keyboard.press("Escape");
    for (let i = 0; i < ids.length; i++) {
      const u = await page.evaluate((id) => window.__rts.units[id], ids[i]);
      if (i) await page.keyboard.down("Shift");
      await page.mouse.click(u.screenX, u.screenY);
      if (i) await page.keyboard.up("Shift");
    }
    assert.deepEqual(
      (await page.evaluate(() => window.__rts.selected)).sort((a, b) => a - b),
      ids,
    );
  };
  const node = async (kind) =>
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
          .sort(
            (a, b) => Math.hypot(a.x + 5, a.z) - Math.hypot(b.x + 5, b.z),
          )[0],
      kind,
    );
  const wood = await node("tree"),
    stone = await node("rock");
  assert.ok(wood && stone);
  await choose([0]);
  await page.mouse.click(wood.screenX, wood.screenY, { button: "right" });
  await page.waitForTimeout(500);
  assert.match(await page.locator("#toast").innerText(), /Only workers/);
  results.push("combat units cannot gather");
  await choose([5]);
  await page.mouse.click(wood.screenX, wood.screenY, { button: "right" });
  await choose([6, 7]);
  await page.mouse.click(stone.screenX, stone.screenY, { button: "right" });
  await page.waitForFunction(
    () => window.__rts.stock[0] >= 100 && window.__rts.stock[1] >= 50,
    null,
    { timeout: 60000 },
  );
  results.push("wood and stone harvested and delivered automatically");
  console.log("Gathering passed. Building a storehouse.");
  await page.keyboard.press("F1");
  await page.locator("#worker-stop").click();
  await page.waitForFunction(() => window.__rts.units.every((u) => !u.moving));
  const before = await page.evaluate(() => window.__rts.stock);
  await useTool(page, "#build-storehouse");
  const blocked = await page.evaluate(() => window.__rts.project(-9, 0));
  await page.mouse.move(blocked.x, blocked.y);
  await page.mouse.click(blocked.x, blocked.y);
  assert.equal(await page.evaluate(() => window.__rts.buildings.length), 3);
  assert.deepEqual(await page.evaluate(() => window.__rts.stock), before);
  results.push("invalid placement spends no resources");
  const target = await page.evaluate(() => window.__rts.project(-12, 26));
  await page.mouse.move(target.x, target.y);
  await page.screenshot({
    path: "test-results/screenshots/building-preview.png",
  });
  await page.mouse.click(target.x, target.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 4, null, {
    timeout: 5000,
  });
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => window.__rts.stock);
  assert.ok(Math.abs(after[0] - (before[0] - 60)) < 0.05);
  assert.ok(Math.abs(after[1] - (before[1] - 30)) < 0.05);
  results.push("storehouse spends 60 wood and 30 stone exactly once");
  await page.waitForFunction(
    () => window.__rts.buildings[3].progress > 0,
    null,
    { timeout: 15000 },
  );
  await page.locator("#pause").click();
  await page.waitForTimeout(700);
  // Selecting a foundation must not cancel the workers already constructing it.
  const foundation = await page.evaluate(() => window.__rts.project(-12, 26));
  await page.mouse.click(foundation.x, foundation.y);
  assert.equal(
    await page.evaluate(() => window.__rts.selectedBuilding),
    "built:3",
  );
  assert.equal(await page.locator("#building-name").innerText(), "Storehouse");
  assert.equal(await page.locator("#building-status").innerText(), "Paused");
  assert.equal(
    await page.locator("#building-cost").innerText(),
    "60 wood · 30 stone",
  );
  assert.match(
    await page.locator("#building-builders").innerText(),
    /building/,
  );
  const progress = await page.evaluate(
    () => window.__rts.buildings[3].progress,
  );
  await page.waitForTimeout(800);
  assert.equal(
    await page.evaluate(() => window.__rts.buildings[3].progress),
    progress,
  );
  await page.locator("#pause").click();
  await page.waitForFunction(
    () => window.__rts.buildings[3].progress === 1,
    null,
    { timeout: 30000 },
  );
  await page.waitForFunction(
    () => document.getElementById("building-status").textContent === "Complete",
  );
  assert.equal(
    await page.locator("#building-progress").getAttribute("aria-valuenow"),
    "100",
  );
  assert.equal(
    await page.evaluate(() => window.__rts.selectedBuilding),
    "built:3",
  );
  assert.equal(
    await page.locator("#building-stored-wood").innerText(),
    String(
      Math.floor((await page.evaluate(() => window.__rts.stock[0])) + 0.001),
    ),
  );
  await page.screenshot({
    path: "test-results/screenshots/storehouse-stats.png",
  });
  results.push(
    "selected foundation stats update through pause and completion without interrupting builders",
  );
  await page.keyboard.press("F1");
  results.push("visible worker construction and pause");
  await useTool(page, "#build-hut");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#placement-banner").isVisible(), false);
  assert.equal(await page.evaluate(() => window.__rts.buildings.length), 4);
  results.push("cancel placement keeps resources");
  await useTool(page, "#build-hut");
  const hut = await page.evaluate(() => window.__rts.project(14, 3));
  await page.mouse.move(hut.x, hut.y);
  await page.mouse.click(hut.x, hut.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 5, null, {
    timeout: 5000,
  });
  await page.waitForFunction(
    () => window.__rts.buildings[4].progress === 1,
    null,
    { timeout: 30000 },
  );
  results.push("hut constructed with gathered resources");
  const builtHut = await page.evaluate(() =>
    window.__rts.selectableBuildings.find((b) => b.key === "built:4"),
  );
  await page.mouse.click(builtHut.screenX, builtHut.screenY);
  assert.equal(
    await page.evaluate(() => window.__rts.selectedBuilding),
    "built:4",
  );
  assert.equal(await page.locator("#building-name").innerText(), "Hut");
  assert.equal(
    await page.locator("#building-cost").innerText(),
    "40 wood · 20 stone",
  );
  assert.equal(await page.locator("#building-storage").isVisible(), false);
  results.push("completed hut selection shows its own stats");
  await page.screenshot({ path: "test-results/screenshots/settlement.png" });
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
  console.log(JSON.stringify({ passed: true, results, errors }, null, 2));
  await fs.writeFile(
    reportPath("economy-validation.json"),
    JSON.stringify({ passed: true, results, errors }, null, 2),
  );
} catch (error) {
  console.error(error);
  console.log(
    JSON.stringify(
      {
        results,
        stock: await page.evaluate(() => window.__rts.stock),
        buildings: await page.evaluate(() => window.__rts.buildings),
        workers: await page.evaluate(() =>
          window.__rts.units.filter((u) => u.kind === 1),
        ),
        toast: await page.locator("#toast").innerText(),
        errors,
      },
      null,
      2,
    ),
  );
  await page.screenshot({
    path: "test-results/screenshots/economy-failure.png",
  });
  process.exitCode = 1;
} finally {
  await browser.close();
}
