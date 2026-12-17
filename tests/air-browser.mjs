import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (error) => {
      errors.push(error.message);
      console.log(String(error));
    });
    await p.addInitScript((gl) => {
      if (gl) Object.defineProperty(navigator, "gpu", { value: undefined });
      localStorage.setItem("first-dawn.layout.v1", "original");
    }, gl);
    try {
      // Isolate drone loss from the matched city’s random interception chance.
      await p.goto(
        "http://127.0.0.1:4173/?seed=0&raids=off&demo=rail&match=off",
      );
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.units.length > 160,
        null,
        { timeout: 55000 },
      );
      const info = await p.evaluate(() => {
        const g = window.__rts;
        return {
          sites: g.buildings.length,
          kinds: new Set(g.buildings.map((b) => b.kind)).size,
          pop: g.units.length,
          builders: g.units.filter((u) => u.kind === 14).length,
          trucks: g.units.filter((u) => u.kind === 13).length,
          tanks: g.units.filter((u) => u.kind === 16).length,
          crews: g.units.flatMap((u, id) =>
            u.kind === 15
              ? [
                  g.units
                    .filter((p) => p.aboard && p.carrier === id)
                    .map((p) => p.kind),
                ]
              : [],
          ),
          guards: g.units.filter((u) => u.inTower).length,
          storage: localStorage.getItem("first-dawn.layout.v1"),
        };
      });
      assert.deepEqual(info, {
        sites: 222,
        kinds: 37,
        pop: 192,
        trucks: 4,
        builders: 2,
        guards: 84,
        tanks: 4,
        crews: Array.from({ length: 4 }, () => [4, 19, 3, 3]),
        storage: "original",
      });
      async function select(kind) {
        const b = await p.evaluate(
          (k) => window.__rts.buildings.find((b) => b.kind === k),
          kind,
        );
        await clickMinimap(p, b.x, b.z);
        await p.waitForTimeout(500);
        const pos = await p.evaluate(
          ({ x, z }) => window.__rts.project(x, z),
          b,
        );
        await p.mouse.click(pos.x, pos.y - 22);
        await p.waitForTimeout(360);
        return { x: pos.x, y: pos.y - 22 };
      }
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRoads().roadSurface),
        "Asphalt with painted lanes",
      );
      const tower = await select(5);
      const guards = await p.innerText("#tower-slots");
      assert.match(guards, /Sniper/);
      assert.match(guards, /RPG infantry/);
      assert.equal(guards.match(/Machine gun infantry/g)?.length, 2);
      await p.screenshot({
        path: "test-results/screenshots/guards-" + gl + ".png",
      });
      // An empty slot used to break the next UI refresh and stop the render loop.
      const releaseSniper = p.getByRole("button", { name: /^Release sniper/i });
      const sniperId = Number(await releaseSniper.getAttribute("data-unit"));
      await releaseSniper.click();
      await p.waitForFunction(
        () =>
          document
            .querySelector("#tower-count")
            .textContent.startsWith("3 / 4"),
        null,
        { timeout: 5000 },
      );
      await p.waitForTimeout(1000);
      assert.match(await p.innerText("#tower-slots"), /Empty/);
      assert.equal(
        await p.locator("#tower-slots button:not([hidden])").count(),
        3,
      );
      assert.deepEqual(errors, []);
      const released = await p.evaluate(
        (id) => window.__rts.units[id],
        sniperId,
      );
      assert.equal(released.inTower, false);
      // Box-select behind the roof where the released guard exits.
      await p.mouse.move(released.screenX - 11, released.screenY - 11);
      await p.mouse.down();
      await p.mouse.move(released.screenX + 11, released.screenY + 11, {
        steps: 5,
      });
      await p.mouse.up();
      assert.match(await p.innerText("#unit-title"), /Sniper/i);
      const full = await p.evaluate(() => {
        const g = window.__rts;
        const [first, ...others] = g.buildings.filter((b) => b.kind === 5);
        const b = others.find(
          (b) => b.x === first.x && Math.abs(first.z - b.z) === 24,
        );
        return g.project(b.x, b.z);
      });
      await p.mouse.move(full.x, full.y - 22);
      assert.equal(
        await p
          .locator("#battlefield")
          .evaluate((c) => getComputedStyle(c).cursor),
        "not-allowed",
      );
      await p.mouse.move(tower.x, tower.y);
      assert.match(
        await p
          .locator("#battlefield")
          .evaluate((c) => getComputedStyle(c).cursor),
        /image\/svg/,
      );
      assert.match(await p.innerText("#resource-hint"), /1 place free/);
      await p.screenshot({
        path: "test-results/screenshots/release-" + gl + ".png",
      });
      await p.mouse.click(tower.x, tower.y, { button: "right" });
      await p.waitForFunction(
        (id) => window.__rts.units[id].inTower,
        sniperId,
        { timeout: 8500 },
      );
      assert.equal(await p.locator("#battlefield.enter-cursor").count(), 0);
      await p.click("#tower-release-all");
      await p.waitForFunction(
        () =>
          document
            .querySelector("#tower-count")
            .textContent.startsWith("0 / 4"),
        null,
        { timeout: 5000 },
      );
      await select(5);
      assert.equal(
        (await p.innerText("#tower-slots")).match(/Empty/g)?.length,
        4,
      );
      assert.deepEqual(errors, []);
      console.log("Empty tower OK", gl);
      await select(2);
      await p
        .locator("#train-rpg")
        .filter({ hasText: "RPG infantry" })
        .click({ timeout: 5000 });
      await select(36);
      await p
        .locator("#grid-status")
        .filter({ hasText: "60%" })
        .waitFor({ timeout: 5000 });
      await p.mouse.wheel(0, -8500);
      await p.waitForFunction(
        () => window.__rts.inspectRoads().detailScale > 7,
      );
      await p.waitForTimeout(300);
      await p.screenshot({
        path: "test-results/screenshots/watch-" + gl + ".png",
      });
      await p.mouse.wheel(0, 3200);
      await useTool(p, "#dev-enemy-kind", "18");
      await useTool(p, "#dev-enemy");
      await p.waitForFunction(
        () =>
          window.__rts
            .inspectCombat()
            .enemyInfo.some((k, i) => i % 3 === 0 && k === 28),
        null,
        { timeout: 6000 },
      );
      const target = await p.evaluate(() => {
        const c = window.__rts.inspectCombat(),
          i = c.enemyInfo.findIndex((k, i) => i % 3 === 0 && k === 28) / 3;
        return c.enemies.slice(i * 8, i * 8 + 2);
      });
      await p.keyboard.press("F1");
      await p.click("#open-build");
      assert.ok(await p.isHidden("#return-home"));
      await p
        .locator("#build-icbm")
        .filter({ hasText: "Find silo" })
        .click({ timeout: 6000 });
      await p.waitForTimeout(500);
      await p.screenshot({
        path: "test-results/screenshots/silo-" + gl + ".png",
      });
      await p.click("#strike-choose", { timeout: 5000 });
      await p.keyboard.press("Escape");
      assert.ok(await p.isHidden("#strike-cancel"));
      await p.click("#strike-choose");
      await clickMinimap(p, ...target);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectCombat().battle[5]),
        0,
      );
      if (gl) await p.uncheck("#follow-flight");
      await p.click("#strike-launch");
      await p.waitForFunction(() => window.__rts.inspectCombat().battle[6] > 0);
      const flights = () =>
        p.evaluate(() => window.__rts.inspectAudio().flights);
      assert.equal(await flights(), 1);
      await p.click("#pause");
      await p.waitForTimeout(440);
      assert.equal(await flights(), 0);
      const read = () => p.evaluate(() => window.__rts.inspectCombat().battle);
      const paused = await read();
      await p.waitForTimeout(600);
      assert.equal((await read())[6], paused[6]);
      await p.click("#pause");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().battle[6] < 4.7,
      );
      assert.equal(
        await p.evaluate(() => window.__rts.inspectCombat().flight.following),
        !gl,
      );
      assert.equal(await flights(), 1);
      await p.screenshot({
        path: "test-results/screenshots/flight-" + gl + ".png",
      });
      await p.waitForFunction(
        () => {
          const v = window.__rts.inspectCombat().visuals;
          return (
            v.falling > 0 && v.droneBursts.some((d) => d.airborne && d.y > 8)
          );
        },
        null,
        { timeout: 18500 },
      );
      assert.equal((await read())[11], 1);
      assert.equal(await flights(), 0);
      assert.match(await p.innerText("#strike-status"), /Recharging/);
      await p.waitForTimeout(530);
      await p.screenshot({
        path: "test-results/screenshots/air-" + gl + ".png",
      });
      await p.waitForFunction(() => {
        const v = window.__rts.inspectCombat().visuals;
        return !v.falling && !v.droneBursts.length;
      });
      await p.waitForFunction(
        () => window.__rts.units.some((u) => u.kind === 19),
        null,
        { timeout: 30000 },
      );
      assert.deepEqual(errors, []);
      console.log(
        "Rail city, target confirmation, pause, impact, drone loss and cleanup passed",
        gl ? "GL" : "GPU",
      );
    } catch (err) {
      await p.screenshot({ path: "test-results/screenshots/air-fail.png" });
      throw err;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
