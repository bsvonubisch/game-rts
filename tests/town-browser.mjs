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
    p.setDefaultTimeout(7500);
    const { errors, shot, pan, select, build, workers } = await ageTown(
      p,
      mode,
      4,
      "town",
    );
    const checkBlocked = async (id, fragment) => {
      const btn = p.locator("#" + id);
      assert.ok(await btn.isDisabled(), id);
      await btn.scrollIntoViewIfNeeded();
      const b = await btn.boundingBox();
      await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await p.waitForFunction(
        (t) =>
          document.querySelector("#toast.visible")?.textContent.includes(t),
        fragment,
        { timeout: 2400 },
      );
    };
    const load = async () => {
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () => window.__rts.age === 4 && window.__rts.stock[0] === 0,
      );
    };
    try {
      await p.goto("http://127.0.0.1:4173/?raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.click("#sound-toggle");
      await p.waitForFunction(
        () => window.__rts.inspectAudio().loaded === 34,
        null,
        { timeout: 20000 },
      );
      await p.click("#sound-toggle");
      await checkBlocked("dev-spawn", "Housing full");
      await p.waitForFunction(
        () => window.__rts.inspectAudio().last === "knock",
        null,
        { timeout: 2000 },
      );
      assert.equal(await p.evaluate(() => window.__rts.units.length), 8);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const layout = JSON.parse(localStorage.getItem(key));
        layout.technologies = 1;
        localStorage.setItem(key, JSON.stringify(layout));
      });
      await load();
      await pan(-6, 21);
      await workers();
      await checkBlocked("build-statue", "30 more bronze");
      for (const r of ["wood", "stone", "iron", "bronze"])
        await useTool(p, "#dev-" + r);
      await build("flag", -14, 20);
      await build("statue", -10, 20);
      await build("garden", -6, 20);
      await p.keyboard.press("Escape");
      await shot("decorations");
      const mill = await build("smelter", 0, 28);
      await select(mill);
      await p.waitForFunction(() => window.__rts.stock[6] > 0);
      await checkBlocked("assign-idle", "Fully staffed");
      await shot("smelter");
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await load();
      await pan(4, 8);
      for (const r of ["wood", "stone", "iron", "bronze"])
        await useTool(p, "#dev-" + r);
      const post = await build("trade", 0, 12);
      await select(post);
      for (const [index, from, to] of [
        [0, 0, 6],
        [1, 1, 4],
        [2, 2, 5],
      ]) {
        await p.click("#route-" + index);
        await p.waitForFunction(
          (i) =>
            document
              .getElementById("route-" + i)
              .getAttribute("aria-pressed") === "true",
          index,
        );
        await p.selectOption("#trade-from", String(from));
        await p.selectOption("#trade-to", String(to));
        await p.click("#trade-action");
        await p.locator("#trade-from:disabled").waitFor();
      }
      await p.waitForFunction(() =>
        window.__rts.stock.slice(4).every((n) => n > 0),
      );
      await shot("routes");
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await load();
      await pan(4, 8);
      await select(post);
      await p.waitForFunction(
        () =>
          document.querySelectorAll("#trade-routes button.waiting").length ===
          3,
      );
      assert.match(await p.locator("#route-0").textContent(), /Metal/);
      await p.click("#route-1");
      await p.click("#trade-action");
      await p.waitForFunction(
        () =>
          document.querySelectorAll("#trade-routes button.waiting").length ===
          2,
      );
      assert.deepEqual(errors, []);
      console.log(
        "Smelting, disabled controls, ornaments, simultaneous trade and layout round trip passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(await p.locator("#toast").textContent(), errors);
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
