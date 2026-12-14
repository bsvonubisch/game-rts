import "./support/output.mjs";
import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } }),
      errors = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.log(err.message);
    });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = (label) =>
      p.screenshot({
        path: "test-results/screenshots/maps-" + label + "-" + mode + ".png",
      });
    const ready = (kind) =>
      p.waitForFunction(
        (k) =>
          window.__rts?.ready &&
          window.__rts.mapKind === k &&
          window.__rts.units.length >= 8,
        kind,
        { timeout: 16000 },
      );
    const menu = () => useTool(p, "#dev-valley");
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/");
    await p.click("#single-player");
    await p.click("#match-options summary");
    await p.waitForSelector("#map-picker[open]", { timeout: 8000 });
    assert.equal(await p.locator("#map-list button").count(), 5);
    assert.equal(
      await p.locator("#map-list [aria-pressed=true]").getAttribute("data-map"),
      "plains",
    );
    await shot("picker");
    await p.click("#map-reroll");
    await p.uncheck("#map-raids");
    let seed;
    for (const kind of ["plains", "coast", "river"]) {
      if (kind !== "plains") await menu();
      await p.click('#map-list [data-map="' + kind + '"]');
      if (kind === "coast") await shot("coast-picker");
      await p.click("#map-start");
      await ready(kind);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectCombat().battle[3]),
        0,
      );
      assert.equal(
        await p.evaluate(() => window.__rts.buildings.length),
        kind === "river" ? 3 : 2,
      );
      assert.ok(
        Math.abs((await p.evaluate(() => window.__rts.camera.x)) - -76) < 1,
      );
      await p.keyboard.press("F1");
      await p.click("#open-build");
      assert.equal(await p.isVisible("#build-bridge"), kind === "river");
      await p.keyboard.press("Escape");
      await p.keyboard.press("Escape");
      if (kind === "plains") {
        await menu();
        await p.keyboard.press("Escape");
        await p.waitForFunction(
          () =>
            !document.querySelector("#map-picker").open &&
            document.querySelector("#paused-banner").hidden,
        );
        await useTool(p, "#dev-town");
        await p.click("#layout-accept");
        await p.waitForFunction(
          () => window.__rts.buildings.length === 10 && window.__rts.age === 2,
        );
        await useTool(p, "#dev-save-layout");
        seed = await p.evaluate(() => window.__rts.mapSeed);
        await p.waitForFunction(
          () => !document.querySelector("#dev-load-layout").disabled,
        );
      }
      if (kind === "coast") await useTool(p, "#dev-fog");
      await clickMinimap(p, 0, kind === "coast" ? -64 : 5);
      await p.waitForTimeout(540);
      await shot(kind);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRoads().waterLayers),
        2,
      );
    }
    await useTool(p, "#dev-load-layout");
    await p.click("#layout-accept");
    await ready("plains");
    await p.waitForFunction(
      () => window.__rts.age === 2 && window.__rts.buildings.length === 10,
    );
    assert.equal(await p.evaluate(() => window.__rts.mapSeed), seed);
    // Reproduce the refresh → Load layout workflow, including an old river
    // save that predates map IDs, with a bridge that must stay on the river.
    const root = process.env.BASE_URL || "http://127.0.0.1:4173/";
    await p.goto(root + "?seed=0&raids=off");
    await ready("river");
    await useTool(p, "#dev-town");
    await p.click("#layout-accept");
    await p.waitForFunction(() => window.__rts.age === 2);
    await useTool(p, "#dev-save-layout");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("first-dawn.layout.v1")).map ===
        "river",
    );
    const original = await p.evaluate(() => {
      const key = "first-dawn.layout.v1";
      const old = JSON.parse(localStorage.getItem(key));
      delete old.map;
      localStorage.setItem(key, JSON.stringify(old));
      return localStorage.getItem(key);
    });
    await p.reload();
    await ready("river");
    await useTool(p, "#dev-load-layout");
    assert.equal(await p.locator("#layout-maps button").count(), 5);
    await p.click('#layout-maps [data-map="coast"]');
    await p.check("#layout-match-rival");
    await shot("load");
    await p.click("#layout-accept");
    await ready("coast");
    await p.waitForFunction(
      () =>
        window.__rts.age === 2 &&
        window.__rts.buildings.length === 10 &&
        window.__rts.inspectCombat().rival.at(-1) === 2,
    );
    assert.ok(
      await p.evaluate(() =>
        window.__rts.inspectTowers().models.every((t) => t.crew === 4),
      ),
    );
    assert.equal(
      await p.evaluate(() => localStorage.getItem("first-dawn.layout.v1")),
      original,
    );
    await p.goto(root);
    await p.click("#single-player");
    await p.click('#map-list [data-map="plains"]');
    await p.click("#map-load");
    assert.equal(
      await p
        .locator("#layout-maps [aria-pressed=true]")
        .getAttribute("data-map"),
      "plains",
    );
    await p.click('#layout-maps [data-map="river"]');
    await p.click("#layout-accept");
    await ready("river");
    await p.waitForFunction(
      () => window.__rts.age === 2 && window.__rts.buildings.length === 11,
    );
    assert.deepEqual(errors, []);
    await p.close();
    console.log(
      "New map, cancel, terrain, fog, raids and cross-map save passed",
      mode,
    );
  }
} finally {
  await browser.close();
}
