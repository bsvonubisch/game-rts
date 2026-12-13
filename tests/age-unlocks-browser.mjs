import { useTool } from "./support/toolbar.mjs";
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
    // An isolated browser profile with a small Stone Age settlement and no hall.
    await p.addInitScript(() => {
      const buildings = [
        [0, -19, -1],
        [1, -10, -2],
        [0, -27, -1],
        [2, 8, -2],
        [3, 27 + Math.sin(13 * 0.065) * 5, 13],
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
          "test-results/screenshots/progression-" + label + "-" + mode + ".png",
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
      await p.click("#open-build");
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
    const build = async (name, x, z, endX = x) => {
      await workers();
      const id = await p.evaluate(() => window.__rts.buildings.length);
      await useTool(p, "#build-" + name);
      const a = await at(x, z);
      await p.mouse.move(a.x, a.y);
      await p.waitForTimeout(160);
      const placement = await p.evaluate(() => window.__rts.placement);
      assert.ok(placement?.valid, name + " " + JSON.stringify(placement));
      await p.mouse.down();
      if (endX !== x) {
        const b = await at(endX, z);
        await p.mouse.move(b.x, b.y, { steps: 9 });
        await shot("wall-preview");
        assert.ok(
          await p.evaluate(() => window.__rts.placement.valid),
          await p.innerText("#placement-banner"),
        );
      }
      await p.mouse.up();
      const count = Math.abs(endX - x) / 4 + 1;
      await p.waitForFunction(
        ([id, n]) =>
          window.__rts.buildings.length === id + n &&
          window.__rts.buildings.slice(id).every((b) => b.progress === 1),
        [id, count],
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
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.buildings.length === 5);
      for (const resource of [
        "wood",
        "stone",
        "wood",
        "stone",
        "bronze",
        "iron",
      ])
        await useTool(p, "#dev-" + resource);
      await pan(-2, 10);
      await workers();
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        5,
      );
      await shot("stone");
      const hall = await build("government", -10, 12);
      await workers();
      assert.ok(await p.isVisible("#build-forester"));
      assert.ok(await p.isHidden("#build-stable"));
      await p.keyboard.press("Escape");
      await select(hall);
      await shot("hall");
      assert.equal(await p.locator(".next-units img").count(), 4);
      await useTool(p, "#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 1);
      await workers();
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        13,
      );
      const clinic = await build("healer", 0, 12);
      await pan(4, 8);
      const stable = await build("stable", 14, 10);
      await train(3, "spear", 4);
      await train(clinic, "healer", 5);
      await useTool(p, "#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 2);
      await pan(-5, 17);
      await workers();
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        17,
      );
      await shot("iron");
      await pan(-12, 16);
      const workshop = await build("workshop", -28, 8);
      await pan(-5, 21);
      const mine = await build("mine", -14, 34);
      await build("wall", -10, 26, -2);
      await build("gate", 2, 26);
      await p.keyboard.press("Escape");
      await pan(10, 11);
      const cart = await train(stable, "cart", 6);
      await pan(-21, 12);
      const ram = await train(workshop, "ram", 7);
      await pan(1, 21);
      const u = await p.evaluate((id) => window.__rts.units[id], cart);
      await p.mouse.click(u.screenX, u.screenY);
      await p.waitForFunction((id) => window.__rts.selected.includes(id), cart);
      assert.equal(
        await p.getAttribute("#selected-portrait", "src"),
        "portraits/age-2-unit-6.png",
      );
      await select(mine, "right");
      await select(mine);
      await p.waitForFunction(() =>
        document
          .querySelector("#freight-status")
          .textContent.includes("Cart handles deliveries"),
      );
      assert.equal(await p.textContent("#workplace-count"), "1 / 1");
      await p.waitForFunction(() =>
        window.__rts.units.some((u) => u.kind === 6 && u.carry > 0),
      );
      await p.keyboard.press("Escape");
      await shot("town");
      await pan(-24, 17);
      const siege = await p.evaluate((id) => window.__rts.units[id], ram);
      await p.mouse.click(siege.screenX, siege.screenY);
      await p.waitForFunction((id) => window.__rts.selected.includes(id), ram, {
        timeout: 3500,
      });
      await useTool(p, "#dev-fog");
      await useTool(p, "#dev-enemy-kind", "8");
      await useTool(p, "#dev-enemy");
      await p.waitForFunction(() =>
        window.__rts
          .inspectCombat()
          .rival.some((v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15),
      );
      const marker = await p.evaluate(
        () =>
          (window.__rts
            .inspectCombat()
            .rival.findIndex(
              (v, i) => i >= 7 && (i - 7) % 4 === 0 && v === 15,
            ) -
            7) /
          4,
      );
      // The destination bank moves with the seed and river width.
      const [mx, mz] = await p.evaluate(
        (id) => window.__rts.inspectCombat().enemies.slice(id * 8, id * 8 + 2),
        marker,
      );
      await pan(mx, mz);
      const post = await p.evaluate((id) => {
        const [x, z] = window.__rts.inspectCombat().enemies.slice(id * 8);
        return window.__rts.projectWorld(x, 1.35, z);
      }, marker);
      await p.mouse.click(post.x, post.y, { button: "right" });
      await p.waitForFunction(
        (id) => window.__rts.inspectCombat().enemies[8 * id + 3] < 420,
        marker,
        { timeout: 18000 },
      );
      await p.mouse.move(700, 650);
      await shot("outpost");
      await p.waitForFunction(
        (id) => window.__rts.inspectCombat().enemies[8 * id + 3] === 0,
        marker,
        { timeout: 7000 },
      );
      assert.deepEqual(errors, []);
      console.log(
        "Age unlocks, production, wall drag, freight and outpost attack passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          toast: document.querySelector("#toast")?.textContent,
          selection: window.__rts.selected.map((i) => window.__rts.units[i]),
          enemies: window.__rts
            .inspectCombat()
            .enemies.filter((_, i) => i % 8 < 2),
          freight: window.__rts.units.filter(
            (u) => u.kind === 6 || u.kind === 1,
          ),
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
