import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { catalog } from "../scripts/support/roster.mjs";
import { useTool } from "./support/toolbar.mjs";
import "./support/output.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 810 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(11000);
    try {
      const base = process.env.BASE_URL || "http://127.0.0.1:4173/";
      const url =
        base + "?map=river&seed=0&raids=off" + (gl ? "&renderer=webgl" : "");
      await page.goto(url);
      await page.waitForFunction(() => window.__rts?.units.length === 8, null, {
        timeout: 35000,
      });
      await useTool(page, "#dev-save-layout");
      const save = () =>
        page.evaluate(() => localStorage.getItem("first-dawn.layout.v1"));
      const previous = await save();
      assert.ok(previous);
      await useTool(page, "#layout-toggle");
      assert.equal(await page.locator("#town-list button").count(), 7);
      await page.waitForTimeout(200);
      if (!gl)
        await page.screenshot({
          path: "test-results/screenshots/towns-menu.png",
          clip: { x: 0, y: 240, width: 730, height: 570 },
        });
      await page.keyboard.press("Escape");
      for (let age = 0; age < 7; age++) {
        const town = catalog.townLayout(age);
        const item = "#dev-" + town.preset + "-city";
        await useTool(page, item);
        assert.equal(await page.isChecked("#layout-with-staff"), true);
        assert.equal(await page.isChecked("#layout-match-rival"), true);
        if (age === 4 && !gl)
          await page.screenshot({
            path: "test-results/screenshots/towns-preview.png",
            clip: { x: 340, y: 95, width: 760, height: 620 },
          });
        await page.click("#layout-accept");
        await page.waitForFunction(
          ([age, n]) =>
            window.__rts?.age === age && window.__rts.buildings.length === n,
          [age, town.buildings.length],
          { timeout: 22000 },
        );
        assert.equal(
          await page.evaluate(() => window.__rts.inspectCombat().rival.at(-1)),
          age,
        );
        const state = await page.evaluate(() => ({
          pop: window.__rts.units.length,
          fleet: window.__rts.units
            .filter((u) => u.kind === 20 || u.kind === 21)
            .map((u) => u.kind),
          cap: window.__rts.housing.capacity,
          towers: window.__rts.inspectTowers().models.map((t) => t.crew),
          alerts: Array.from(
            document.querySelectorAll(
              ".world-badge:is(.shortage,.unstaffed,.short-staffed)",
            ),
            (b) => b.title,
          ),
        }));
        assert.ok(
          state.pop > 8 && state.pop < state.cap,
          town.preset + " population " + state.pop + "/" + state.cap,
        );
        assert.deepEqual(state.fleet, age === 6 ? [20, 20, 21] : []);
        assert.ok(state.towers.every((crew) => crew === 4));
        assert.deepEqual(
          state.alerts,
          [],
          town.preset + " warnings " + state.alerts,
        );
        assert.equal(await save(), previous);
        if (!gl && [0, 3, 6].includes(age))
          await page.screenshot({
            path: "test-results/screenshots/town-" + town.preset + ".jpg",
            quality: 87,
          });
        console.log(town.preset, town.buildings.length, state.pop);
      }
      await useTool(page, "#dev-stone-city");
      await page.uncheck("#layout-with-staff");
      await page.click("#layout-accept");
      await page.waitForFunction(
        () =>
          window.__rts?.age === 0 &&
          document.querySelector(".world-badge.unstaffed"),
      );
      assert.equal(await save(), previous);
      // Start directly from the opening picker on a shuffled non-valley map.
      await page.goto(base);
      await page.click("#single-player");
      await page.click("#match-options summary");
      await page.selectOption("#map-town", "rail");
      for (const kind of ["plains", "coast", "river", "triad", "crossroads"]) {
        await page.click('#map-list [data-map="' + kind + '"]');
        assert.ok(
          await page.isEnabled("#map-start"),
          kind + " supports Rail City",
        );
      }
      await page.click('#map-list [data-map="plains"]');
      assert.ok(await page.isEnabled("#map-start"));
      await page.uncheck("#map-raids");
      assert.ok(await page.isChecked("#map-match"));
      if (!gl)
        await page.screenshot({
          path: "test-results/screenshots/towns-start.png",
        });
      await page.selectOption("#map-town", "iron");
      await page.click("#map-start");
      await page.waitForFunction(
        () =>
          window.__rts?.age === 2 &&
          window.__rts.mapKind === "plains" &&
          window.__rts.buildings.length === 101 &&
          window.__rts.inspectCombat().rival.at(-1) === 2,
        null,
        { timeout: 35000 },
      );
      assert.equal(await save(), previous);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
