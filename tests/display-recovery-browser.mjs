import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    page.on("pageerror", (err) => {
      errors.push(err.message);
      console.log(String(err));
    });
    page.setDefaultTimeout(20000);
    try {
      await page.goto(
        "http://127.0.0.1:4173/?seed=0&map=river&fog=off&demo=rail&raids=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(() => window.__rts?.units.length > 170);
      await page.click("#pause");
      await page.keyboard.press("F1");
      await page.waitForFunction(() => window.__rts.selected.length > 2);
      await page.mouse.move(730, 525);
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(4200);
      const inspect = () =>
        page.evaluate(() => {
          const g = window.__rts;
          return {
            age: g.age,
            stock: g.stock,
            units: g.units.map((u) => [u.kind, u.x, u.z, u.hp, u.inTower]),
            buildings: g.buildings,
            selected: g.selected,
            camera: g.camera,
          };
        });
      const before = await inspect();
      const renderer = await page.evaluate(() => window.__rts.renderer);
      assert.equal(renderer, gl ? "WebGL2" : "WebGPU");
      assert.deepEqual(
        await page.evaluate(() => window.__rts.displayRestores),
        [],
      );
      if (gl) await useTool(page, "#restore-view");
      else {
        // Drop GPU submissions with the page, HUD and worker still alive.
        await page.evaluate(() => {
          GPUQueue.prototype.submit = () => {};
        });
      }
      await page.waitForFunction(
        () =>
          window.__rts.displayRestores.length > 0 &&
          window.__rts.renderer === "WebGL2",
      );
      await page.waitForTimeout(4700);
      // Check the restored pixels as well as the HUD and diagnostic counters.
      assert.ok(
        await page.evaluate(async () => {
          const bitmap = await new Promise((resolve) =>
            requestAnimationFrame(() =>
              resolve(
                createImageBitmap(document.querySelector("#battlefield"), {
                  resizeWidth: 16,
                  resizeHeight: 16,
                }),
              ),
            ),
          );
          const ctx = document.createElement("canvas").getContext("2d");
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();
          return (
            new Set(new Uint32Array(ctx.getImageData(0, 0, 16, 16).data.buffer))
              .size > 10
          );
        }),
      );
      await page.screenshot({
        path: "test-results/screenshots/recovered-" + renderer + ".png",
        clip: { x: 390, y: 200, width: 620, height: 460 },
      });
      assert.deepEqual(await inspect(), before);
      const restores = await page.evaluate(() => window.__rts.displayRestores);
      assert.equal(restores.length, 1);
      console.log(
        renderer,
        restores,
        before.units.length,
        "units",
        before.buildings.length,
        "buildings",
      );
      await page.mouse.click(711, 590);
      await page.mouse.wheel(0, 200);
      await page.waitForFunction(
        (radius) => window.__rts.camera.radius > radius,
        before.camera.radius,
      );
      await page.click("#pause");
      await page.waitForFunction(
        () => document.querySelector("#paused-banner").hidden,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
