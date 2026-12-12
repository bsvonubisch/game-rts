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
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    p.setDefaultTimeout(11000);
    const { errors, shot, pan, select, workers, build } = await ageTown(
      p,
      mode,
      4,
      "industrial",
      12,
    );
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const town = JSON.parse(localStorage.getItem(key));
        town.age = 5;
        town.technologies = 2 ** 37 - 1;
        localStorage.setItem(key, JSON.stringify(town));
      });
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.age === 5);
      await pan(-10, 6);
      await select(5);
      assert.match(await p.innerText("#advance-age"), /Industrial/);

      await p.waitForFunction(() => window.__rts.age === 5);
      await p.keyboard.press("Escape");
      await shot("city");
      await workers();
      await shot("crew");
      for (const r of [
        "coal",
        "wood",
        "stone",
        "iron",
        "wood",
        "stone",
        "metal",
      ])
        await p.click("#dev-" + r);
      await pan(-6, 21);
      await build("factory", 0, 28);
      await build("colliery", 0, 12);
      await build("academy", 10, 28);
      await p.keyboard.press("Escape");
      await select(10);
      await shot("research");
      assert.ok(await p.isVisible("#research-age-5"));
      await select(8);
      await shot("factory");
      await p.click("#train-tractor");
      await p.waitForFunction(() => window.__rts.units.length > 8, null, {
        timeout: 15000,
      });
      await shot("tractor");
      assert.ok(await p.isDisabled("#dev-advance"));
      assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
      assert.deepEqual(errors, []);
      console.log("Industrial town OK", mode);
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
