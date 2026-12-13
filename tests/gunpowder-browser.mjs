import { useTool } from "./support/toolbar.mjs";
import { ageTown } from "./support/age-town.mjs";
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
    const { errors, shot, pan, workers, select, build, train, attackOutpost } =
      await ageTown(p, mode, 3, "gunpowder", 16);
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () => window.__rts.buildings.length === 8 && window.__rts.age === 3,
      );
      for (const r of [
        "wood",
        "wood",
        "stone",
        "stone",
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
        await useTool(p, "#dev-" + r);

      await pan(-4, 12);
      await workers();
      await p.click("#open-build");
      assert.ok(await p.isHidden("#build-trade"));
      assert.ok(await p.isVisible("#build-academy"));
      assert.ok(await p.isHidden("#info-gunpowder"));
      await select(5);
      await shot("research");
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 4, null, {
        timeout: 35000,
      });
      assert.ok(await p.isEnabled("#dev-advance"));
      await p.click("#info-gunpowder");
      await shot("info");
      for (const width of [1280, 1440, 1600]) {
        await p.setViewportSize({ width, height: 960 });
        assert.ok(
          await p.evaluate(
            () =>
              document
                .querySelector(".top-actions")
                .lastElementChild.getBoundingClientRect().right <= innerWidth,
          ),
          "header fits at " + width,
        );
      }
      await p.setViewportSize({ width: 1440, height: 960 });
      await p.keyboard.press("Escape");
      await pan(4, 8);
      await workers();
      await p.click("#open-build");
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        21,
      );
      await shot("menu");
      await pan(-6, 21);
      const academy = await build("academy", -6, 24);
      await train(academy, "researcher", 12);
      await select(academy);
      for (const i of [0, 1, 2, 3]) {
        const project = p.locator("#research-" + i);
        await project.click();
        if (i === 1) await shot("projects");
        await p.waitForFunction(
          (i) =>
            document
              .getElementById("research-" + i)
              .classList.contains("complete"),
          i,
          { timeout: 125000 },
        );
      }
      await train(academy, "engineer", 10);
      await pan(4, 8);
      const post = await build("trade", 0, 12);
      await select(post);
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      assert.ok(await p.isHidden("#resource-hint"));
      assert.equal(await p.textContent("#wood-worker-count"), "0");
      await p.selectOption("#trade-from", "2");
      await p.selectOption("#trade-to", "4");
      await p.click("#trade-action");
      await p.waitForFunction(() => window.__rts.stock[4] >= 30);
      await p.click("#trade-action");
      await shot("trade");
      await pan(-6, 21);
      await select(academy);
      assert.equal(await p.locator("#academy .complete").count(), 4);
      await pan(-21, 12);
      const cannon = await train(6, "cannon", 11);
      await pan(6, 5);
      await train(3, "ranged", 3);
      await pan(-7, 12);
      await shot("town");
      await attackOutpost(cannon);
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.age === 4 &&
          window.__rts.buildings.length === 10 &&
          window.__rts.units.length === 8,
      );
      assert.deepEqual(
        await p.evaluate(() =>
          window.__rts.buildings.slice(-2).map((b) => b.kind),
        ),
        [15, 16],
      );
      await useTool(p, "#dev-wood");
      await useTool(p, "#dev-stone");
      await pan(2, 23);
      const refinery = await build("refinery", 4, 24);
      await select(refinery);
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "3 / 3",
      );
      assert.equal(await p.textContent("#gunpowder-count"), "0");
      await useTool(p, "#dev-sulfur");
      await p.waitForFunction(() => window.__rts.stock[4] > 0);
      await shot("refining");
      assert.ok(
        await p.evaluate(
          () => window.__rts.stock[5] + 2 * window.__rts.stock[4] === 500,
        ),
      );
      // Reuse a known clear footprint to check a fresh mine and a restored level-four one.
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1",
          layout = JSON.parse(localStorage.getItem(key));
        Object.assign(layout.buildings[7], { kind: 8, mineLevel: 1 });
        localStorage.setItem(key, JSON.stringify(layout));
      });
      const loadMine = async (tier) => {
        await useTool(p, "#dev-load-layout");
        await p.uncheck("#layout-with-staff");
        await p.click("#layout-accept");
        await p.waitForFunction(
          (t) => window.__rts.inspectWorkplaces()[79] === t,
          tier,
        );
        await pan(-16, 32);
        await select(7);
      };
      await loadMine(1);
      await useTool(p, "#dev-wood");
      await useTool(p, "#dev-stone");
      await useTool(p, "#dev-iron");
      for (const tier of [2, 3, 4]) {
        await p.click("#mine-upgrade");
        await p.waitForFunction(
          (t) => document.querySelectorAll("#mine-yield span").length === t,
          tier,
        );
      }
      assert.equal(await p.textContent("#workplace-count"), "0 / 4");
      await p.click("#assign-idle");
      await p.waitForFunction(() => window.__rts.stock[5] > 0);
      assert.equal(await p.textContent("#sulfur-worker-count"), "1");
      assert.equal(await p.textContent("#gunpowder-count"), "0");
      await shot("sulfur-mine");
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await loadMine(4);
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "0 / 4",
      );
      assert.deepEqual(errors, []);
      console.log(
        "Gunpowder research, imports, academy, foundry, ranged training and saved layout passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          toast: document.querySelector("#toast")?.textContent,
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
