import { useTool } from "./support/toolbar.mjs";
import { chromium } from "playwright";
import { minimapPoint } from "./support/map.mjs";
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
          "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<(globalThis.testSpeed||12);i++)cb()},ms);\n" +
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
      await p.goto("http://127.0.0.1:4173/?raids=off&seed=0&fog=off");
      await p.waitForFunction(() => window.__rts?.ready);
      const read = () => p.evaluate(() => window.__rts.inspectCombat());
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival[0] === 2,
      );
      const town = await read();
      assert.equal(town.rival[3], 3);
      assert.equal(town.rival[4], 5);
      assert.equal(await p.innerText("#dev-raids"), "Raids off");
      const home =
        town.enemyInfo.findIndex((kind, i) => i % 3 === 0 && kind === 8) / 3;
      assert.ok(home >= 0);
      const map = p.locator("#minimap");
      await p.mouse.click(
        ...minimapPoint(
          await map.boundingBox(),
          town.enemies[home * 8],
          town.enemies[home * 8 + 1],
        ),
      );
      const redMarkers = () =>
        map.evaluate((map) => {
          const pixels = map
            .getContext("2d")
            .getImageData(0, 0, map.width, map.height).data;
          for (let i = 0; i < pixels.length; i += 4) {
            if (
              pixels[i] > 145 &&
              pixels[i + 1] < 180 &&
              pixels[i + 2] < 150 &&
              pixels[i] > pixels[i + 1] * 1.4
            )
              return true;
          }
          return false;
        });
      await p.waitForFunction(() => {
        const t = window.__rts.inspectCombat().rival;
        return t[1] > 0 && t[2] > 0;
      });
      assert.equal((await read()).rival[6], 0);
      await shot("gathering");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival[5] >= 0,
        null,
        { timeout: 46000 },
      );
      await p.click("#pause");
      await shot("training");
      const training = await read();
      assert.equal(training.rival[5], 0);
      assert.ok(
        training.rival.some(
          (value, i) => i >= 7 && (i - 7) % 4 === 0 && value === 12,
        ),
      );
      assert.equal(await p.locator("#rival-focus,#rival-report").count(), 0);
      await p.waitForTimeout(300);
      assert.deepEqual((await read()).rival, training.rival);
      await p.click("#pause");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival[4] === 6,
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
      assert.equal(
        await redMarkers(),
        true,
        "With fog off the minimap shows the rival even before raids start",
      );
      assert.equal(ready.rival[6], 0);
      assert.ok(ready.rival[3] > 3);
      await useTool(p, "#dev-raids");
      await p.waitForFunction(
        (id) => {
          const c = window.__rts.inspectCombat();
          return c.rival[6] === 1 && c.enemies[id * 8] < 27;
        },
        id,
        { timeout: 42000 },
      );
      const after = await read();
      assert.equal(after.rival[recruit], 0);
      assert.equal(after.enemyInfo[id * 3], 0);
      await p.waitForTimeout(200);
      assert.ok(await redMarkers(), "A raider crossing the river is visible");
      await useTool(p, "#dev-raids");
      await p.waitForFunction((id) => {
        const c = window.__rts.inspectCombat();
        return (
          c.rival[0] === 2 &&
          c.rival[7 + id * 4] === 14 &&
          c.enemies[id * 8] > 40
        );
      }, id);
      for (const worker of p.workers())
        await worker.evaluate(() => (globalThis.testSpeed = 95));
      for (let age = 1; age <= 4; age++) {
        await useTool(p, "#dev-advance");
        await p.waitForFunction((n) => window.__rts.age === n, age);
      }
      assert.ok(
        (await read()).rival.at(-1) < 4,
        "No instant rival age matching",
      );
      await p.waitForFunction(
        () => {
          const town = window.__rts.inspectCombat().rival;
          return town.at(-1) === 4 && town[3] >= 17;
        },
        null,
        { timeout: 130000 },
      );
      await shot("developed");
      const mature = await read();
      for (const kind of [8, 10, 11, 12, 13, 14, 15])
        assert.ok(mature.enemyInfo.some((k, i) => i % 3 === 0 && k === kind));
      await useTool(p, "#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 5);
      for (const worker of p.workers())
        await worker.evaluate(() => (globalThis.testSpeed = 95));
      await p.waitForFunction(
        () => {
          const c = window.__rts.inspectCombat();
          return (
            c.rival.at(-1) === 5 &&
            c.enemyInfo.some((k, i) => i % 3 === 0 && k === 9)
          );
        },
        null,
        { timeout: 95000 },
      );
      await shot("industrial");
      const industrial = await read();
      for (const kind of [16, 17, 19, 20, 21, 22, 23, 24])
        assert.ok(
          industrial.enemyInfo.some((k, i) => i % 3 === 0 && k === kind),
        );
      assert.equal(industrial.rival[0], 2);
      assert.equal(industrial.rival[6], 1);
      assert.ok(industrial.rival[3] >= 22);
      assert.ok(
        industrial.enemyInfo.some((k, i) => i % 3 === 0 && k === 30),
        "The additional sawmill is built",
      );
      assert.ok(industrial.enemyInfo.some((k, i) => i % 3 === 0 && k === 18));
      assert.deepEqual(errors, []);
      console.log(
        "Peaceful growth, pause, first crossing, recall and Industrial production passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          town: window.__rts?.inspectCombat().rival.slice(0, 7),
          age: window.__rts?.inspectCombat().rival.at(-1),
          sites: window.__rts
            ?.inspectCombat()
            .enemyInfo.filter((_, i) => i % 3 === 0)
            .flatMap((k, i) => {
              const combat = window.__rts.inspectCombat();
              return k >= 10 && (k < 19 || k > 22)
                ? [
                    [
                      k,
                      combat.enemies[8 * i],
                      combat.enemies[8 * i + 1],
                      combat.rival[7 + 4 * i],
                    ],
                  ]
                : [];
            }),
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
