import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import "./support/output.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 940 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(11000);
    try {
      // Only change the displayed inventory, leaving the real economy running.
      await page.addInitScript(() => {
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", ({ data }) => {
              if (data.type !== "state" || !window.low) return;
              data.stock[3] = 9;
              data.stock[5] = 9;
              data.stock[7] = 0;
              for (let i = 0; i < data.buildings.length / 4; i++) {
                if (data.buildings[i * 4] === 28)
                  data.workplaces[i * 10 + 9] = 8;
              }
            });
          }
        };
      });
      await page.goto(
        (process.env.BASE_URL || "http://127.0.0.1:4173/") +
          "?map=river&seed=0&demo=rail&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(() => window.__rts?.units.length > 100, null, {
        timeout: 50000,
      });
      await clickMinimap(page, -93, 10);
      await page.waitForTimeout(800);
      assert.equal(await page.locator(".world-badge.shortage").count(), 0);
      await page.evaluate(() => (window.low = true));
      for (const name of ["sulfur", "iron", "coal"]) {
        await page.waitForSelector(
          '.world-badge.shortage[aria-label="Needs ' + name + '"]',
          { state: name === "coal" ? "attached" : "visible" },
        );
      }
      const mill = await page.evaluate(() =>
        window.__rts.buildings.find((b) => b.kind === 17),
      );
      assert.equal(
        await page
          .locator('.shortage[data-building="' + mill.id + '"]')
          .innerText(),
        "Needs sulfur",
      );
      await page.screenshot({
        path: "test-results/screenshots/shortage-" + gl + ".png",
      });
      await page.evaluate(() => (window.low = false));
      await page.waitForSelector(".shortage", { state: "detached" });
      assert.deepEqual(errors, []);
      console.log(
        "Low stocks and automatic recovery passed",
        gl ? "WebGL" : "WebGPU",
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
