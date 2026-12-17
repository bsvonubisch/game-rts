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
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.log(String(err));
    });
    p.setDefaultTimeout(9000);
    if (gl)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    try {
      // Keep the firing range clear of the matched town’s perimeter wall.
      await p.goto(
        "http://127.0.0.1:4173/?seed=0&raids=off&demo=rail&match=off",
      );
      await p.waitForFunction(() => window.__rts?.units.length > 170, null, {
        timeout: 50000,
      });
      await p.keyboard.press("F2");
      await p.waitForFunction(() => window.__rts.selected.length > 1);
      assert.deepEqual(
        await p.evaluate(() => window.__rts.inspectUnitRanges()),
        [],
      );
      await p.keyboard.press("Escape");
      await useTool(p, "#dev-enemy-kind", "8");
      await useTool(p, "#dev-enemy");
      await p.waitForFunction(() =>
        window.__rts
          .inspectCombat()
          .rival.some((v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15),
      );
      const target = await p.evaluate(() => {
        const c = window.__rts.inspectCombat();
        const id =
          (c.rival.findIndex(
            (v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15,
          ) -
            7) /
          4;
        return { id, x: c.enemies[id * 8], z: c.enemies[id * 8 + 1] };
      });
      console.log("Practice site", target);
      await clickMinimap(p, target.x + 14, target.z);
      await p.waitForTimeout(700);
      async function add(kind) {
        await useTool(p, "#dev-unit", String(kind));
        await useTool(p, "#dev-spawn");
        await p.waitForFunction(
          (k) => window.__rts.units.some((u) => u.kind === k && u.alive),
          kind,
        );
        await p.waitForTimeout(450);
      }
      await add(18);
      const drone = await p.evaluate(() =>
        window.__rts.units.find((u) => u.kind === 18 && u.alive),
      );
      await p.mouse.click(drone.screenX, drone.screenY);
      assert.match(await p.innerText("#unit-title"), /strike drone/i);
      const pos = await p.evaluate(
        ({ x, z }) => window.__rts.project(x, z),
        target,
      );
      await p.mouse.click(pos.x, pos.y - 22, { button: "right" });
      await p.mouse.move(820, 680);
      await p.waitForFunction(
        (id) => window.__rts.inspectCombat().enemies[id * 8 + 3] === 275,
        target.id,
      );
      await p.waitForFunction(
        () => !window.__rts.units.some((u) => u.kind === 18 && u.alive),
      );
      await p.waitForFunction(() =>
        window.__rts
          .inspectCombat()
          .visuals.droneBursts.some((d) => !d.airborne && d.age > 0.14),
      );
      await p.keyboard.press("p");
      const readBursts = () =>
        p.evaluate(() => window.__rts.inspectCombat().visuals.droneBursts);
      const impacts = await readBursts();
      assert.equal(impacts.length, 1);
      assert.ok(
        impacts[0].y > 4 &&
          Math.hypot(impacts[0].x - target.x, impacts[0].z - target.z) < 3,
      );
      await p.screenshot({
        path: "test-results/screenshots/drone-impact-" + gl + ".png",
        style: "#paused-banner {visibility:hidden}",
      });
      assert.deepEqual(await readBursts(), impacts);
      await p.keyboard.press("p");
      await p.waitForFunction(
        () => !window.__rts.inspectCombat().visuals.droneBursts.length,
      );
      await useTool(p, "#dev-unit", "11");
      await useTool(p, "#dev-spawn");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().visuals.rockets > 1,
      );
      await p.screenshot({
        path: "test-results/screenshots/rocket-truck-" + gl + ".png",
      });
      await p.waitForFunction(
        (id) => window.__rts.inspectCombat().enemies[id * 8 + 3] === 0,
        target.id,
      );
      await p.waitForFunction(
        () => window.__rts.inspectCombat().visuals.rockets === 0,
      );
      // Friendly stationary snipers visibly pulse while their HP and selection remain opaque.
      await clickMinimap(p, 48, 47);
      await p.waitForTimeout(600);
      await add(4);
      await p.waitForFunction(() =>
        window.__rts.units.some(
          (u) => u.kind === 4 && !u.inTower && u.alive && u.x > 30,
        ),
      );
      const pick = () =>
        p.evaluate(() => {
          const g = window.__rts;
          const id = g.units.findIndex(
            (u) => u.kind === 4 && u.alive && !u.inTower && u.x > 30,
          );
          return id < 0 ? null : { ...g.units[id], ...g.inspectArt(id) };
        });
      const samples = [];
      for (let j = 0; j < 10; j++) {
        const u = await pick();
        if (u) {
          assert.ok(u.solid);
          samples.push(u.stealthPulse);
        }
        await p.waitForTimeout(140);
      }
      assert.ok(
        Math.max(...samples) - Math.min(...samples) > 0.26,
        JSON.stringify(samples),
      );
      const sniper = await pick();
      await p.mouse.click(sniper.screenX, sniper.screenY);
      assert.match(await p.innerText("#unit-title"), /sniper/i);
      await p.waitForFunction(() =>
        window.__rts.inspectUnitRanges().some((r) => r.radius === 26),
      );
      await p.screenshot({
        path: "test-results/screenshots/stealth-" + gl + ".png",
      });
      // Check rendered pixels as well as Babylon state. A vanished model still
      // has a valid opacity, hit target, selection ring and health bar.
      const bounds = {
        x: Math.round(sniper.screenX) - 8,
        y: Math.round(sniper.screenY) - 18,
        width: 16,
        height: 16,
      };
      const occupied = [];
      for (let i = 0; i < 7; i++) {
        occupied.push(await p.screenshot({ clip: bounds }));
        await p.waitForTimeout(145);
      }
      const goal = await p.evaluate(
        ({ x, z }) => window.__rts.project(x, z + 14),
        sniper,
      );
      await p.mouse.click(goal.x, goal.y, { button: "right" });
      await p.waitForTimeout(950);
      const walking = await pick();
      assert.equal(walking.opacity, 1);
      assert.ok(walking.moving && walking.solid && walking.stealthPulse === 0);
      await p.waitForTimeout(3400);
      assert.ok((await pick()).stealthPulse > 0);
      const vacant = await p.screenshot({ clip: bounds });
      const changed = await p.evaluate(
        async (frames) => {
          const pixels = await Promise.all(
            frames.map(async (frame) => {
              const image = new Image();
              image.src = "data:image/png;base64," + frame;
              await image.decode();
              const canvas = document.createElement("canvas");
              canvas.width = image.width;
              canvas.height = image.height;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(image, 0, 0);
              return ctx.getImageData(0, 0, image.width, image.height).data;
            }),
          );
          const grass = pixels.pop();
          let visible = 0,
            pulsing = 0;
          for (let i = 1; i < grass.length; i += 4) {
            const green = pixels.map((rgba) => rgba[i]);
            const light = Math.max(...green);
            if (grass[i] - light > 30) visible++;
            if (light - Math.min(...green) > 10) pulsing++;
          }
          return { visible, pulsing };
        },
        [...occupied, vacant].map((frame) => frame.toString("base64")),
      );
      console.log("Concealed friendly pixels", changed);
      assert.ok(
        changed.visible > 24,
        "Concealed friendly must stay visible over grass",
      );
      assert.ok(
        changed.pulsing > 12,
        "The model must visibly pulse while stationary",
      );
      const stop = await pick();
      await p.keyboard.press("Escape");
      await clickMinimap(p, -84, -2);
      await p.waitForTimeout(600);
      await clickMinimap(p, stop.x, stop.z);
      await p.mouse.move(720, 440);
      await p.mouse.wheel(0, -1600);
      await p.waitForTimeout(800);
      const close = await pick();
      assert.ok(close.solid && close.stealthPulse > 0 && close.opacity === 1);
      await p.screenshot({
        path: "test-results/screenshots/sniper-close-" + gl + ".png",
        clip: { x: 390, y: 120, width: 620, height: 580 },
      });
      await p.mouse.wheel(0, 1600);
      await p.waitForTimeout(600);
      // A workplace with one vacancy should offer a right-click assignment.
      const mine = await p.evaluate(() =>
        window.__rts.buildings.find((b) => b.kind === 8),
      );
      await clickMinimap(p, mine.x, mine.z);
      await p.waitForTimeout(500);
      const site = await p.evaluate(
        ({ x, z }) => window.__rts.project(x, z),
        mine,
      );
      const hoverMine = async () => {
        await p.focus("#battlefield");
        await p.keyboard.press("F1");
        await p.mouse.move(site.x, site.y - 13);
        return p.innerText("#resource-hint");
      };
      assert.match(await hoverMine(), /Fully staffed/);
      await p.mouse.click(site.x, site.y - 13);
      await p.locator("#workplace-slots button:visible").first().click();
      await p.waitForFunction(
        () =>
          document.querySelectorAll(
            "#workplace-slots div:not(.hidden) > button",
          ).length === 3,
      );
      assert.match(await hoverMine(), /Right-click to assign workers/);
      assert.equal(await p.locator("#battlefield.enter-cursor").count(), 1);
      assert.deepEqual(errors, []);
      console.log(
        gl ? "GL" : "GPU",
        "Passed drone mouse order, truck volley, cleanup and sniper visibility",
      );
    } catch (err) {
      await p.screenshot({
        path: "test-results/screenshots/modern-orders-failure.png",
      });
      throw err;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
