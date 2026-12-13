import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
    await p.waitForFunction(() => window.__rts?.ready);
    for (let age = 0; age < 7; age++) {
      if (age) await useTool(p, "#dev-advance");
      await p.waitForFunction((a) => window.__rts.age === a, age);
      const [rider, archer] = await p.evaluate(() =>
        [4, 2].map((id) => window.__rts.inspectArt(id)),
      );
      assert.equal(
        rider.wheels.length,
        age === 1 ? 2 : age === 6 ? 4 : 0,
        "rider in age " + age,
      );
      assert.equal(
        rider.models.some((m) => m.includes("Scout car")),
        age === 6,
      );
      assert.equal(
        rider.models.some((m) => m.includes("horse drawn chariot")),
        age === 1,
      );
      assert.equal(
        archer.models.some((m) => m.includes("sculpted bow arm")),
        age <= 2,
      );
      assert.equal(
        archer.models.some((m) => m.includes("crossbow")),
        age === 3,
      );
    }
    assert.deepEqual(errors, []);
    console.log(mode, "all mounted and ranged conversions passed");
    await p.close();
  }
} finally {
  await browser.close();
}
