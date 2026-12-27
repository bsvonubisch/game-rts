import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("test-results/screenshots", { recursive: true });
const b = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const [demo, mode] of [
    ["industrial", "gpu"],
    ["rail", "gl"],
  ]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 910 } });
    p.setDefaultTimeout(25000);
    const errors = [];
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=crossroads&demo=" +
        demo +
        "&raids=off&seed=3279527557",
    );
    await p.waitForFunction(() => window.__rts?.ready);
    await p.waitForFunction(
      () =>
        window.__rts.inspectRivalRail().filter((a) => a.length === 2).length ===
        3,
    );
    const result = await p.evaluate(() => window.__rts.inspectRivalRail());
    console.log(demo, await p.evaluate(() => window.__rts.renderer), result);
    assert.equal(new Set(result.map((a) => a[0].paint)).size, 3);
    const { x, z } = result[0].find((t) => t.tank);
    await clickMinimap(p, x, z);
    await p.mouse.move(695, 420);
    await p.mouse.wheel(0, -1200);
    await p.waitForTimeout(1000);
    await p.screenshot({
      path: "test-results/screenshots/rival-rail-" + mode + ".jpg",
      quality: 94,
    });
    await p.waitForFunction(
      (x) =>
        window.__rts
          .inspectRivalRail()[0]
          .some((t) => t.tank && Math.abs(t.x - x) > 5),
      x,
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
    await p.close();
  }
} finally {
  await b.close();
}
