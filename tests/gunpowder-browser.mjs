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
      await ageTown(p, mode, 3, "gunpowder");
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.click("#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () => window.__rts.buildings.length === 8 && window.__rts.age === 3,
      );
      for (const r of [
        "wood",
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
        await p.click("#dev-" + r);

      await pan(-4, 12);
      await workers();
      assert.ok(await p.isHidden("#build-trade"));
      assert.ok(await p.isHidden("#build-academy"));
      assert.ok(await p.isHidden("#info-gunpowder"));
      await select(5);
      await shot("research");
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 4, null, {
        timeout: 35000,
      });
      assert.ok(await p.isDisabled("#dev-advance"));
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
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        17,
      );
      await shot("menu");
      const post = await build("trade", 0, 12);
      await select(post);
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      assert.ok(await p.isHidden("#resource-hint"));
      assert.equal(await p.textContent("#wood-worker-count"), "0");
      await p.waitForFunction(() => window.__rts.stock[4] >= 30);
      await shot("trade");
      await pan(-6, 21);
      const academy = await build("academy", -6, 24);
      await train(academy, "engineer", 10);
      await pan(-21, 12);
      const cannon = await train(6, "cannon", 11);
      await pan(6, 5);
      await train(3, "ranged", 3);
      await pan(-7, 12);
      await shot("town");
      await attackOutpost(cannon);
      await p.click("#dev-save-layout");
      await p.click("#layout-accept");
      await p.click("#dev-load-layout");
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
        [16, 15],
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
          toast: document.querySelector("#toast").textContent,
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
