import { useTool } from "./support/toolbar.mjs";
import { ageTown } from "./support/age-town.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(16000);
    const { errors, shot, pan, select, workers, build } = await ageTown(
      p,
      mode,
      5,
      "modern",
      12,
    );
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const town = JSON.parse(localStorage.getItem(key));
        town.technologies = 2 ** 37 - 1;
        for (const [kind, x, z] of [
          [22, 0, 28],
          [15, 10, 28],
        ])
          town.buildings.push({
            kind,
            x,
            z,
            rotation: 0,
            progress: 1,
            health: 1,
          });
        localStorage.setItem(key, JSON.stringify(town));
      });
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.age === 5);
      await useTool(p, "#dev-all");
      await pan(-10, 6);
      await select(5);
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 6, null, {
        timeout: 35000,
      });
      assert.ok(await p.isDisabled("#dev-advance"));
      await workers();
      await pan(-6, 21);
      await build("power", 0, 12);
      await p.keyboard.press("Escape");
      await select(10);
      assert.match(
        await p.innerText("#grid-status"),
        /1 production site powered/,
      );
      await shot("power");
      await select(8);
      assert.match(await p.innerText("#training-status"), /Power \+25%/);
      assert.match(await p.innerText("#train-tractor"), /Freight truck/);
      await select(9);
      assert.ok(await p.isVisible("#research-37"));
      assert.ok(await p.isVisible("#research-38"));
      await shot("academy");
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("first-dawn.layout.v1")).age === 6,
      );
      await useTool(p, "#dev-load-layout");
      await p.check("#layout-match-rival");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.inspectCombat().rival.at(-1) === 6 &&
          window.__rts.buildings.some((b) => b.kind === 32),
        null,
        { timeout: 30000 },
      );
      assert.deepEqual(errors, []);
      console.log(
        "Modern progression, power, research, restore and rival passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
