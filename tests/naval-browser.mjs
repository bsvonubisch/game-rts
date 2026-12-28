import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const demo of ["bronze", "rail"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    p.setDefaultTimeout(28000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(String(e));
    });
    if (demo === "rail")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=coast&seed=17&raids=off&fog=off&demo=" +
        demo,
    );
    const shot = async (label) => {
      await p.waitForTimeout(540);
      await p.screenshot({
        path: "test-results/screenshots/navy-" + demo + "-" + label + ".jpg",
        quality: 92,
      });
    };
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length,
    );
    const press = async (id) =>
      p.click('#sea-actions button[data-action="' + id + '"]');
    const state = () => p.evaluate(() => window.__rts.inspectFleet());
    await p.click("#sea-toggle");
    if (!(await state()).some((n, i) => i % 20 === 0 && n === 0))
      await press(0);
    await p.waitForFunction(() => window.__rts.inspectFleet()[0] === 0);
    console.log(
      demo,
      await p.evaluate(() => window.__rts.renderer),
      await state(),
    );
    await press(11);
    await p.mouse.move(725, 450);
    await p.mouse.wheel(0, -930);
    await shot("port");
    if (demo === "bronze") {
      await p.keyboard.press("F2");
      await p.waitForTimeout(200);
      console.log("selected", await p.evaluate(() => window.__rts.selected));
      await press(2);
      await p.waitForFunction(() => window.__rts.inspectFleet()[10] > 0);
      await p.waitForFunction(() => !window.__rts.inspectFleet()[12]);
      const a = await state();
      assert.equal(a[10], 4);
      const goal = await p.evaluate(() => {
        const n = window.__rts.inspectFleet(),
          chart = window.__rts.inspectBeaches();
        let best,
          bestD = Infinity;
        for (let i = 0; i < chart.length; i += 5) {
          const d = Math.hypot(n[2] - chart[i], n[3] + 30 - chart[i + 1]);
          if (
            chart[i + 4] === n[19] &&
            d < bestD &&
            Math.hypot(chart[i] - n[2], chart[i + 1] - n[3]) > 23
          ) {
            bestD = d;
            best = [chart[i], chart[i + 1]];
          }
        }
        return best;
      });
      console.log("Landing at", goal);
      await press(9);
      await press(3);
      await clickMinimap(p, ...goal);
      await p.waitForTimeout(500);
      const pos = await p.evaluate(
        ([x, z]) => window.__rts.projectWorld(x, 0, z),
        goal,
      );
      await p.mouse.move(pos.x, pos.y);
      await p.mouse.click(pos.x, pos.y);
      await p.waitForFunction(() => window.__rts.inspectFleet()[16] > 0);
      await shot("landed");
      await p.waitForFunction(() => !window.__rts.inspectFleet()[13]);
      const b = await state();
      assert.equal(b[10], 0);
      assert.ok(Math.hypot(a[6] - b[6], a[7] - b[7]) < 0.2);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
