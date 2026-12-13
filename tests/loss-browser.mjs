import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import { useTool } from "./support/toolbar.mjs";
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
      await page.addInitScript(() => {
        const buildings = [
          [0, -93, -1],
          [1, -84, -2],
          [0, 38, 7],
          [0, -67, 6],
          [0, -58, 6],
        ].map(([kind, x, z]) => ({
          kind,
          x,
          z,
          rotation: 0,
          progress: 1,
          health: 1,
        }));
        localStorage.setItem(
          "first-dawn.layout.v1",
          JSON.stringify({
            version: 2,
            seed: 0,
            map: "plains",
            age: 6,
            technologies: 2 ** 39 - 1,
            buildings,
          }),
        );
        // Replay losses only in the copied render state. Never change the simulation.
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", ({ data }) => {
              if (data.type !== "state" || !window.showLoss) return;
              for (const id of window.showLoss) data.combat[id * 4] = 0;
              data.health[4] = 0;
              data.buildings[11] = -1;
            });
          }
        };
      });
      await page.goto(
        "http://127.0.0.1:4173/?map=plains&seed=0&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(() => window.__rts?.ready);
      await useTool(page, "#dev-load-layout");
      await page.click("#layout-accept");
      await page.waitForFunction(() => window.__rts.age === 6);
      for (const [kind, x] of [
        [4, 30],
        [16, 47],
      ]) {
        await clickMinimap(page, x, 13);
        await page.mouse.move(720, 550);
        await page.waitForTimeout(380);
        await useTool(page, "#dev-unit", String(kind));
        await useTool(page, "#dev-spawn");
        await page.waitForFunction(
          (k) => window.__rts.units.some((u) => u.kind === k && u.x > 18),
          kind,
        );
      }
      await clickMinimap(page, 38, 11);
      await page.mouse.move(720, 620);
      await page.mouse.wheel(0, -635);
      await page.waitForTimeout(650);
      await page.evaluate(
        () =>
          (window.showLoss = window.__rts.units.flatMap((u, id) =>
            u.x > 18 && (u.kind === 4 || u.kind === 16) ? [id] : [],
          )),
      );
      await page.waitForFunction(
        () => window.__rts.inspectCombat().visuals.vehicleBursts.length > 0,
      );
      await page.waitForTimeout(250);
      await page.keyboard.press("p");
      await page.waitForTimeout(150);
      const state = () =>
        page.evaluate(() => window.__rts.inspectCombat().visuals);
      const burst = await state();
      assert.equal(burst.droneBursts.length, 0);
      assert.equal(burst.vehicleBursts.length, 1);
      assert.deepEqual(burst.aftermath, { buildings: 1, marks: 1 });
      const capture = async (name) =>
        page.screenshot({
          path: "test-results/screenshots/loss-" + name + "-" + gl + ".png",
          clip: { x: 150, y: 125, width: 1160, height: 650 },
        });
      await capture("start");
      assert.equal(
        (await state()).vehicleBursts[0].age,
        burst.vehicleBursts[0].age,
      );
      await page.keyboard.press("p");
      await page.waitForTimeout(1100);
      await capture("settled");
      await page.waitForFunction(() => {
        const v = window.__rts.inspectCombat().visuals;
        return (
          v.falling === 0 &&
          !v.vehicleBursts.length &&
          !v.aftermath.buildings &&
          !v.aftermath.marks
        );
      });
      assert.deepEqual(errors, []);
      console.log(
        gl ? "GL" : "GPU",
        "vehicle burst, ground mark, rubble, pause and cleanup passed",
      );
    } catch (e) {
      console.log(
        errors,
        await page.evaluate(() => [
          window.__rts?.age,
          window.showLoss,
          window.__rts?.inspectCombat().visuals,
        ]),
      );
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
