import { minimapPoint } from "./support/map.mjs";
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
    // An isolated browser profile with an Iron Age settlement with a hall, a workshop and a lodge.
    await p.addInitScript(() => {
      const buildings = [
        [0, -19, -1],
        [1, -10, -2],
        [0, -27, -1],
        [2, 8, -2],
        [3, 27 + Math.sin(13 * 0.065) * 5, 13],
        [4, -10, 12],
        [12, -28, 8],
        [7, -14, 34],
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
        JSON.stringify({ version: 1, age: 2, buildings }),
      );
    });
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
        path:
          "test-results/screenshots/medieval-" + label + "-" + mode + ".png",
      });
    };
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      await p.waitForTimeout(750);
    };
    const at = (x, z) =>
      p.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
    const workers = async () => {
      await p.keyboard.press("Escape");
      await p.keyboard.press("F1");
    };
    const select = async (id, button = "left") => {
      const b = await p.evaluate(
        (id) =>
          window.__rts.selectableBuildings.find((b) => b.key === "built:" + id),
        id,
      );
      await p.mouse.click(b.screenX, b.screenY, { button });
      if (button === "left")
        await p.waitForFunction(
          (id) => window.__rts.selectedBuilding === "built:" + id,
          id,
          { timeout: 3500 },
        );
    };
    const build = async (name, x, z) => {
      await workers();
      const id = await p.evaluate(() => window.__rts.buildings.length);
      await p.click("#build-" + name);
      const a = await at(x, z);
      await p.mouse.move(a.x, a.y);
      await p.waitForTimeout(160);
      const placement = await p.evaluate(() => window.__rts.placement);
      assert.ok(placement?.valid, name + " " + JSON.stringify(placement));
      await p.mouse.click(a.x, a.y);
      await p.waitForFunction(
        (id) => window.__rts.buildings[id]?.progress === 1,
        id,
        { timeout: 18000 },
      );
      return id;
    };
    const train = async (id, name, kind) => {
      await select(id);
      const btn = p.locator("#train-" + name);
      await btn.locator("img").waitFor();
      const index = await p.evaluate(() => window.__rts.units.length);
      await shot(name);
      await btn.click();
      await p.waitForFunction(
        (kind) => window.__rts.units.at(-1)?.kind === kind,
        kind,
        { timeout: 10000 },
      );
      await p.keyboard.press("Escape");
      return index;
    };
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () => window.__rts.buildings.length === 8 && window.__rts.age === 2,
      );
      for (const r of [
        "wood",
        "stone",
        "wood",
        "stone",
        "wood",
        "stone",
        "bronze",
        "iron",
        "iron",
      ])
        await p.click("#dev-" + r);
      await pan(-4, 12);
      await workers();
      assert.ok(await p.isHidden("#build-keep"));
      await select(5);
      assert.equal(await p.locator(".next-units img").count(), 2);
      await shot("research");
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 3, null, {
        timeout: 25000,
      });
      assert.ok(await p.isDisabled("#dev-advance"));
      await pan(4, 8);
      await workers();
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        15,
      );
      await shot("menu");
      const keep = await build("keep", 0, 12);
      const knight = await train(keep, "knight", 8);
      assert.equal(
        await p.evaluate((id) => window.__rts.units[id].kind, knight),
        8,
      );
      await pan(-6, 21);
      const mill = await build("sawmill", -6, 24);
      await select(mill);
      await p.waitForFunction(
        () =>
          document
            .querySelector("#workplace-info")
            .textContent.includes("+60%"),
        null,
        { timeout: 5000 },
      );
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRange().radius),
        20,
      );
      await shot("sawmill");
      const vacant = p.locator(
        `.world-badge.unstaffed[data-building="${mill}"]`,
      );
      assert.equal(await vacant.count(), 0);
      for (let i = 0; i < 3; i++) {
        await p.locator("#workplace-slots button:visible").last().click();
        await p.waitForFunction(
          (n) =>
            document.querySelector("#workplace-count").textContent ===
            n + " / 3",
          2 - i,
          { timeout: 3500 },
        );
      }
      await vacant.waitFor({ state: "visible" });
      await p.locator("#workplace-warning").waitFor();
      await p.click("#assign-idle");
      await vacant.waitFor({ state: "detached" });
      await p.keyboard.press("Escape");
      await pan(-6, 10);
      await shot("town");
      await pan(-21, 12);
      const trebuchet = await train(6, "trebuchet", 9);
      await pan(-24, 17);
      const siege = await p.evaluate((id) => window.__rts.units[id], trebuchet);
      await p.mouse.click(siege.screenX, siege.screenY);
      await p.waitForFunction(
        (id) => window.__rts.selected.includes(id),
        trebuchet,
        {
          timeout: 3500,
        },
      );
      await p.selectOption("#dev-enemy-kind", "8");
      await p.click("#dev-enemy");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().enemyInfo[0] === 8,
      );
      await pan(39, 13);
      const post = await p.evaluate(() => {
        const [x, z] = window.__rts.inspectCombat().enemies;
        return window.__rts.projectWorld(x, 1.35, z);
      });
      await p.mouse.click(post.x, post.y, { button: "right" });
      await p.waitForFunction(
        () => window.__rts.inspectCombat().enemies[3] < 420,
        null,
        { timeout: 18000 },
      );
      await p.mouse.move(700, 650);
      await shot("outpost");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().enemies[3] === 0,
        null,
        { timeout: 7000 },
      );
      await p.click("#dev-save-layout");
      await p.click("#layout-accept");
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.age === 3 &&
          window.__rts.buildings.length === 10 &&
          window.__rts.units.length === 8,
      );
      assert.deepEqual(
        await p.evaluate(() =>
          window.__rts.buildings.slice(-2).map((b) => b.kind),
        ),
        [13, 14],
      );
      assert.deepEqual(errors, []);
      console.log(
        "Medieval advancement, keep, sawmill staffing, knight and trebuchet passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          toast: document.querySelector("#toast").textContent,
          selection: window.__rts.selected,
          sites: window.__rts.buildings.map((b) => [
            b.kind,
            b.x,
            b.z,
            b.progress,
          ]),
          age: window.__rts.age,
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
