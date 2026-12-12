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
    const { errors, shot, pan, select, workers } = await ageTown(
      p,
      mode,
      4,
      "industrial",
      12,
    );
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.age === 4);
      await pan(-10, 6);
      await select(5);
      assert.match(await p.innerText("#advance-age"), /Industrial/);
      await p.click("#dev-advance");
      await p.waitForFunction(() => window.__rts.age === 5);
      await p.keyboard.press("Escape");
      await shot("city");
      await workers();
      await shot("crew");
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
