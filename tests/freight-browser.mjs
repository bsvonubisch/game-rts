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
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    p.setDefaultTimeout(11000);
    const {
      errors,
      shot,
      pan: panWorld,
      select,
    } = await ageTown(p, mode, 5, "freight", 4);
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.evaluate(() => {
        const buildings = [
          [0, -19, -1],
          [1, -10, -2],
          [0, -27, -1],
          [28, -20, 12],
          [28, 2, 12],
          [23, 12, 12],
          [14, -10, 12],
        ];
        for (let x = -18; x <= 2; x += 4) buildings.push([29, x, 20]);
        localStorage.setItem(
          "first-dawn.layout.v1",
          JSON.stringify({
            version: 1,
            age: 5,
            technologies: 2 ** 37 - 1,
            buildings: buildings.map(([kind, x, z]) => ({
              kind,
              x,
              z,
              rotation: 0,
              progress: 1,
              health: 1,
            })),
          }),
        );
      });
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      // Exercise manual rival catch-up separately from the loading defaults.
      await p.uncheck("#layout-match-rival");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts?.age === 5);
      await useTool(p, "#enemy-toggle");
      await shot("rival-menu");
      await useTool(p, "#dev-match-rival");
      await p.waitForFunction(
        () => window.__rts.inspectCombat().rival.at(-1) === 5,
      );
      assert.equal(await p.innerText("#dev-raids"), "Raids off");
      assert.ok(
        await p.evaluate(() =>
          window.__rts
            .inspectCombat()
            .enemyInfo.some((kind, i) => i % 3 === 0 && kind === 9),
        ),
      );
      await useTool(p, "#dev-all");
      await p.waitForFunction(
        () => document.querySelector("#coal-count").textContent === "10,000",
      );
      // Legacy layouts translate relative to the storehouse on each island.
      const home = await p.evaluate(() =>
        window.__rts.selectableBuildings.find((b) => b.key === "built:1"),
      );
      const pan = (x, z) => panWorld(home.x + x + 10, home.z + z + 2);
      await pan(-6, 13);
      await useTool(p, "#dev-staff");
      await p.waitForFunction(() => window.__rts.inspectRail()[5 * 4] === 14);
      await p.keyboard.press("Escape");
      await select(4);
      await p.waitForFunction(() => window.__rts.inspectRail()[4 * 4] === 11);
      const pickup = await p.evaluate(() => window.__rts.inspectRange());
      assert.deepEqual(pickup.radii, [10, 28, 18]);
      assert.deepEqual(pickup.affected, [11, 12, 5]);
      assert.match(
        await p.innerText("#freight-status"),
        /Storage .*receiving depot/,
      );
      await shot("shipment");
      await p.waitForFunction(() => window.__rts.inspectRail()[4 * 4 + 3] > 0);
      await p.waitForFunction(() =>
        document
          .querySelector("#workplace-info")
          .textContent.includes("delivered"),
      );
      assert.ok(
        await p.evaluate(
          () =>
            Number(
              document
                .querySelector("#coal-count")
                .textContent.replaceAll(",", ""),
            ) > 10000,
        ),
      );
      await p.keyboard.press("Escape");
      await select(3);
      await p.waitForFunction(() =>
        window.__rts.inspectRange().affected.includes(1),
      );
      assert.match(
        await p.innerText("#freight-status"),
        /Pickup .*other depot/,
      );
      await shot("receiving");
      await p.keyboard.press("Escape");
      await useTool(p, "#dev-unit", "1");
      await useTool(p, "#dev-spawn");
      await select(6);
      await p.click("#assign-idle");
      await p.waitForFunction(() =>
        [2, 4, 6].some((i) => window.__rts.inspectWorkplaces()[6 * 10 + i] > 0),
      );
      await p.keyboard.press("Escape");
      await pan(-10, 6);
      await useTool(p, "#dev-unit", "13");
      await useTool(p, "#dev-spawn");
      await p.waitForFunction(() =>
        window.__rts.units.some((u) => u.kind === 13),
      );
      await p.mouse.move(720, 455);
      for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -210);
      await shot("mill");
      for (let i = 0; i < 4; i++) await p.mouse.wheel(0, 210);
      await pan(1, 9);
      const tractor = await p.evaluate(() =>
        window.__rts.units.find((u) => u.kind === 13),
      );
      await p.mouse.click(tractor.screenX, tractor.screenY);
      await select(5, "right");
      await p.waitForFunction(() =>
        window.__rts.units.some((u) => u.kind === 13 && u.carry > 0),
      );
      await shot("loaded");
      await p.waitForFunction(() =>
        window.__rts.units.some((u) => u.kind === 13 && u.carry === 0),
      );
      assert.deepEqual(errors, []);
      console.log("Depot delivery + mill", mode);
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => [
          window.__rts?.inspectRail(),
          window.__rts?.buildings?.map((b) => b.kind),
          window.__rts?.errors,
        ]),
        errors,
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
