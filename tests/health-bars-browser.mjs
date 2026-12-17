import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 960 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await page.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    const state = () => page.evaluate(() => window.__rts);
    const combat = () => page.evaluate(() => window.__rts.inspectCombat());
    const point = (x, z) =>
      page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
    async function pan(x, z) {
      await clickMinimap(page, x, z);
      await page.waitForTimeout(750);
    }
    async function move(key, x, z) {
      await pan(x, z);
      await page.keyboard.press(key);
      await page.keyboard.press("m");
      const p = await point(x, z);
      await page.mouse.click(p.x, p.y);
    }
    async function orbit(dx, dy = 0) {
      await page.mouse.move(600, 450);
      await page.mouse.down({ button: "middle" });
      await page.mouse.move(600 + dx, 450 + dy, { steps: 10 });
      await page.mouse.up({ button: "middle" });
      await page.waitForTimeout(100);
    }
    async function checkBars() {
      const bars = await page.evaluate(() => {
        const d = window.__rts,
          c = d.inspectCombat();
        return [
          ...c.visuals.friendlyBarGeometry,
          ...c.visuals.enemyBarGeometry,
          ...c.buildingBars,
        ]
          .filter((b) => b?.visible)
          .map((b) => ({
            ...b,
            corners: b.corners.map((a) => d.projectWorld(...a)),
            fillCorners: b.fillCorners.map((a) => d.projectWorld(...a)),
          }));
      });
      assert.ok(bars.length >= 1);
      for (const b of bars) {
        const [a, c, d] = b.corners;
        if (a.z < 0 || a.z > 1 || a.x < 0 || a.x > 1440 || a.y < 0 || a.y > 960)
          continue;
        assert.ok(Math.abs(a.y - c.y) < 0.01, "frame stays horizontal");
        assert.ok(Math.abs(c.x - d.x) < 0.01, "frame stays upright");
        assert.ok(
          Math.abs((c.x - a.x) / (a.y - d.y) - b.aspect) < 0.01,
          "fixed frame aspect ratio",
        );
        const [left, right] = b.fillCorners;
        const ratio = (right.x - left.x) / (c.x - a.x);
        assert.ok(
          Math.abs(ratio - (b.fraction * 1.3) / 1.4) < 0.003,
          "fill reflects actual HP",
        );
        assert.ok(
          Math.abs((left.x - a.x) / (c.x - a.x) - 0.05 / 1.4) < 0.003,
          JSON.stringify({
            message: "fill remains anchored on the left",
            left: (left.x - a.x) / (c.x - a.x),
            fraction: b.fraction,
            position: b.position,
          }),
        );
      }
    }
    try {
      await page.goto(
        process.env.BASE_URL || "http://127.0.0.1:4173/?seed=0&raids=off",
        { waitUntil: "networkidle" },
      );
      await page.waitForFunction(
        () => window.__rts.ready && window.__rts.units.length === 8,
      );
      await page.waitForTimeout(750);
      await page.keyboard.press("p");
      await checkBars();
      for (let i = 0; i < 4; i++) {
        await orbit(260);
        await checkBars();
      }
      await orbit(0, 110);
      await checkBars();
      await orbit(0, -200);
      await checkBars();
      await orbit(0, 110);
      await page.screenshot({
        path: `test-results/screenshots/health-orbit-${fallback ? "webgl" : "webgpu"}.png`,
      });
      const idle = await page
        .locator("#idle-count")
        .evaluate((e) => getComputedStyle(e).color);
      assert.equal(idle, "rgb(244, 203, 112)");
      await page.keyboard.press("Escape");
      const home = (await state()).buildings[0];
      await pan(home.x + 10, home.z);
      const b = (await state()).selectableBuildings.find(
        (b) => b.key === "built:0",
      );
      await page.mouse.move(b.screenX, b.screenY);
      await page.waitForTimeout(100);
      assert.equal(await page.locator("#selection-panel").isVisible(), false);
      assert.equal(await page.locator("#resource-hint").isVisible(), true);
      assert.equal(
        await page
          .locator("#resource-hint")
          .evaluate((e) => e.closest(".hud") === null),
        true,
      );
      let footprint = await page.evaluate(() =>
        window.__rts.inspectFootprint(),
      );
      assert.equal(footprint.visible, true);
      assert.equal(
        footprint.gridVisible,
        false,
        "Hover shows just the footprint",
      );
      assert.ok(Math.abs(footprint.width - 7.2) < 0.01);
      await page.mouse.click(b.screenX, b.screenY);
      await page.mouse.move(650, 700);
      assert.equal(
        (await page.evaluate(() => window.__rts.inspectFootprint())).visible,
        true,
      );
      await page.screenshot({
        path: `test-results/screenshots/building-footprint-${fallback ? "webgl" : "webgpu"}.png`,
      });
      await page.keyboard.press("p");
      await page.keyboard.press("F1");
      await page.locator("#task-wood").click();
      await page.waitForFunction(
        () => document.querySelector("#task-wood-count").textContent === "3",
      );
      await useTool(page, "#task-stone");
      await page.waitForFunction(
        () =>
          document.querySelector("#task-stone-count").textContent === "3" &&
          document.querySelector("#task-wood-count").textContent === "0",
      );
      await page.setViewportSize({ width: 1280, height: 720 });
      assert.equal(
        await page
          .locator(".worker-tasks")
          .evaluate((e) => e.scrollWidth <= e.clientWidth),
        true,
      );
      await page.screenshot({
        path: "test-results/screenshots/worker-counts-1280.png",
      });
      await page.setViewportSize({ width: 1440, height: 960 });
      await move("F2", home.x - 26, home.z - 38);
      await move("F1", home.x - 26, home.z - 28);
      await page.waitForFunction(
        () => window.__rts.units.every((u) => !u.moving),
        null,
        { timeout: 30000 },
      );
      await useTool(page, "#dev-enemy");
      await page.waitForFunction(
        () =>
          window.__rts
            .inspectCombat()
            .buildings.some((v, i, a) => i % 2 === 0 && v < a[i + 1]),
        null,
        { timeout: 30000 },
      );
      await page.keyboard.press("p");
      const c = await combat(),
        id =
          c.buildings.findIndex((v, i, a) => i % 2 === 0 && v < a[i + 1]) / 2;
      assert.ok(c.buildingBars[id].visible);
      assert.ok(c.buildingBars[id].fraction < 1);
      await page.keyboard.press("Escape");
      const site = (await state()).buildings[id];
      await pan(site.x, site.z);
      await checkBars();
      await orbit(260);
      await checkBars();
      assert.equal(
        await page
          .locator(`.building-damage-label[data-building="${id}"]`)
          .innerText(),
        "Needs repair",
      );
      const marker = await page
        .locator(`.building-damage-label[data-building="${id}"]`)
        .boundingBox();
      assert.ok(
        marker &&
          marker.x >= 0 &&
          marker.y >= 100 &&
          marker.x + marker.width < 1440 &&
          marker.y + marker.height < 900,
        "repair marker is actually within the viewport",
      );
      await page.screenshot({
        path: `test-results/screenshots/damaged-building-${fallback ? "webgl" : "webgpu"}.png`,
        style: "#paused-banner { visibility: hidden !important; }",
      });
      await page.keyboard.press("p");
      // Bring the defenders back from the staging area before testing repairs.
      await move("F2", site.x + 5, site.z + 5);
      await page.waitForFunction(
        () => window.__rts.inspectCombat().battle[4] > 0,
        null,
        { timeout: 30000 },
      );
      await page.keyboard.press("F1");
      await move("F1", site.x - 12, site.z - 6);
      await page.waitForFunction(
        () => document.querySelector("#task-repair-count").textContent === "3",
      );
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll(".building-damage-label")].some(
            (e) => e.textContent === "Repairing",
          ),
        null,
        { timeout: 30000 },
      );
      await page.waitForFunction(
        (id) => !window.__rts.inspectCombat().buildingBars[id].visible,
        id,
        { timeout: 15000 },
      );
      assert.equal(
        await page
          .locator(`.building-damage-label[data-building="${id}"]`)
          .count(),
        0,
      );
      assert.deepEqual(errors, []);
      results.push({
        renderer: (await state()).renderer,
        passed: true,
        checks: [
          "camera facing at four azimuths and both pitch limits",
          "fixed health frame and left-anchored fill",
          "damaged building bars, repair marker and full-health cleanup",
          "nearby idle workers automatically repair without a repair command",
          "hover tooltip stays outside right dock",
          "hover and selection use a footprint without the placement grid",
          "yellow idle workers",
          "live task counts and compact layout",
        ],
      });
      console.log(results.at(-1));
    } catch (e) {
      await page.screenshot({
        path: "test-results/screenshots/health-ui-failure.png",
      });
      console.log(
        JSON.stringify(
          { errors, state: await state(), combat: await combat() },
          null,
          2,
        ),
      );
      throw e;
    } finally {
      await page.close();
    }
  }
  await fs.writeFile(
    reportPath("health-ui-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
