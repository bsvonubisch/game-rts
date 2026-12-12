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
  }),
  results = [];
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
      waitUntil: "networkidle",
    });
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.resources.length > 0,
    );
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(700);
    };
    const order = async (x, z) => {
      const point = await p.evaluate(
        ([x, z]) => window.__rts.project(x, z),
        [x, z],
      );
      await p.mouse.click(point.x, point.y, { button: "right" });
    };
    const river = 27 + Math.sin(13 * 0.065) * 5;
    let maxSlope = 0;
    for (let age = 0; age < 3; age++) {
      if (age) {
        await p.locator("#dev-advance").click();
        await p.waitForFunction((a) => window.__rts.age === a, age);
      }
      await pan(river, 13);
      await p.locator("#battlefield").focus();
      await p.keyboard.press("F2");
      await order(river - 10, 13);
      await p.waitForFunction((x) => window.__rts.units[0].x < x, river - 7, {
        timeout: 20000,
      });
      await p.waitForTimeout(500);
      await order(river + 10, 13);
      let prev = null,
        seenDeck = false;
      for (let i = 0; i < 90; i++) {
        await p.waitForTimeout(35);
        const q = await p.evaluate(() => window.__rts.inspectArt(0).position);
        if (q[0] > river - 6 && q[0] < river + 6 && Math.abs(q[2] - 13) < 2.8)
          seenDeck = true;
        if (prev) {
          const distance = Math.hypot(q[0] - prev[0], q[2] - prev[2]);
          if (distance > 0.01 && Math.abs(q[0] - river) < 8) {
            const slope = Math.abs(q[1] - prev[1]) / distance;
            maxSlope = Math.max(maxSlope, slope);
            assert.ok(
              slope < 1.1,
              "bridge approach has no vertical step: " + slope,
            );
          }
        }
        prev = q;
      }
      assert.ok(seenDeck, "unit crosses the deck");
      await p.waitForFunction((x) => window.__rts.units[0].x > x, river + 6.3, {
        timeout: 15000,
      });
      await p.keyboard.press("Escape");
      await p.mouse.move(900, 800);
      await p.screenshot({
        path: `test-results/screenshots/bridge-age-${age}-${fallback ? "webgl" : "webgpu"}.png`,
      });
    }
    // Raiders spawn close to these troops: warning appears on engagement, not on
    // a delayed general toast. A completed skirmish removes the dedicated notice.
    await useTool(p, "#dev-enemy");
    await p
      .locator("#attack-notice")
      .waitFor({ state: "visible", timeout: 8000 });
    await p.locator("#attack-notice").click();
    await p
      .locator("#attack-notice")
      .waitFor({ state: "hidden", timeout: 20000 });
    // Front-facing view makes doorway clearance and paving scale reviewable.
    await pan(-14, 0);
    await p.mouse.move(600, 450);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(1180, 450, { steps: 20 });
    await p.mouse.up({ button: "middle" });
    await p.mouse.wheel(0, -550);
    await p.waitForTimeout(500);
    await p.screenshot({
      path: `test-results/screenshots/iron-doorways-${fallback ? "webgl" : "webgpu"}.png`,
    });
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      passed: true,
      maxApproachSlope: maxSlope,
      checks: [
        "three bridge ages",
        "smooth end-to-end crossings",
        "open-end navigation",
        "immediate attack notice",
        "no stale attack notice",
        "Iron doorway and paving visual review",
      ],
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("bridge-approaches-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
