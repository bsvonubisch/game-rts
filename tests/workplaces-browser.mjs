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
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(String(e));
      console.error(e.message);
    });
    const shot = (name) =>
      p.screenshot({
        path:
          "test-results/screenshots/" +
          name +
          (fallback ? "-gl" : "-gpu") +
          ".png",
      });
    const at = (x, z) =>
      p.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
    const pan = async (x, z) => {
      const b = await p.locator("#minimap").boundingBox();
      await p.mouse.click(...minimapPoint(b, x, z));
      // The selectable building positions are refreshed with the camera snapshot.
      await p.waitForFunction(
        ([x, z]) =>
          Math.hypot(window.__rts.camera.x - x, window.__rts.camera.z - z) <
          1.8,
        [x, z],
        { timeout: 3500 },
      );
      // Allow the post-load camera and hit targets to settle together.
      await p.waitForTimeout(600);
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
    const empty = (id) =>
      p.locator(`.world-badge.unstaffed[data-building="${id}"]`);
    const warning = p.locator("#workplace-warning");
    const done = (id) =>
      p.waitForFunction(
        (id) => window.__rts.buildings[id]?.progress === 1,
        id,
        { timeout: 15000 },
      );
    const build = async (name, x, z, id) => {
      await p.keyboard.press("F1");
      await useTool(p, "#build-" + name);
      const pt = await at(x, z);
      await p.mouse.move(pt.x, pt.y);
      await p.waitForTimeout(240);
      const placement = await p.evaluate(() => window.__rts.placement);
      assert.ok(placement?.valid, JSON.stringify(placement));
      await p.mouse.click(pt.x, pt.y);
      await done(id);
    };
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<5;i++)cb()},ms);\n" +
          (await r.text()),
      });
    });
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.units.length === 8,
      );
      await pan(-4, 10);
      await useTool(p, "#dev-wood");
      await useTool(p, "#dev-stone");
      await p.keyboard.press("F1");
      assert.ok(await p.isDisabled("#build-mine"));
      await shot("workplace-menu");
      assert.ok(await p.isHidden("#build-forester"));
      await useTool(p, "#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 1);
      await build("forester", -8, 12, 3);
      await select(3);
      await p.waitForFunction(() => window.__rts.workerCounts.wood === 3);
      await p.waitForFunction(
        () => window.__rts.inspectWorkplaces()[34] > 0.55,
      );
      await p.mouse.move(656, 400);
      await shot("forestry");
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      assert.equal(await p.locator(".world-badge.unstaffed").count(), 0);
      assert.ok(await warning.isHidden());
      assert.ok(await p.isDisabled("#build-mine"));
      await useTool(p, "#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 2);
      await p.keyboard.press("F1");
      await p.click("#worker-stop");
      await build("mine", 2, 10, 4);
      await empty(3).waitFor({ state: "visible" });
      await select(4);
      assert.equal(await p.textContent("#workplace-count"), "1 / 1");
      assert.deepEqual(await p.locator("#mine-yield span").allTextContents(), [
        "10 Stone",
      ]);
      await useTool(p, "#dev-wood");
      await useTool(p, "#dev-stone");
      for (const slots of [2, 3]) {
        await p.click("#mine-upgrade");
        await p.waitForFunction(
          (n) =>
            window.__rts.inspectWorkplaces()[49] === n &&
            document.querySelectorAll("#mine-yield span").length === n,
          slots,
        );
        await p.click("#assign-idle");
        await p.waitForFunction(
          (n) =>
            document.querySelector("#workplace-count").textContent ===
            n + " / " + n,
          slots,
        );
      }
      assert.equal(
        await p.locator("#mineral-options, #mine-yield button").count(),
        0,
      );
      assert.deepEqual(await p.locator("#mine-yield span").allTextContents(), [
        "4 Stone",
        "3 Bronze",
        "3 Iron",
      ]);
      const stocks = () => p.evaluate(() => window.__rts.stock.slice(1));
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "3 / 3",
      );
      for (let slots = 3; slots > 1; slots--) {
        await p.locator("#workplace-slots button:visible").last().click();
        await p.waitForFunction(
          (count) =>
            document.querySelector("#workplace-count").textContent ===
            count + " / 3",
          slots - 1,
          { timeout: 3500 },
        );
      }
      const before = await stocks();
      await p.waitForFunction(() => {
        const workers = window.__rts.workerCounts;
        return (
          workers.idle === 2 &&
          workers.stone === 1 &&
          workers.bronze === 1 &&
          workers.iron === 1
        );
      });
      await p.keyboard.press("Space");
      await p.waitForTimeout(500);
      await p.mouse.move(924, 400);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(491, 420, { steps: 10 });
      await p.mouse.up({ button: "middle" });
      await p.mouse.wheel(0, -1130);
      await p.waitForTimeout(650);
      await shot("mining");
      // Include the top of the upgraded headframe and its staffing badge.
      await p.mouse.wheel(0, 900);
      await pan(-4, 10);
      assert.ok(await warning.isHidden());
      assert.equal(await empty(4).count(), 0);
      assert.ok(
        await p.evaluate(
          () => window.__rts.inspectTerrain().excavatedVertices > 28,
        ),
      );
      await p.waitForFunction(
        (initial) => window.__rts.stock[3] > initial,
        before[2],
        {
          timeout: 15000,
        },
      );
      assert.deepEqual(await stocks(), [
        before[0] + 4,
        before[1] + 3,
        before[2] + 3,
      ]);
      await p.locator("#workplace-slots button:visible").first().click();
      await p.waitForFunction(() => window.__rts.workerCounts.idle === 3);
      await empty(4).waitFor({ state: "visible" });
      await warning.waitFor();
      assert.equal(await warning.textContent(), "No workers assigned");
      const badge = await empty(4).boundingBox();
      const name = await p.locator("#selected-building-label").boundingBox();
      assert.ok(!name || name.y + name.height <= badge.y);
      await shot("unstaffed-mine");
      await p.mouse.move(491, 420);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(924, 400, { steps: 10 });
      await p.mouse.up({ button: "middle" });
      await useTool(p, "#dev-save-layout");
      // Recreate a 0.22 layout selecting bronze. Loading it should still
      // produce a full mixed cargo, and any newly saved layout drops the field.
      const hasChoice = await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const layout = JSON.parse(localStorage.getItem(key));
        const mine = layout.buildings.find((b) => b.kind === 8);
        const present = "mineral" in mine;
        mine.mineral = 2;
        localStorage.setItem(key, JSON.stringify(layout));
        return present;
      });
      assert.equal(hasChoice, false);
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.buildings.length === 5 &&
          window.__rts.inspectWorkplaces()[41] === -1,
      );
      await done(4);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectWorkplaces()[40]),
        7,
      );
      await empty(4).waitFor({ state: "attached" });
      await pan(-4, 10);
      await p.waitForFunction(() =>
        window.__rts.selectableBuildings.some((b) => b.key === "built:4"),
      );
      await select(4);
      await warning.waitFor();
      assert.equal(await p.locator(".world-badge.unstaffed").count(), 2);
      await p.click("#assign-idle");
      await empty(4).waitFor({ state: "detached" });
      await warning.waitFor({ state: "hidden" });
      await p
        .locator('.world-badge.short-staffed[data-building="4"]')
        .waitFor({ state: "attached" });
      assert.match(
        await p.locator("#staff-shortage").textContent(),
        /33% staffed/,
      );
      await p.waitForFunction(() => window.__rts.stock[3] > 0);
      assert.deepEqual(await stocks(), [4, 3, 3]);
      await p.click("#move-building");
      const d = await at(-4, 24);
      await p.mouse.move(d.x, d.y);
      await p.waitForFunction(() => window.__rts.placement?.valid);
      await p.mouse.click(d.x, d.y);
      await p.waitForFunction(() => window.__rts.buildings[4].z === 24);
      assert.ok(
        await p.evaluate(
          () => window.__rts.inspectTerrain().maxGroundError < 0.01,
        ),
      );
      await p.locator("#workplace-slots button:visible").first().click();
      await empty(4).waitFor({ state: "attached" });
      await p.click("#demolish-building");
      await empty(4).waitFor({ state: "detached" });
      await p.waitForFunction(() => window.__rts.buildings.length === 4);
      assert.ok(
        await p.evaluate(
          () => window.__rts.inspectTerrain().maxGroundError < 0.01,
        ),
      );
      assert.equal(
        await p.evaluate(() => window.__rts.inspectTerrain().excavatedVertices),
        0,
      );
      assert.deepEqual(errors, []);
      console.log(
        "Lodge and mine construction, staffing, deliveries, layout, relocation and demolition passed",
        await p.evaluate(() => window.__rts.renderer),
      );
    } catch (e) {
      await shot("workplace-error");
      console.error(
        await p.evaluate(() => {
          const t = window.__rts;
          return [
            t?.age,
            t?.buildings,
            t?.workerCounts,
            t?.inspectWorkplaces?.(),
            t?.errors,
          ];
        }),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
