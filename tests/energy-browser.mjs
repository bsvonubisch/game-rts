import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const [demo, mode] of [
    ["industrial", "gpu"],
    ["rail", "gl"],
  ]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.setDefaultTimeout(45000);
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = async (label) =>
      p.screenshot({
        path: "test-results/screenshots/power-" + demo + "-" + label + ".jpg",
        quality: 93,
      });
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=river&seed=17&raids=off&demo=" +
        demo,
    );
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.inspectGrid?.()[13] === 2,
    );
    const energy = () => p.evaluate(() => window.__rts.inspectGrid());
    await p.click("#energy summary");
    await p.waitForSelector("#grid-drill:visible");
    await p.waitForFunction(() =>
      document.querySelector("#grid-pickups").innerText.includes("2 / 2"),
    );
    await shot("panel");
    assert.equal(await p.locator("#grid-spill").isVisible(), false);
    await p.click("#grid-drill");
    await p.mouse.move(710, 455);
    await p.mouse.wheel(0, -1100);
    await p.waitForTimeout(1000);
    await shot("pump");
    await p.waitForTimeout(920);
    await shot("stroke");
    await p.waitForFunction(() => window.__rts.inspectGrid()[10] > 0);
    assert.equal(await p.locator("#grid-spill").isVisible(), false);
    assert.ok(
      await p.evaluate(() => {
        const box = document
          .querySelector("#selection-panel")
          .getBoundingClientRect();
        return ["energy", "dispatch-badge"].every((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return r.right <= box.left || r.bottom <= box.top;
        });
      }),
      "Building panel remains clear of fuel and railway controls",
    );
    const current = await energy();
    console.log(
      demo,
      await p.evaluate(() => window.__rts.renderer),
      current,
      await p.evaluate(() => window.__rts.inspectTankers()),
    );
    assert.equal(current[13], 2);
    if (demo === "rail") assert.equal(current[1], 120);
    await p.click("#energy summary");
    await p.click("#grid-desk");
    await p.waitForSelector("#dispatch[open]");
    await shot("freight");
    await p.click("#dispatch-close");
    await p.setViewportSize({ width: 980, height: 645 });
    await p.click("#energy summary");
    assert.ok(
      await p
        .locator("#energy")
        .evaluate(
          (e) =>
            e.getBoundingClientRect().bottom <= innerHeight + 1 &&
            e.scrollWidth <= e.clientWidth + 1,
        ),
    );
    await shot("compact");
    await p.waitForFunction(() => window.__rts.inspectShipping()[10] === 10);
    if (demo === "industrial") assert.ok((await energy())[11] >= 6);
    assert.deepEqual(errors, []);
    assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
    await p.close();
  }
} finally {
  await browser.close();
}
