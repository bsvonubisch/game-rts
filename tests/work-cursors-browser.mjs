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
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(11000);
    try {
      // Supply an unfinished and a damaged hut in the renderer's copy.
      await page.addInitScript(() => {
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", ({ data }) => {
              if (data.type !== "state" || !window.hutTask) return;
              data.buildings[3] = window.hutTask === "build" ? 0.75 : 1;
              data.health[0] = 100;
            });
          }
        };
      });
      const base = process.env.BASE_URL || "http://127.0.0.1:4173/";
      await page.goto(
        base +
          "?map=river&seed=0&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(() => window.__rts?.units.length === 8, null, {
        timeout: 35000,
      });
      const cursor = () =>
        page
          .locator("#battlefield")
          .evaluate((e) => getComputedStyle(e).cursor);
      const hint = () => page.innerText("#resource-hint");
      const tools = new Set();
      const tool = async () => {
        const icon = await cursor();
        assert.match(icon, /data:image\/svg\+xml/);
        tools.add(icon);
      };
      await page.keyboard.press("F1");
      for (const [kind, text] of [
        ["tree", "cut wood"],
        ["rock", "to mine"],
        ["bronze", "Requires the Bronze Age"],
      ]) {
        const target = await page.evaluate(
          (kind) =>
            window.__rts.resources
              .filter((r) => r.kind === kind)
              .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0],
          kind,
        );
        await clickMinimap(page, target.x, target.z);
        await page.waitForFunction(
          (id) => Math.abs(window.__rts.resources[id].screenX - 720) < 20,
          target.id,
        );
        const point = await page.evaluate(
          (id) => window.__rts.resources[id],
          target.id,
        );
        await page.mouse.move(point.screenX, point.screenY);
        assert.ok((await hint()).includes(text), await hint());
        if (kind === "bronze") {
          assert.equal(await cursor(), "not-allowed");
          assert.doesNotMatch(await hint(), /Right-click/);
        } else await tool();
      }
      await page.keyboard.press("Escape");
      assert.notEqual(await cursor(), "not-allowed");
      await page.keyboard.press("F1");
      await clickMinimap(page, -19, -1);
      await page.waitForFunction(
        () => Math.abs(window.__rts.camera.x + 19) < 1,
      );
      for (const action of ["build", "repair"]) {
        await page.evaluate((action) => {
          window.hutTask = action;
        }, action);
        await page.waitForTimeout(450);
        await page.mouse.move(720, 392);
        await page.waitForFunction(
          (a) =>
            document
              .querySelector("#resource-hint")
              .textContent.includes("Right-click to " + a),
          action,
        );
        await tool();
      }
      assert.equal(tools.size, 4);
      await page.evaluate(() => {
        window.hutTask = null;
      });
      // Look past the camera target. The detailed ground used to paint
      // over the roof here even while the preview reported itself visible.
      await clickMinimap(page, -10, -2);
      await page.waitForFunction(
        () => Math.abs(window.__rts.camera.x + 10) < 1,
      );
      await page.mouse.move(930, 394);
      await page.mouse.down({ button: "middle" });
      await page.mouse.move(446, 416, { steps: 10 });
      await page.mouse.up({ button: "middle" });
      await page.mouse.move(680, 407);
      await page.mouse.wheel(0, -1100);
      await page.waitForFunction(() => window.__rts.camera.radius < 21);
      await useTool(page, "#dev-wood");
      await useTool(page, "#dev-stone");
      await page.keyboard.press("F1");
      await useTool(page, "#build-hut");
      await page.mouse.move(590, 330);
      await page.waitForTimeout(650);
      const shot = await page.screenshot({
        path:
          "test-results/screenshots/placement-detail-" +
          (gl ? "gl" : "gpu") +
          ".png",
        clip: { x: 470, y: 165, width: 95, height: 100 },
      });
      const thatch = await page.evaluate(async (data) => {
        const img = await createImageBitmap(
          await (await fetch("data:image/png;base64," + data)).blob(),
        );
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
        let roof = 0;
        for (let i = 0; i < pixels.length; i += 4)
          if (
            pixels[i] > pixels[i + 1] + 28 &&
            pixels[i + 1] > pixels[i + 2] + 28
          )
            roof++;
        return roof;
      }, shot.toString("base64"));
      assert.ok(
        thatch > 2000,
        "The preview roof must stay visible over the terrain. Found " +
          thatch +
          " thatch pixels",
      );
      assert.deepEqual(errors, []);
      console.log(
        gl ? "WebGL" : "WebGPU",
        "worker tools, locked deposit and placement passed",
        thatch,
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
