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
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } });
    p.setDefaultTimeout(11000);
    const { errors, shot, pan, select, workers, build, at } = await ageTown(
      p,
      mode,
      4,
      "industrial",
      12,
    );
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const town = JSON.parse(localStorage.getItem(key));
        town.age = 5;
        town.buildings[6].kind = 18;
        town.buildings[0].kind = 16;
        town.technologies = 2 ** 37 - 1;
        localStorage.setItem(key, JSON.stringify(town));
      });
      await useTool(p, "#dev-load-layout");
      // This fixture trains and assigns its own staff from the opening roster.
      await p.uncheck("#layout-with-staff");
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
        await useTool(p, "#dev-" + r);
      await pan(-6, 21);
      await build("factory", 0, 28);
      await build("colliery", 0, 12);
      await build("academy", 10, 28);
      await p.keyboard.press("Escape");
      await select(10);
      await shot("research");
      assert.ok(await p.isVisible("#research-age-5"));
      await select(9);
      assert.match(await p.innerText("#tractor-instructions"), /Factory/);
      await p.click("#tractor-open");
      assert.ok(await p.isVisible("#train-tractor"));
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector("#train-tractor").getBoundingClientRect()
              .top <
            document
              .querySelector("#workplace-controls")
              .getBoundingClientRect().top,
        ),
      );
      await pan(-6, 21);
      await select(8);
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "3 / 4",
      );
      assert.match(await p.innerText("#staff-shortage"), /75%/);
      assert.doesNotMatch(await p.innerText("#assign-idle"), /Fully staffed/);
      assert.equal(await p.evaluate(() => window.__rts.workerCounts.wood), 0);
      await shot("factory");
      assert.equal(
        await p.locator('.short-staffed[data-building="8"]').textContent(),
        "3/4",
      );
      await p.selectOption("#dev-unit", "1");
      await p.click("#dev-spawn");
      await p.click("#assign-idle");
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "4 / 4",
      );
      assert.equal(
        await p.locator('.short-staffed[data-building="8"]').count(),
        0,
      );
      await p.locator("#workplace-slots button:visible").last().click();
      await p.waitForFunction(
        () =>
          document.querySelector("#workplace-count").textContent === "3 / 4",
      );

      await p.click("#train-tractor");
      await p.waitForFunction(() => window.__rts.units.length > 9, null, {
        timeout: 15000,
      });
      await shot("tractor");
      await p.keyboard.press("Escape");
      await pan(-18, 1);
      await p.keyboard.press("Escape");
      await shot("steelworks");
      await pan(1, 24);
      await workers();
      await p.click("#build-track");
      const a = await at(-10, 20),
        b = await at(2, 20);
      await p.mouse.move(a.x, a.y);
      await p.mouse.down();
      await p.mouse.move(b.x, b.y, { steps: 10 });
      await p.waitForTimeout(300);
      const line = await p.evaluate(() => window.__rts.placement);
      assert.ok(
        line?.valid &&
          line.line.length >= 4 &&
          line.line.every((t) => t.kind === 29),
        JSON.stringify(line),
      );
      await p.mouse.up();
      await p.waitForFunction(
        (n) =>
          window.__rts.buildings.length === 11 + n &&
          window.__rts.buildings.slice(11).every((b) => b.progress === 1),
        line.line.length,
      );
      await p.keyboard.press("Escape");
      await p.waitForTimeout(1900);
      await shot("rail");
      assert.ok(await p.isDisabled("#dev-advance"));
      assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
      assert.deepEqual(errors, []);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1",
          t = JSON.parse(localStorage.getItem(key));
        for (const [id, k] of [
          [0, 5],
          [1, 13],
          [2, 6],
          [3, 12],
          [5, 9],
          [6, 2],
          [7, 1],
        ])
          t.buildings[id].kind = k;
        t.buildings.push(
          ...[20, 30, 31].map((kind, i) => ({
            kind,
            x: -23 + 4 * i,
            z: 10,
            rotation: 0,
            progress: 1,
            health: 1,
          })),
        );
        localStorage.setItem(key, JSON.stringify(t));
      });
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.buildings[0]?.kind === 5);
      await pan(-16, 5);
      await shot("defenses");
      await workers();
      for (const id of ["statue", "torchbearer", "fountain"])
        assert.ok(await p.isVisible("#build-" + id), id);
      assert.match(await p.innerText("#build-statue"), /Bronze statue/);
      await p.keyboard.press("Escape");
      await select(1);
      assert.ok(!(await p.isVisible("#training-panel")));
      await select(2);
      assert.ok(await p.isVisible("#train-scout"));
      assert.ok(!(await p.isVisible("#train-cart")));
      assert.match(
        await p.innerText("#tractor-instructions"),
        /Steam tractors/,
      );
      await p.keyboard.press("Escape");
      await pan(6, 0);
      await select(3);
      assert.ok(await p.isVisible("#train-heavy"));
      assert.ok(!(await p.isVisible("#train-trebuchet")));
      await p.keyboard.press("Escape");
      await pan(-10, 12);
      await p.mouse.move(680, 420);
      for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -240);
      await p.waitForTimeout(500);
      await shot("roof");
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
