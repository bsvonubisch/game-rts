import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
await mkdir("test-results/screenshots", { recursive: true });
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<6;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    const shot = async (label) => {
      await p.waitForTimeout(260);
      await p.screenshot({
        path: "test-results/screenshots/rival-" + label + "-" + mode + ".png",
      });
    };
    try {
      await p.goto("http://127.0.0.1:4173/");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.click("#rival-focus", { timeout: 8000 });
      await p
        .locator("#rival-report")
        .waitFor({ state: "visible", timeout: 5000 });
      const read = () => p.evaluate(() => window.__rts.inspectCombat());
      await p.waitForFunction(() => {
        const t = window.__rts.inspectCombat().rival;
        return t[1] > 0 && t[2] > 0;
      });
      assert.equal((await read()).rival[3], 3);
      await shot("gathering");
      await p.waitForFunction(
        () =>
          document
            .querySelector("#rival-task")
            .textContent.startsWith("Training "),
        null,
        { timeout: 25000 },
      );
      await p.click("#pause");
      await shot("training");
      const training = await read();
      assert.equal(training.rival[5], 0);
      assert.ok(await p.isVisible("#rival-progress"));
      await p.waitForTimeout(300);
      assert.deepEqual((await read()).rival, training.rival);
      await p.click("#pause");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival[4] === 1,
      );
      const ready = await read();
      assert.ok(ready.enemyInfo.includes(10) && ready.enemyInfo.includes(11));
      const recruit = ready.rival.findIndex(
        (v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 14,
      );
      assert.ok(recruit >= 7);
      const id = (recruit - 7) / 4;
      assert.ok(ready.enemies[id * 8] > 45);
      await shot("ready");
      await p.waitForFunction(
        (id) => {
          const c = window.__rts.inspectCombat();
          return c.rival[6] === 1 && c.enemies[id * 8] < 27;
        },
        id,
        { timeout: 30000 },
      );
      const after = await read();
      assert.equal(after.rival[recruit], 0);
      assert.equal(after.enemyInfo[id * 3], 0);
      await p.click("#dev-raids");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival[0] === 2,
      );
      assert.deepEqual(errors, []);
      console.log(
        "Enemy gathering, training, pause, mustering and first crossing passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          hint: document.querySelector("#rival-task")?.textContent,
          t: window.__rts?.inspectCombat().rival,
          errors: window.__rts?.errors,
        })),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
