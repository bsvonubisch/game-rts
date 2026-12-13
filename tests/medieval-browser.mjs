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
    const {
      errors,
      shot,
      pan,
      at,
      workers,
      select,
      build,
      train,
      attackOutpost,
    } = await ageTown(p, mode, 2, "medieval");
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () => window.__rts.buildings.length === 8 && window.__rts.age === 2,
      );
      for (const r of [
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
      assert.ok(await p.isHidden("#build-keep"));
      await select(5);
      assert.equal(await p.locator(".next-units img").count(), 2);
      await shot("research");
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 3, null, {
        timeout: 25000,
      });
      assert.ok(await p.isEnabled("#dev-advance"));
      assert.match(await p.textContent("#advance-age"), /Gunpowder/);
      await pan(4, 8);
      await workers();
      await p.click("#open-build");
      assert.equal(
        await p.locator(".building-buttons button:visible").count(),
        19,
      );
      await shot("menu");
      const keep = await build("keep", 0, 12);
      const knight = await train(keep, "knight", 8);
      assert.equal(
        await p.evaluate((id) => window.__rts.units[id].kind, knight),
        8,
      );
      await pan(-6, 21);
      const mill = await build("sawmill", -6, 24);
      await select(mill);
      await p.waitForFunction(
        () =>
          document
            .querySelector("#workplace-info")
            .textContent.includes("+60%"),
        null,
        { timeout: 5000 },
      );
      assert.equal(await p.textContent("#workplace-count"), "3 / 3");
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRange().radius),
        20,
      );
      assert.deepEqual(
        await p.evaluate(() => window.__rts.inspectRange().affected),
        [7],
      );
      assert.match(await p.innerText("#freight-status"), /Lodges .*1 in range/);
      await shot("sawmill");
      const vacant = p.locator(
        `.world-badge.unstaffed[data-building="${mill}"]`,
      );
      assert.equal(await vacant.count(), 0);
      for (let i = 0; i < 3; i++) {
        await p.locator("#workplace-slots button:visible").last().click();
        await p.waitForFunction(
          (n) =>
            document.querySelector("#workplace-count").textContent ===
            n + " / 3",
          2 - i,
          { timeout: 3500 },
        );
      }
      await vacant.waitFor({ state: "visible" });
      await p.locator("#workplace-warning").waitFor();
      await p.click("#assign-idle");
      await vacant.waitFor({ state: "detached" });
      await p.keyboard.press("Escape");
      await pan(-6, 10);
      await shot("town");
      await pan(-21, 12);
      const trebuchet = await train(6, "trebuchet", 9);
      await attackOutpost(trebuchet);
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.age === 3 &&
          window.__rts.buildings.length === 10 &&
          window.__rts.units.length === 8,
      );
      assert.deepEqual(
        await p.evaluate(() =>
          window.__rts.buildings.slice(-2).map((b) => b.kind),
        ),
        [13, 14],
      );
      assert.deepEqual(errors, []);
      console.log(
        "Medieval advancement, keep, sawmill staffing, knight and trebuchet passed",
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
