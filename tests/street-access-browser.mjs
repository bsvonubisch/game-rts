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
      viewport: { width: 1440, height: 810 },
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    try {
      await page.goto(
        "http://127.0.0.1:4173/?map=river&seed=0&raids=off&fog=off&demo=rail&match=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(
        () => window.__rts?.ready && window.__rts.inspectRoads().rivalCells > 0,
      );
      const before = await page.evaluate(() => window.__rts.inspectRoads());
      assert.equal(before.rivalAge, 0);
      assert.equal(before.bridgeEnds.length, 2);
      assert.ok(before.bridgeEnds.every((e) => !e.landing));
      const [left, right] = before.bridgeEnds;
      await clickMinimap(page, (left.x + right.x) / 2, left.z + 2);
      await page.mouse.move(712, 408);
      await page.mouse.wheel(0, -510);
      const shot = async (label) => {
        await page.waitForTimeout(900);
        await page.screenshot({
          path: "test-results/screenshots/streets-" + label + "-" + gl + ".png",
          clip: { x: 0, y: 104, width: 1440, height: 514 },
          style: "body > :not(#battlefield) {visibility:hidden!important;}",
        });
      };
      await shot("two-ages");
      await useTool(page, "#dev-match-rival");
      await page.waitForFunction(() => {
        const r = window.__rts.inspectRoads();
        return r.rivalAge === 6 && r.rivalCells > 90;
      });
      await shot("bridge");
      await clickMinimap(page, 77, 13);
      await page.mouse.move(712, 408);
      await shot("gate");
      await clickMinimap(page, 92, -34);
      await page.mouse.move(716, 402);
      await page.mouse.wheel(0, 800);
      await shot("outer");
      await page.mouse.wheel(0, -800);
      const hub = await page.evaluate(() => {
        const c = window.__rts.inspectCombat();
        const i = c.enemies.findIndex(
          (v, i) =>
            i % 8 === 3 && v > 0 && c.enemyInfo[Math.floor(i / 8) * 3] === 8,
        );
        return [c.enemies[i - 3], c.enemies[i - 2]];
      });
      await clickMinimap(page, hub[0] - 15, hub[1]);
      await page.mouse.move(716, 402);
      await page.mouse.wheel(0, 590);
      await shot("rival");
      assert.deepEqual(errors, []);
      const stats = await page.evaluate(() => window.__rts.inspectRoads());
      assert.deepEqual(stats.bridgeEnds, before.bridgeEnds);
      assert.ok(
        stats.rivalGates.some((g) => g.z < 0 && g.through),
        JSON.stringify(stats.rivalGates),
      );
      console.log(
        gl ? "GL" : "GPU",
        before.rivalCells,
        stats.rivalCells,
        "rival street cells, two connected ramps",
        stats.texturePaintMs,
        "ms paint",
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
