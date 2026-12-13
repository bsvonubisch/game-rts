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
    const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(5800);
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    try {
      await p.addInitScript(() => {
        const buildings = [
          [0, -93, -1],
          [1, -84, -2],
          [26, 36, 6],
          [1, 60, 8],
          [0, 20, 7],
          [0, 12, 7],
          [0, -6, 7],
          [1, -39, 8],
        ].map(([kind, x, z], id) => ({
          kind,
          x,
          z,
          rotation: 0,
          progress: 1,
          health: id === 3 || id === 7 ? 0.25 : 1,
        }));
        localStorage.setItem(
          "first-dawn.layout.v1",
          JSON.stringify({
            version: 2,
            seed: 0,
            map: "plains",
            age: 6,
            technologies: 2 ** 31,
            buildings,
          }),
        );
      });
      await p.goto(
        "http://127.0.0.1:4173/?map=plains&seed=0&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await p.waitForFunction(() => window.__rts?.ready);
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.age === 6, null, {
        timeout: 8500,
      });
      await clickMinimap(p, 36, 12);
      await p.mouse.move(720, 580);
      await p.waitForTimeout(600);
      const site = await p.evaluate(() => window.__rts.project(36, 6));
      // Hover previews the same two radii without opening the selection panel.
      await p.mouse.move(site.x, site.y - 13);
      await p.waitForFunction(() => window.__rts.inspectRange().radius === 54);
      assert.equal(await p.evaluate(() => window.__rts.selectedBuilding), null);
      await p.mouse.move(110, 30);
      await p.waitForFunction(() => !window.__rts.inspectRange().visible);
      await p.mouse.click(site.x, site.y - 13);
      await p.mouse.move(110, 30);
      await p.waitForFunction(
        () => window.__rts.inspectRange().radius === 54,
        null,
        { timeout: 3000 },
      );
      assert.deepEqual(
        await p.evaluate(() => window.__rts.inspectRange().radii),
        [33, 54],
      );
      await p.waitForSelector("#home-ranges:visible");
      assert.ok(!(await p.isVisible("#boost-range")));
      assert.deepEqual(
        await p.evaluate(() => window.__rts.inspectRange().affected.sort()),
        [3, 4, 5, 6],
      );
      await p.mouse.wheel(0, 800);
      await p.waitForTimeout(500);
      await p.screenshot({
        path: "test-results/screenshots/yard-range-" + gl + ".png",
      });
      await p.mouse.wheel(0, -800);
      await p.waitForTimeout(500);
      await p.keyboard.press("Escape");
      await useTool(p, "#dev-unit", "14");
      await useTool(p, "#dev-spawn");
      await p.waitForFunction(
        () => window.__rts.units.some((u) => u.kind === 14),
        null,
        { timeout: 4000 },
      );
      await clickMinimap(p, 55, 9);
      await p.mouse.move(720, 510);
      await p.mouse.wheel(0, -920);
      await p.waitForFunction(
        () => window.__rts.units.some((u) => u.kind === 14 && u.task === 9),
        null,
        { timeout: 15000 },
      );
      const u = await p.evaluate(() => {
        const g = window.__rts;
        const i = g.units.findIndex((u) => u.kind === 14);
        return { ...g.units[i], visible: g.inspectArt(i).repairSparks };
      });
      assert.ok(u.visible);
      await p.mouse.move(u.screenX, u.screenY);
      await p.waitForFunction(() =>
        window.__rts.inspectUnitRanges().some((r) => r.radius === 18),
      );
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRange().radius),
        54,
      );
      await p.mouse.move(110, 30);
      await p.waitForFunction(
        () =>
          !window.__rts.inspectUnitRanges().length &&
          !window.__rts.inspectRange().visible,
      );
      await p.mouse.click(u.screenX, u.screenY);
      await p.mouse.move(110, 30);
      await p.waitForSelector("#open-build:visible", {
        timeout: 3000,
      });
      assert.equal(await p.isVisible("#task-wood"), false);
      await p.click("#open-build");
      await p.waitForSelector("#construction-controls:visible");
      await p.keyboard.press("Escape");
      await p.waitForSelector("#boost-range:visible");
      await p.waitForSelector("#home-ranges:visible");
      const [yard, vehicle] = await p.evaluate(() => [
        window.__rts.inspectRange(),
        window.__rts.inspectUnitRanges()[0],
      ]);
      assert.deepEqual([yard.x, yard.z, yard.radius], [36, 6, 54]);
      assert.equal(vehicle.radius, 18);
      assert.ok(Math.hypot(vehicle.x - u.x, vehicle.z - u.z) < 0.3);
      await p.screenshot({
        path: "test-results/screenshots/yard-" + gl + ".png",
        clip: { x: 240, y: 160, width: 850, height: 620 },
      });
      await p.waitForFunction(
        () =>
          window.__rts.units.some(
            (u) =>
              u.kind === 14 &&
              u.task === 0 &&
              Math.hypot(u.x - 36, u.z - 6) < 10,
          ),
        null,
        { timeout: 28000 },
      );
      await p.keyboard.press("Escape");
      await clickMinimap(p, -52, 10);
      await p.mouse.move(716, 535);
      await p.waitForTimeout(500);
      await useTool(p, "#dev-spawn");
      const fieldVehicle = () =>
        p.evaluate(() =>
          window.__rts.units.find((u) => u.kind === 14 && u.x < 0),
        );
      await p.waitForFunction(
        () =>
          window.__rts.units.some(
            (u) => u.kind === 14 && u.x < 0 && u.task === 9,
          ),
        null,
        { timeout: 15000 },
      );
      const vehicleAtSite = await fieldVehicle();
      await p.mouse.click(vehicleAtSite.screenX, vehicleAtSite.screenY);
      await p.waitForSelector("#boost-range:visible");
      assert.ok(!(await p.isVisible("#home-ranges")));
      const post = await p.evaluate(() => window.__rts.inspectUnitRanges()[0]);
      assert.equal(post.radius, 18);
      assert.ok(
        Math.hypot(post.x - vehicleAtSite.x, post.z - vehicleAtSite.z) > 4,
      );
      await p.waitForFunction(
        ({ x, z }) =>
          window.__rts.units.some(
            (u) =>
              u.kind === 14 &&
              u.task === 0 &&
              Math.hypot(u.x - x, u.z - z) < 1.3,
          ),
        post,
        { timeout: 22000 },
      );
      assert.deepEqual(errors, []);
      console.log(
        gl ? "GL" : "GPU",
        "dispatch, repair sparks, build menu and return confirmed",
      );
    } catch (e) {
      console.log(
        errors,
        await p.evaluate(() => [
          window.__rts?.age,
          window.__rts?.units.filter((u) => u.kind === 14),
          window.__rts?.inspectRange(),
          document.querySelector("#toast")?.textContent,
        ]),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
