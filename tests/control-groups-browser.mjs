import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import "./support/output.mjs";
import { useTool } from "./support/toolbar.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: gl ? 1280 : 1440, height: gl ? 720 : 960 },
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("response", (response) => {
      if (response.status() >= 400 && response.url().includes("portraits/"))
        errors.push(response.url());
    });
    page.setDefaultTimeout(12000);
    // Remove one selected unit from a copied snapshot to test slot reuse.
    await page.addInitScript(() => {
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args);
          this.addEventListener("message", ({ data }) => {
            if (data.type === "state" && window.lost !== undefined)
              data.combat[window.lost * 4] = 0;
          });
        }
      };
    });
    try {
      await page.goto(
        "http://127.0.0.1:4173/?seed=0&raids=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(
        () =>
          window.__rts?.ready && window.__rts.selectableBuildings.length >= 2,
      );
      const key = (k) => page.keyboard.press(k);
      const slot = (k) => page.locator(`#control-groups [data-key="${k}"]`);
      const selection = () => page.evaluate(() => window.__rts.selected);
      const building = () => page.evaluate(() => window.__rts.selectedBuilding);
      const clickSite = async (id) => {
        const site = await page.evaluate(
          (i) =>
            window.__rts.selectableBuildings.find(
              (b) => b.key === "built:" + i,
            ),
          id,
        );
        await page.mouse.click(site.screenX, site.screenY);
      };
      assert.equal(await page.locator("#control-groups").isVisible(), false);
      await key("F2");
      const army = await selection();
      assert.equal(army.length, 5);
      await key("Control+1");
      assert.equal(await slot(1).locator("img").count(), 3);
      await key("F1");
      await key("Shift+2");
      assert.equal(await slot(2).locator("b").innerText(), "3");
      await clickSite(0);
      assert.equal(await building(), "built:0");
      await page.locator("#save-group").click();
      await page.locator('#group-picker [data-key="3"]').click();
      await page.keyboard.down("Shift");
      await clickSite(1);
      await page.keyboard.up("Shift");
      assert.equal(await page.locator("#building-tabs button").count(), 2);
      await key("Control+4");
      await key("1");
      assert.deepEqual(await selection(), army);
      assert.equal(await building(), null);
      await page.waitForFunction(() =>
        [...document.querySelectorAll("#control-groups img")].every(
          (i) => i.naturalWidth,
        ),
      );
      await page.screenshot({
        path: "test-results/screenshots/groups-" + gl + ".png",
      });
      await slot(4).click();
      assert.deepEqual(await selection(), []);
      assert.equal(await building(), "built:0");
      await page.locator("#building-tabs button").last().click();
      assert.equal(await building(), "built:1");
      await key("3");
      assert.equal(await building(), "built:0");
      assert.equal(await page.locator("#building-tabs").isVisible(), false);
      await key("2");
      assert.equal((await selection()).length, 3);
      assert.equal(await building(), null);
      await key("Control+3");
      assert.equal(await slot(3).locator("svg").count(), 0);
      for (const i of [5, 6, 7, 8, 9, 0]) await key("Control+" + i);
      assert.equal(await page.locator("#control-groups button").count(), 10);
      await page.setViewportSize({ width: 1024, height: 720 });
      const box = await page.locator("#control-groups").boundingBox();
      assert.ok(
        box.x + box.width < (await page.locator(".hud").boundingBox()).x,
      );
      assert.ok(
        box.x + box.width < (await page.locator(".dev-bar").boundingBox()).x,
      );
      await slot(0).click({ button: "right" });
      assert.equal(await slot(0).count(), 0);
      await key("Escape");
      await key("Control+9");
      assert.equal(await slot(9).count(), 0);
      await key("1");
      await page.evaluate((id) => (window.lost = id), army[0]);
      await page.waitForFunction(
        () =>
          document.querySelector('#control-groups [data-key="1"] b')
            .textContent === "4",
      );
      await page.evaluate(() => delete window.lost);
      await page.waitForTimeout(170);
      await key("1");
      assert.deepEqual(await selection(), army.slice(1));
      await useTool(page, "#dev-advance");
      await page.waitForFunction(() =>
        document.querySelector("#control-groups img").src.includes("age-1"),
      );
      // Two storehouses share the command, but each owns its queue and refund.
      await page.evaluate(() => {
        const buildings = [
          [0, -19, -1],
          [1, -10, -2],
          [0, -27, -1],
          [1, 8, -2],
        ].map(([kind, x, z]) => ({
          kind,
          x,
          z,
          rotation: 0,
          progress: 1,
          health: 1,
        }));
        localStorage.setItem(
          "first-dawn.layout.v1",
          JSON.stringify({ version: 1, age: 0, buildings }),
        );
      });
      await page.reload();
      await page.waitForFunction(() => window.__rts?.ready);
      await useTool(page, "#dev-load-layout");
      await page.uncheck("#layout-with-staff");
      await page.click("#layout-accept");
      await page.waitForFunction(
        () => window.__rts.selectableBuildings.length >= 4,
      );
      await useTool(page, "#dev-wood");
      await clickSite(1);
      await page.keyboard.down("Shift");
      await clickSite(3);
      await page.keyboard.up("Shift");
      await key("Shift+6");
      await key("F1");
      await key("6");
      // Legacy saves are translated onto the current map. Keep the same
      // rally offset from the restored storehouse, inside the camera.
      const destination = await page.evaluate(() => {
        const g = window.__rts;
        const site = g.selectableBuildings.find((b) => b.key === "built:1");
        const worldX = site.x + 7,
          worldZ = site.z + 17;
        return { ...g.project(worldX, worldZ), worldX, worldZ };
      });
      const rally = (enabled) =>
        page.waitForFunction(
          ({ enabled, worldX, worldZ }) => {
            const r = window.__rts.rallies;
            return [1, 3].every(
              (id) =>
                r[id * 3] === Number(enabled) &&
                (!enabled ||
                  Math.hypot(r[id * 3 + 1] - worldX, r[id * 3 + 2] - worldZ) <
                    0.6),
            );
          },
          { enabled, ...destination },
          { timeout: 3500 },
        );
      await page.mouse.click(destination.x, destination.y, { button: "right" });
      await rally(true);
      await page.locator("#building-secondary summary").click();
      await page.locator("#clear-rally").click();
      await rally(false);
      await page.locator("#set-rally").click();
      await page.mouse.click(destination.x, destination.y);
      await rally(true);
      const train = page.locator("#train-worker");
      const counts = (a, b) =>
        page.waitForFunction(
          ([a, b]) =>
            window.__rts.training[7] === a && window.__rts.training[21] === b,
          [a, b],
          { timeout: 4000 },
        );
      assert.match(await train.innerText(), /×2/);
      await train.click();
      await counts(1, 1);
      assert.equal(await page.evaluate(() => window.__rts.stock[0]), 440);
      await page.locator("#training-queue button").first().click();
      await counts(0, 1);
      assert.equal(await page.evaluate(() => window.__rts.stock[0]), 470);
      for (let i = 1; i <= 3; i++) {
        await train.click();
        await counts(i, i + 1);
      }
      assert.match(await train.innerText(), /×1/);
      await train.click();
      await counts(4, 4);
      assert.equal(await page.evaluate(() => window.__rts.stock[0]), 260);
      assert.match(
        await page.locator("#toast").innerText(),
        /1 of 2.*housing/i,
      );
      assert.ok(await train.isDisabled());
      await page.waitForFunction(
        ({ worldX, worldZ }) =>
          window.__rts.units
            .slice(8)
            .filter((u) => Math.hypot(u.x - worldX, u.z - worldZ) < 3).length >=
          2,
        destination,
        { timeout: 20000 },
      );
      await useTool(page, "#benchmark");
      await page.waitForFunction(() => window.__rts.units.length === 200);
      assert.equal(await page.locator("#control-groups button").count(), 0);
      assert.deepEqual(errors, []);
      console.log(gl ? "WebGL2" : "WebGPU", "control groups passed");
    } catch (err) {
      console.log(errors);
      await page.screenshot({
        path: "test-results/screenshots/control-failure.png",
      });
      throw err;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
