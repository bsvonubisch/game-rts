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
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    await p.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off&seed=0&fog=off",
      {
        waitUntil: "networkidle",
      },
    );
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.buildings.length === 3,
    );
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(600);
    };
    const x = await p.evaluate(
      () => window.__rts.buildings.find((b) => b.kind === 3).x,
    );
    for (let age = 0; age < 3; age++) {
      if (age) await p.locator("#dev-advance").click();
      await pan(x, 13);
      const point = await p.evaluate(() => {
        const b = window.__rts.buildings.find((b) => b.kind === 3);
        return window.__rts.selectableBuildings.find(
          (p) => p.key === "built:" + b.id,
        );
      });
      await p.mouse.click(point.screenX, point.screenY);
      await p.waitForFunction(
        () => window.__rts.selectedBuilding === "built:2",
      );
      assert.equal(
        await p.locator("#building-name").innerText(),
        ["Earthen causeway", "Timber bridge", "Stone bridge"][age],
      );
      assert.match(
        await p.locator("#building-health").innerText(),
        /400 \/ 400/,
      );
      await p.waitForFunction(() => window.__rts.inspectFootprint().visible);
      assert.equal(await p.locator("#demolish-building").isDisabled(), false);
    }
    await p.screenshot({
      path: `test-results/screenshots/selectable-bridge-${fallback ? "webgl" : "webgpu"}.png`,
    });
    await p.locator("#demolish-building").click();
    await p.waitForFunction(
      () => !window.__rts.buildings.some((b) => b.kind === 3),
    );
    assert.equal(await p.locator("#selection-panel").isVisible(), false);
    const empty = await p.evaluate((x) => window.__rts.project(x, 13), x);
    await p.mouse.click(empty.x, empty.y);
    assert.equal(await p.evaluate(() => window.__rts.selectedBuilding), null);
    await p.locator("#reset").click();
    await p.click("#layout-accept");
    await p.waitForFunction(() =>
      window.__rts.buildings.some((b) => b.kind === 3),
    );
    // Put workers on the near bank; the ranged raider must find a clear route to them.
    await pan(23, 0);
    await p.locator("#battlefield").focus();
    await p.keyboard.press("F1");
    const target = await p.evaluate(() => window.__rts.project(23, 0));
    await p.mouse.click(target.x, target.y, { button: "right" });
    await p.waitForFunction(
      () =>
        window.__rts.units
          .filter((u) => u.kind === 1)
          .every((u) => u.x > 20 && !u.moving),
      null,
      { timeout: 15000 },
    );
    await useTool(p, "#dev-enemy-kind", "3");
    await useTool(p, "#dev-enemy");
    await p.waitForFunction(
      () => {
        const e = window.__rts.inspectCombat().enemies;
        return e.some((v, i) => i % 8 === 0 && v < 27 && e[i + 3] > 0);
      },
      null,
      { timeout: 20000 },
    );
    await p.waitForFunction(
      () =>
        window.__rts
          .inspectCombat()
          .enemies.some((v, i) => i % 8 === 6 && v > 0),
      null,
      { timeout: 20000 },
    );
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      passed: true,
      checks: [
        "starting bridge selection and stats in every age",
        "footprint highlight",
        "demolition removes bridge and selection",
        "reset restores bridge",
        "ranged raider crosses to near-bank workers",
      ],
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("bridge-lifecycle-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
