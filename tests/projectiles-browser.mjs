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
      viewport: { width: 1440, height: 940 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(11000);
    try {
      // Replay one simultaneous shot in the renderer's copy, leaving gameplay untouched.
      await page.addInitScript(() => {
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args);
            this.addEventListener("message", ({ data }) => {
              const f = window.fixture;
              if (!f || data.type !== "state") return;
              const { ids, target, serial, x, z, finish } = f;
              data.enemies[target * 8] = x + 14;
              data.enemies[target * 8 + 1] = z + 6;
              if (f.attacker !== undefined) {
                data.sides[target] = (f.age << 2) | 1;
                if (f.attacker === 84) {
                  data.rival[7 + target * 4 + 2] = 1;
                  data.enemies[target * 8] = x + 3;
                  data.enemies[target * 8 + 1] = z + 1;
                }
                data.enemyInfo.set([f.attacker, ids[0], -1], target * 3);
                if (f.crossfire) {
                  // The second rival disappears into fog on the same tick
                  // as the first shot, and returns into sight on the next.
                  const other = target + 1;
                  data.enemyInfo[target * 3 + 1] = -2 - other;
                  data.sides[other] = (6 << 2) | 2;
                  data.enemyInfo.set([1, -1, -1], other * 3);
                  data.enemies.set(
                    [x + 2, z, 0, serial === 1 ? -1 : 100, 100, 0, 0, 0],
                    other * 8,
                  );
                }
                data.enemies[target * 8 + 6] = serial;
                return;
              }
              if (finish) data.enemies[target * 8 + 3] = 0;
              for (const id of ids) {
                data.combat[id * 4 + 2] = target;
                data.combat[id * 4 + 3] = serial;
              }
            });
          }
        };
      });
      await page.goto(
        (process.env.BASE_URL || "http://127.0.0.1:4173/") +
          "?map=river&seed=0&demo=rail&raids=off&fog=off" +
          (gl ? "&renderer=webgl" : ""),
      );
      await page.waitForFunction(
        () => window.__rts?.units.some((u) => u.aboard),
        null,
        { timeout: 35000 },
      );
      await clickMinimap(page, 32, 14);
      await page.mouse.move(716, 560);
      for (const kind of [19, 3]) {
        await useTool(page, "#dev-unit", String(kind));
        await useTool(page, "#dev-spawn");
        await page.waitForFunction(
          (k) =>
            window.__rts.units.some(
              (u) => u.kind === k && !u.inTower && !u.aboard && u.x > 18,
            ),
          kind,
        );
      }
      await page.mouse.move(712, 472);
      await page.mouse.wheel(0, -510);
      for (const location of ["foot", "tower", "carrier"]) {
        const f = await page.evaluate((location) => {
          const g = window.__rts,
            c = g.inspectCombat();
          const target =
            c.enemyInfo.findIndex(
              (kind, i) =>
                i % 3 === 0 && kind === 1 && c.enemies[(i / 3) * 8 + 3] > 0,
            ) / 3;
          const i = g.units.findIndex(
            (u) =>
              u.kind === 19 &&
              (location === "tower"
                ? u.inTower
                : location === "carrier"
                  ? u.aboard
                  : !u.inTower && !u.aboard && u.x > 18),
          );
          const u = g.units[i],
            { x, z } = u.aboard ? g.units[u.carrier] : u;
          const j = g.units.findIndex(
            (v) =>
              v.kind === 3 &&
              v.garrison === u.garrison &&
              v.carrier === u.carrier &&
              Math.hypot(v.x - x, v.z - z) < 6,
          );
          return { ids: [i, j], target, x, z, serial: 0 };
        }, location);
        assert.ok(
          f.target >= 0 && f.ids.every((i) => i >= 0),
          JSON.stringify(f),
        );
        await clickMinimap(page, f.x + 7, f.z + 3);
        await page.mouse.move(730, 610);
        await page.evaluate((f) => (window.fixture = f), f);
        await page.waitForTimeout(600);
        await page.evaluate(() => (window.fixture.serial = 1));
        await page.waitForFunction(() => {
          const v = window.__rts.inspectCombat().visuals;
          return v.rpg && v.tracers && v.smoke;
        });
        await page.keyboard.press("p");
        const v = await page.evaluate(
          () => window.__rts.inspectCombat().visuals,
        );
        const [x, y, z] = v.origins[0];
        assert.ok(Math.hypot(x - f.x, z - f.z) < 0.5);
        assert.ok(location === "tower" ? y > 5 : y < 5);
        await page.screenshot({
          path:
            "test-results/screenshots/shots-" + location + "-" + gl + ".png",
          clip: { x: 235, y: 152, width: 960, height: 590 },
          style: "body > :not(#battlefield) {visibility:hidden!important;}",
        });
        await page.keyboard.press("p");
        await page.waitForFunction(
          () => !window.__rts.inspectCombat().visuals.rpg,
        );
        // Human opponents use 64 + role for units that have no compact AI
        // code, while the same tank may arrive under the AI's siege code.
        if (location === "foot") {
          for (const [attacker, effect, count, age = 6] of [
            [83, "rpg", 1],
            [75, "rockets", 3],
            [7, "tankShots", 1],
            [80, "tankShots", 1],
            [3, "tracers", 1],
            [84, "bombs", 1],
            [7, "shells", 1, 5],
            [7, "roundShot", 1, 4],
            [3, "smallArms", 1, 4],
          ]) {
            await page.evaluate((f) => (window.fixture = f), {
              ...f,
              attacker,
              age,
              serial: 0,
            });
            await page.waitForFunction(
              ([kind, id]) =>
                window.__rts.inspectCombat().enemyInfo[id * 3] === kind &&
                window.__rts.inspectCombat().sides[id] >> 2 ===
                  window.fixture.age,
              [attacker, f.target],
            );
            await page.evaluate(() => (window.fixture.serial = 2));
            await page.waitForFunction(
              ([name, n]) => window.__rts.inspectCombat().visuals[name] === n,
              [effect, count],
              { timeout: 3200 },
            );
            if (effect === "bombs" && !gl) {
              await page.waitForTimeout(176);
              await page.keyboard.press("p");
              await page.screenshot({
                path: "test-results/screenshots/strike-flight.png",
                clip: { x: 235, y: 152, width: 960, height: 590 },
                style:
                  "body > :not(#battlefield) {visibility:hidden!important;}",
              });
              await page.keyboard.press("p");
            }
            await page.waitForFunction(
              (name) => !window.__rts.inspectCombat().visuals[name],
              effect,
            );
            console.log("rival", attacker, effect, count);
          }
          await page.evaluate(
            (f) =>
              (window.fixture = {
                ...f,
                attacker: 83,
                age: 6,
                crossfire: true,
                serial: 0,
              }),
            f,
          );
          await page.waitForFunction(
            () =>
              window.__rts.inspectCombat().sides[window.fixture.target + 1] ===
              26,
          );
          await page.evaluate(() => (window.fixture.serial = 1));
          await page.waitForFunction(
            () =>
              window.__rts.inspectCombat().enemies[
                (window.fixture.target + 1) * 8 + 3
              ] === -1,
          );
          assert.equal(
            await page.evaluate(() => window.__rts.inspectCombat().visuals.rpg),
            0,
            "Do not draw a line to the last location of a hidden rival",
          );
          await page.evaluate(() => (window.fixture.serial = 2));
          await page.waitForFunction(
            () => window.__rts.inspectCombat().visuals.rpg === 1,
          );
          await page.waitForFunction(
            () => !window.__rts.inspectCombat().visuals.rpg,
          );
          console.log("rival crossfire respects visibility");
        }
        if (location === "carrier") {
          await page.evaluate(() => {
            const g = window.__rts;
            const i = g.units.findIndex((u) => u.kind === 16),
              { x, z } = g.units[i];
            window.fixture = { ...window.fixture, ids: [i], serial: 1, x, z };
          });
          await page.waitForFunction(
            () => window.__rts.inspectCombat().visuals.tankShots > 0,
          );
          await page.keyboard.press("p");
          await page.screenshot({
            path: "test-results/screenshots/shots-tank-" + gl + ".png",
            clip: { x: 235, y: 152, width: 960, height: 590 },
            style: "body > :not(#battlefield) {visibility:hidden!important;}",
          });
          await page.keyboard.press("p");
          await page.waitForFunction(
            () => !window.__rts.inspectCombat().visuals.tankShots,
          );
          await page.evaluate((f) => (window.fixture = f), f);
          await page.waitForTimeout(300);
          await page.evaluate(() =>
            Object.assign(window.fixture, { serial: 2, finish: true }),
          );
          await page.waitForFunction(
            () => window.__rts.inspectCombat().visuals.rpg > 0,
          );
          await page.waitForFunction(
            () => !window.__rts.inspectCombat().visuals.rpg,
          );
        }
        console.log(gl ? "GL" : "GPU", location, {
          y,
          tracers: v.tracers,
          smoke: v.smoke,
        });
      }
      assert.deepEqual(errors, []);
    } catch (e) {
      console.error(
        errors,
        await page.evaluate(() => [
          window.fixture,
          window.__rts?.inspectCombat().visuals.rpg,
        ]),
      );
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
