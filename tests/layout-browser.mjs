import { useTool } from "./support/toolbar.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { browserExecutable } from "./support/browser.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.goto("http://127.0.0.1:4173/?raids=off");
    const ready = () =>
      p.waitForFunction(
        () => window.__rts?.ready && window.__rts.buildings.length === 3,
      );
    const town = () =>
      p.waitForFunction(
        () =>
          window.__rts?.age === 2 &&
          window.__rts.buildings.length === 11 &&
          window.__rts.inspectSmoke().length === 5,
      );
    const sites = () => p.evaluate(() => window.__rts.buildings);
    await ready();
    assert.ok(await p.isDisabled("#dev-load-layout"));
    await useTool(p, "#dev-town");
    await p.keyboard.press("Escape");
    await ready();
    await useTool(p, "#dev-town");
    assert.ok(await p.isChecked("#layout-match-rival"));
    await p.uncheck("#layout-match-rival");
    await p.click("#layout-accept");
    await town();
    const initial = await sites();
    const rivalAge = () =>
      p.evaluate(() => window.__rts.inspectCombat().rival.at(-1));
    assert.equal(await rivalAge(), 0);
    assert.equal(await p.evaluate(() => window.__rts.housing.capacity), 32);
    assert.ok(
      await p.evaluate(() =>
        window.__rts.inspectTowers().models.every((t) => t.crew === 4),
      ),
    );
    await p.waitForTimeout(2100);
    await p.screenshot({
      path:
        "test-results/screenshots/layout-" + (fallback ? "gl" : "gpu") + ".png",
    });
    await useTool(p, "#dev-save-layout");
    await p.waitForFunction(
      () => !document.querySelector("#dev-load-layout").disabled,
    );
    await p.reload();
    await ready();
    await useTool(p, "#dev-save-layout");
    assert.ok(await p.isHidden("#layout-match-rival"));
    await p.click('#layout-confirm button[value="no"]');
    // A live toggle overrides the initial URL even across a layout reset.
    await useTool(p, "#dev-raids");
    await p.waitForFunction(
      () => document.querySelector("#dev-raids").textContent === "Raids on",
    );
    await useTool(p, "#dev-load-layout");
    assert.ok(await p.isChecked("#layout-match-rival"));
    await p.screenshot({
      path:
        "test-results/screenshots/layout-match-" +
        (fallback ? "gl" : "gpu") +
        ".png",
    });
    await p.click("#layout-accept");
    await town();
    assert.deepEqual(await sites(), initial);
    assert.equal(await rivalAge(), 2);
    assert.equal(await p.innerText("#dev-raids"), "Raids on");
    await useTool(p, "#dev-raids");
    await useTool(p, "#dev-advance-rival");
    await p.waitForFunction(
      () => window.__rts.inspectCombat().rival.at(-1) === 3,
    );
    assert.equal(await p.evaluate(() => window.__rts.age), 2);
    assert.equal(await p.innerText("#dev-raids"), "Raids off");
    const model = await p.evaluate(() =>
      window.__rts.selectableBuildings.find((b) => b.key === "built:0"),
    );
    await p.mouse.click(model.screenX, model.screenY);
    await p.click("#move-building");
    const dest = await p.evaluate(() =>
      window.__rts.project(window.__rts.buildings[1].x + 7, 24),
    );
    await p.mouse.move(dest.x, dest.y);
    await p.mouse.wheel(0, 120);
    await p.waitForFunction(
      () =>
        window.__rts.placement?.valid && window.__rts.placement.rotation !== 0,
    );
    await p.mouse.click(dest.x, dest.y);
    await p.waitForFunction(() => window.__rts.buildings[0].rotation !== 0);
    const moved = (await sites())[0];
    const [x, , z] = await p.evaluate(
      () => window.__rts.inspectSmoke().find((s) => s.id === 0).origin,
    );
    const a = moved.rotation;
    assert.ok(
      Math.abs(x - moved.x + 1.4 * Math.cos(a) + 1.2 * Math.sin(a)) < 0.001,
    );
    assert.ok(
      Math.abs(z - moved.z - 1.4 * Math.sin(a) + 1.2 * Math.cos(a)) < 0.001,
    );
    await p.click("#demolish-building");
    await p.waitForFunction(() => window.__rts.inspectSmoke().length === 4);
    assert.deepEqual(errors, []);
    console.log(
      "Town, refresh, load, rotated chimney and demolition passed",
      await p.evaluate(() => window.__rts.renderer),
    );
    await p.close();
  }
} finally {
  await browser.close();
}
