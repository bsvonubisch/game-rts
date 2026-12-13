import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    p.setDefaultTimeout(9500);
    if (gl)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(String(e));
    });
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off&demo=rail");
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.units.length > 160,
        null,
        { timeout: 50000 },
      );
      const unit = (id) => p.evaluate((id) => window.__rts.units[id], id);
      async function spawn(k, x, z) {
        await clickMinimap(p, x, z);
        await p.waitForTimeout(500);
        const n = await p.evaluate(() => window.__rts.units.length);
        await useTool(p, "#dev-unit", String(k));
        await useTool(p, "#dev-spawn");
        await p.waitForFunction((n) => window.__rts.units.length > n, n);
        return n;
      }
      const car = await spawn(15, 57, 38);
      const rider = await spawn(3, 50, 38);
      const c = await unit(car),
        u = await unit(rider);
      console.log("Positions", c.x, c.z, u.x, u.z);
      await p.mouse.click(u.screenX, u.screenY);
      await p.mouse.move(c.screenX, c.screenY);
      assert.match(await p.innerText("#resource-hint"), /board/);
      await p.mouse.click(c.screenX, c.screenY, { button: "right" });
      await p.waitForFunction((i) => window.__rts.units[i].aboard, rider);
      assert.match(await p.innerText("#passenger-count"), /1 \/ 4/);
      const badge = p.locator('[data-badge="occupants:' + car + '"]');
      await badge.waitFor({ state: "visible" });
      assert.equal(await badge.innerText(), "1");
      const second = await spawn(19, 66, 38);
      const next = await unit(second),
        target = await unit(car);
      await p.mouse.click(next.screenX, next.screenY);
      await p.mouse.click(target.screenX, target.screenY, { button: "right" });
      await p.waitForFunction(
        () =>
          document.querySelector(".world-badge.occupants")?.textContent === "2",
      );
      assert.equal(await badge.innerText(), "2");
      await p.screenshot({
        path: "test-results/screenshots/transport-" + gl + ".png",
      });
      await p.locator("#passengers button").last().click();
      await p.waitForFunction(
        () =>
          document.querySelector(".world-badge.occupants")?.textContent === "1",
      );
      assert.equal(await badge.innerText(), "1");
      await p.click("#unload-at");
      const goal = await p.evaluate(() => window.__rts.project(58, 50));
      await p.mouse.click(goal.x, goal.y);
      await p.waitForFunction((i) => window.__rts.units[i].unloading, car);
      await p.waitForFunction((i) => !window.__rts.units[i].aboard, rider);
      await badge.waitFor({ state: "detached" });
      const landed = await unit(rider);
      assert.equal(landed.carrier, -1);
      assert.ok(landed.z > 45);
      assert.match(await p.innerText("#passenger-count"), /0 \/ 4/);
      assert.deepEqual(errors, []);
      console.log(
        "Board, transport and unload passed",
        gl ? "WebGL" : "WebGPU",
      );
    } catch (e) {
      await p.screenshot({
        path: "test-results/screenshots/transport-fail.png",
      });
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
