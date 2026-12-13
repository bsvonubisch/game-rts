import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { browserExecutable } from "./support/browser.mjs";
import { testHouse } from "./browser-helpers.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
try {
  await p.route("**/sim.worker.js*", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      response: r,
      body:
        "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
        (await r.text()),
    });
  });
  await p.goto("http://127.0.0.1:4173/?seed=17&raids=off");
  await p.waitForFunction(() => window.__rts?.ready);
  assert.equal(await p.locator("#activity-log").isVisible(), false);
  assert.equal(await p.locator("#activity-unread").isVisible(), false);
  for (const resource of ["wood", "stone", "bronze", "iron"]) {
    await useTool(p, "#dev-" + resource);
    await useTool(p, "#dev-" + resource);
    await p.waitForFunction(
      (id) => document.getElementById(id + "-count").textContent === "1,000",
      resource,
    );
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  assert.ok(
    await p
      .locator(".topbar")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await p.screenshot({
    path: "test-results/screenshots/topbar-number-separators.png",
  });
  await p.setViewportSize({ width: 1440, height: 960 });
  await testHouse(p);
  await p.locator("#activity-toggle").click();
  assert.match(
    await p.locator("#activity-entries").innerText(),
    /Hut constructed/,
  );
  assert.equal(await p.locator("#activity-unread").isVisible(), false);
  await p.locator("#activity-close").click();
  await p.locator("#dev-unit").selectOption("0");
  await p.locator("#dev-spawn").click();
  await p.waitForFunction(
    () => document.querySelector("#activity-unread").textContent === "1",
  );
  await p.locator("#activity-toggle").click();
  assert.match(
    await p.locator("#activity-entries").innerText(),
    /Warrior created/,
  );
  await p.screenshot({ path: "test-results/screenshots/activity-log.png" });
  await p.locator("#activity-close").click();
  // The rival owns the first enemy slots. Wait for the spawned raider
  // itself to enter the bridge's line of sight before testing its cursor.
  const index = await p.evaluate(
    () => window.__rts.inspectCombat().enemies.length,
  );
  await useTool(p, "#dev-enemy");
  await p.waitForFunction(
    (i) => window.__rts.inspectCombat().enemies[i + 3] > 0,
    index,
  );
  await p.click("#pause");
  await p.waitForSelector("#paused-banner:visible");
  const [x, z] = await p.evaluate(
    (i) => window.__rts.inspectCombat().enemies.slice(i),
    index,
  );
  await clickMinimap(p, x, z);
  await p.waitForTimeout(350);
  const enemy = await p.evaluate(
    ([x, z]) => window.__rts.projectWorld(x, 1.3, z),
    [x, z],
  );
  await p.mouse.move(enemy.x, enemy.y);
  await p.waitForFunction(() =>
    document.querySelector("#battlefield").classList.contains("attack-cursor"),
  );
  await p.mouse.move(350, 800);
  await p.waitForFunction(
    () =>
      !document
        .querySelector("#battlefield")
        .classList.contains("attack-cursor"),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Activity log, unread count, grouped numbers, compact top bar and enemy cursor passed.",
  );
} finally {
  await browser.close();
}
