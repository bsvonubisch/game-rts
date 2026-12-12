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
      await p.mouse.click(
        b.x + ((x + 56) / 112) * b.width,
        b.y + ((56 - z) / 112) * b.height,
      );
      await p.waitForTimeout(500);
    };
    const select = async (id, button = "left") => {
      const b = await p.evaluate(
        (id) =>
          window.__rts.selectableBuildings.find((b) => b.key === "built:" + id),
        id,
      );
      await p.mouse.click(b.screenX, b.screenY, { button });
    };
    const done = (id) =>
      p.waitForFunction(
        (id) => window.__rts.buildings[id]?.progress === 1,
        id,
        { timeout: 15000 },
      );
    const build = async (name, x, z, id) => {
      await p.keyboard.press("F1");
      await p.click("#build-" + name);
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
      await p.click("#dev-wood");
      await p.click("#dev-stone");
      await p.keyboard.press("F1");
      assert.ok(await p.isDisabled("#build-mine"));
      await shot("workplace-menu");
      await build("forester", -8, 12, 3);
      await p.keyboard.press("F1");
      await select(3, "right");
      await p.waitForFunction(() => window.__rts.workerCounts.wood === 3);
      await p.waitForFunction(
        () => window.__rts.inspectWorkplaces()[25] > 0.55,
      );
      await p.mouse.move(656, 400);
      await shot("forestry");
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      await p.click("#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 1);
      assert.ok(await p.isDisabled("#build-mine"));
      await p.click("#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 2);
      await p.keyboard.press("F1");
      await p.click("#worker-stop");
      await build("mine", 2, 10, 4);
      await select(4);
      await p
        .locator("#mineral-options button")
        .last()
        .click({ timeout: 4000 });
      await p.click("#assign-idle");
      await p.waitForFunction(() => window.__rts.workerCounts.iron === 1);
      await p.keyboard.press("Space");
      await p.waitForTimeout(500);
      await p.mouse.move(924, 400);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(491, 420, { steps: 10 });
      await p.mouse.up({ button: "middle" });
      await p.mouse.wheel(0, -1130);
      await p.waitForTimeout(650);
      await shot("mining");
      assert.ok(
        await p.evaluate(
          () => window.__rts.inspectTerrain().excavatedVertices > 28,
        ),
      );
      await p.waitForFunction(() => window.__rts.stock[3] >= 10, undefined, {
        timeout: 15000,
      });
      await p.locator("#workplace-slots button:visible").first().click();
      await p.waitForFunction(() => window.__rts.workerCounts.idle === 3);
      await p.mouse.move(491, 420);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(924, 400, { steps: 10 });
      await p.mouse.up({ button: "middle" });
      await p.click("#dev-save-layout");
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await done(4);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectWorkplaces()[28]),
        3,
      );
      await pan(-4, 10);
      await select(4);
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
      await p.click("#demolish-building");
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
