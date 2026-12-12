import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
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
  await p.goto("http://127.0.0.1:4173/?raids=off");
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
  await useTool(p, "#dev-enemy");
  const b = await p.locator("#minimap").boundingBox();
  await p.mouse.click(...minimapPoint(b, 43, 13));
  await p.waitForTimeout(800);
  const enemy = await p.evaluate(() => {
    const e = window.__rts.inspectCombat().enemies;
    return window.__rts.projectWorld(e[0], 1.3, e[1]);
  });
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
