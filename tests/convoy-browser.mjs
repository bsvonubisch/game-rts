import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const demo of ["industrial", "rail"]) {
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
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<5;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=coast&seed=17&raids=off&fog=off&demo=" +
        demo,
    );
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.inspectFleet().length,
    );
    const press = async (id) =>
      p.click('#sea-actions button[data-action="' + id + '"]');
    const shot = async (label) => {
      await p.waitForTimeout(380);
      await p.screenshot({
        path: "test-results/screenshots/convoy-" + demo + "-" + label + ".jpg",
        quality: 92,
      });
    };
    console.log(demo, await p.evaluate(() => window.__rts.inspectFleet()));
    await p.click("#dispatch-badge");
    await p.click("#dispatch-sea");
    if (await p.isVisible('[data-action="10"]')) await press(10);
    await press(31);
    await p.waitForFunction(
      () => {
        const n = window.__rts.inspectFleet();
        return n.some((v, i) => i % 20 === 0 && v === 4 && n[i + 16] > 0);
      },
      null,
      { timeout: 46000 },
    );
    await shot("delivery");
    await press(14);
    await p.waitForFunction(
      () =>
        document.querySelector("#sea-stats")?.textContent.includes("In port"),
      null,
      { timeout: 45000 },
    );
    await press(14);
    await press(32);
    await shot("pickup");
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
