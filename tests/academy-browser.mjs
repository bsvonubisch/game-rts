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
    const { errors, shot, pan, select, build, train } = await ageTown(
      p,
      mode,
      1,
      "academy",
    );
    const review = async (label, age) => {
      await p.waitForFunction(
        (a) => {
          const img = document.querySelector("#train-researcher img");
          return (
            img?.naturalWidth > 0 &&
            img.src.endsWith("age-" + a + "-unit-12.png")
          );
        },
        age,
        { timeout: 5000 },
      );
      await shot(label);
    };
    const page = async (age) => {
      await p.locator("#research-age-" + age).click();
      await p.waitForFunction(
        (a) =>
          document
            .querySelector("#research-age-" + a)
            .getAttribute("aria-pressed") === "true",
        age,
      );
    };
    const study = async (i) => {
      await p.click("#research-" + i);
      await p
        .locator(".world-badge.teaching")
        .first()
        .waitFor({ state: "attached" });
      await p
        .locator(".world-badge.study")
        .first()
        .waitFor({ state: "attached" });
      if (i === 4) await shot("working");
      await p.waitForFunction(
        (i) =>
          document
            .querySelector("#research-" + i)
            ?.classList.contains("complete"),
        i,
        { timeout: 95000 },
      );
    };
    const load = async (age) => {
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        (a) =>
          window.__rts.age === a &&
          window.__rts.units.length === 8 &&
          window.__rts.buildings.length >= 8,
        age,
      );
      await pan(-6, 21);
    };
    const advance = async (age) => {
      await p.click("#dev-advance");
      await p.waitForFunction((a) => window.__rts.age === a, age);
    };
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await load(1);
      for (const r of ["wood", "stone", "bronze", "iron"])
        await p.click("#dev-" + r);
      const site = await build("academy", -6, 24);
      await train(site, "researcher", 12);
      await select(site);
      assert.equal(await p.locator("#research-ages button:visible").count(), 1);
      assert.equal(await p.locator("#academy > button:visible").count(), 5);
      assert.equal(await p.isVisible("#train-engineer"), false);
      await study(4);
      await review("bronze", 1);
      await p.click("#dev-save-layout");
      await p.click("#layout-accept");
      await load(1);
      await select(site);
      await p.locator("#research-4.complete").waitFor();
      for (const r of ["wood", "stone", "bronze"]) await p.click("#dev-" + r);
      await train(site, "researcher", 12);
      await select(site);
      await p.click("#research-5");
      await advance(2);
      await select(site);
      await p.locator("#research-7:visible").waitFor();
      await page(1);
      await p.locator("#research-5.complete").waitFor({ timeout: 80000 });
      await page(2);
      await study(8);
      await review("iron", 2);
      await advance(3);
      await select(site);
      await study(10);
      await p.waitForFunction(() => window.__rts.housing.capacity === 20);
      await review("medieval", 3);
      await advance(4);
      await select(site);
      assert.equal(await p.locator("#research-ages button:visible").count(), 4);
      assert.equal(await p.locator("#academy > button:visible").count(), 6);
      await page(1);
      await study(6);
      await page(4);
      await review("gunpowder", 4);
      assert.deepEqual(errors, []);
      console.log(
        "Academy research, saved Bronze discoveries, advancement and earlier projects passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(errors);
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
