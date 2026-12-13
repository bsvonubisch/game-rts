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
    page.on("pageerror", (err) => errors.push(err.message));
    try {
      await page.addInitScript(() => {
        window.watchCues = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          if (args[1] === 0.705 && this.playbackRate.value > 1.7)
            window.watchCues.push("watch");
          if (args[1] === 0 && this.playbackRate.value > 1.13)
            window.watchCues.push("burst");
          return start.apply(this, args);
        };
        // Replay a blocked incoming flight without depending on the random outcome.
        window.Worker = class extends window.Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", ({ data }) => {
              if (window.blocked && data.type === "state" && data.battle)
                data.battle.set([0, 0, 85, 24, 50, 13, -1, 941], 13);
            });
          }
        };
        const buildings = [
          [0, -93, -1],
          [1, -84, -2],
          [36, 36, 6],
        ].map(([kind, x, z]) => ({
          kind,
          x,
          z,
          rotation: kind === 36 ? Math.PI / 2 : 0,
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
            buildings,
          }),
        );
      });
      await page.goto(
        "http://127.0.0.1:4173/?map=plains&seed=0&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(() => window.__rts?.ready);
      await useTool(page, "#dev-load-layout");
      await page.click("#layout-accept", { timeout: 5000 });
      await page.waitForFunction(() => window.__rts.age === 6, null, {
        timeout: 8000,
      });
      await clickMinimap(page, 43, 15);
      await page.mouse.move(720, 580);
      await page.mouse.wheel(0, -460);
      await page.waitForTimeout(800);
      const watch = () =>
        page.evaluate(() => window.__rts.inspectCombat().watches[0]);
      const idle = await watch();
      assert.equal(idle.tracking, false);
      await useTool(page, "#dev-enemy-kind", "18");
      await useTool(page, "#dev-enemy");
      await page.waitForFunction(
        () =>
          window.__rts
            .inspectCombat()
            .watches.some((w) => w.tracking && w.burst),
        null,
        { timeout: 3500 },
      );
      await page.keyboard.press("p");
      await page.waitForTimeout(120);
      const aiming = await watch();
      assert.ok(Math.abs(aiming.yaw - idle.yaw) > 0.15);
      assert.ok(aiming.pitch < 0);
      await page.screenshot({
        style: "body > :not(#battlefield) { visibility: hidden !important }",
        path: "test-results/screenshots/air-watch-" + gl + ".png",
        clip: { x: 190, y: 118, width: 1060, height: 738 },
      });
      await page.keyboard.press("p");
      await page.waitForFunction(
        () =>
          !window.__rts
            .inspectCombat()
            .watches.some((w) => w.tracking || w.burst),
        null,
        { timeout: 6000 },
      );
      assert.ok(await page.evaluate(() => window.watchCues.includes("watch")));
      await page.evaluate(() => {
        window.watchCues = [];
      });
      await page.mouse.wheel(0, 420);
      await page.waitForTimeout(500);
      await page.evaluate(() => (window.blocked = true));
      await page.waitForFunction(
        () => {
          const c = window.__rts.inspectCombat();
          return (
            c.flight.blocks[0]?.firing &&
            c.watches[0].burst &&
            c.flight.blocks[0].height > 10
          );
        },
        null,
        { timeout: 3500 },
      );
      const capture = async (phase) =>
        page.screenshot({
          style: "body > :not(#battlefield) { visibility: hidden !important }",
          path: "test-results/screenshots/blocked-" + phase + "-" + gl + ".png",
          clip: { x: 190, y: 118, width: 1060, height: 738 },
        });
      await capture("fire");
      await page.waitForFunction(
        () => {
          const b = window.__rts.inspectCombat().flight.blocks[0];
          return b && !b.firing && b.height > 10 && b.ringHeight === b.height;
        },
        null,
        { timeout: 3000 },
      );
      await page.waitForTimeout(270);
      await capture("burst");
      await page.waitForFunction(
        () => !window.__rts.inspectCombat().flight.active,
        null,
        { timeout: 5000 },
      );
      assert.equal((await watch()).tracking, false);
      await page.waitForFunction(
        () =>
          window.watchCues.includes("burst") &&
          window.watchCues.includes("watch"),
        null,
        { timeout: 3500 },
      );
      assert.deepEqual(errors, []);
      console.log(
        gl ? "WebGL2" : "WebGPU",
        "tower tracked a drone, flashed, showed a blocked flight bursting in midair and returned to idle",
      );
    } catch (error) {
      console.log(
        errors,
        await page.evaluate(() => [
          window.__rts?.age,
          window.__rts?.camera,
          window.__rts?.inspectCombat().watches,
          document.querySelector("#toast")?.textContent,
        ]),
      );
      throw error;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
