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
    const { errors, shot, pan, select, build, train } = await ageTown(
      p,
      mode,
      1,
      "academy",
      18,
    );
    const expectQueue = async (ids) =>
      p.waitForFunction(
        (ids) => {
          const list = Array.from(
            document.querySelectorAll("#research-list li"),
            (el) => Number(el.dataset.project),
          );
          return (
            list.length === ids.length && list.every((v, i) => v === ids[i])
          );
        },
        ids,
        { timeout: 5000 },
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
      await useTool(p, "#dev-load-layout");
      // This fixture trains and assigns its own staff from the opening roster.
      await p.uncheck("#layout-with-staff");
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
      await useTool(p, "#dev-advance");
      await p.waitForFunction((a) => window.__rts.age === a, age);
    };
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await load(1);
      for (const r of ["wood", "stone", "bronze", "iron"])
        await useTool(p, "#dev-" + r);
      const site = await build("academy", -6, 24);
      await train(site, "researcher", 12);
      await select(site);
      assert.equal(await p.locator("#research-ages button:visible").count(), 1);
      assert.equal(await p.locator("#academy > button:visible").count(), 5);
      assert.equal(await p.isVisible("#train-engineer"), false);
      await study(4);
      await review("bronze", 1);
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await load(1);
      await select(site);
      await p.locator("#research-4.complete").waitFor();
      for (const r of ["wood", "stone", "bronze"])
        await useTool(p, "#dev-" + r);
      await train(site, "researcher", 12);
      await select(site);
      await p.click("#research-5");
      await p.click('[aria-label="Pause Masonry"]');
      await p.click("#research-6");
      await expectQueue([5, 6]);
      await advance(2);
      await select(site);
      await p.locator("#research-7:visible").waitFor();
      await p.click("#research-8");
      await expectQueue([5, 6, 8]);
      await p.click('[aria-label="Move up Reinforced wagons"]');
      await expectQueue([5, 8, 6]);
      await p.click('[aria-label="Move down Reinforced wagons"]');
      await expectQueue([5, 6, 8]);
      await p.click('[aria-label="Remove Herbal medicine"]');
      await expectQueue([5, 8]);
      await p.click('[aria-label="Resume Masonry"]');
      await p
        .locator(".world-badge.teaching")
        .first()
        .waitFor({ state: "attached" });
      await p.locator('[aria-label="Pause Masonry"]').waitFor();
      await shot("queue");
      await page(1);
      await p.locator("#research-5.complete").waitFor({ timeout: 80000 });
      await page(2);
      await p.locator("#research-8.complete").waitFor({ timeout: 80000 });
      await expectQueue([]);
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
        "Academy queue, automatic handoff, saved Bronze discoveries, advancement and earlier projects passed",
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
