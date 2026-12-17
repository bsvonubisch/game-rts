import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import "./support/output.mjs";

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const base = process.env.BASE_URL || "http://127.0.0.1:4173/";
    for (const [kind, count] of [
      ["triad", 2],
      ["crossroads", 3],
    ]) {
      await p.goto(base);
      await p.click("#single-player");
      await p.click("#match-options summary");
      await p.click('#map-list [data-map="' + kind + '"]');
      await p.selectOption("#map-town", "rail");
      await p.uncheck("#map-raids");
      assert.ok(await p.isChecked("#map-match"));
      if (mode === "gpu")
        await p.screenshot({
          path: "test-results/screenshots/" + kind + "-picker.png",
        });
      await p.click("#map-start");
      await p.waitForFunction(
        (k) =>
          window.__rts?.mapKind === k &&
          window.__rts?.age === 6 &&
          window.__rts?.units.length >= 192,
        kind,
        { timeout: 50000 },
      );
      const report = await p.evaluate(() => {
        const game = window.__rts;
        const { rivalAges, sides, battle, enemyInfo } = game.inspectCombat();
        return {
          rivalAges,
          created: game.inspectCombat().visuals.created,
          raids: battle[3],
          sites: game.buildings.length,
          armies: rivalAges.map((_, i) =>
            sides.flatMap((f, j) =>
              (f & 3) === i + 1 ? [enemyInfo[j * 3]] : [],
            ),
          ),
        };
      });
      assert.deepEqual(report.rivalAges, Array(count).fill(6));
      assert.equal(report.raids, 0);
      assert.ok(
        report.created < report.armies.flat().length / 2,
        "An active radar must not instantiate whole distant towns",
      );
      assert.equal(report.sites, 221);
      for (const army of report.armies) {
        assert.ok(army.length >= 413);
        assert.equal(army.filter((k) => k === 84).length, 2);
        assert.equal(army.filter((k) => k === 85).length, 1);
        assert.equal(army.filter((k) => k === 35).length, 1);
      }
      await clickMinimap(
        p,
        kind === "triad" ? 0 : -84,
        kind === "triad" ? -90 : -86,
      );
      await p.waitForTimeout(1100);
      await p.screenshot({
        path: "test-results/screenshots/" + kind + "-" + mode + ".png",
      });
      // A large mixed force must keep the selection title readable.
      await p.keyboard.press("F2");
      const summary = p.locator("#unit-composition");
      await summary.waitFor({ state: "visible" });
      const heading = p.locator("#unit-title");
      assert.match(await heading.innerText(), /^\d+ units$/);
      assert.equal(
        await heading.evaluate((h) => getComputedStyle(h).overflowY),
        "visible",
      );
      await summary.hover();
      const names = summary.locator(".unit-manifest");
      await names.waitFor({ state: "visible" });
      assert.match(await names.innerText(), /tank/i);
      assert.match(await names.innerText(), /carrier/i);
      const fullCount = await names
        .locator("b")
        .evaluateAll((nodes) =>
          nodes.reduce((total, node) => total + Number(node.textContent), 0),
        );
      assert.equal(fullCount, parseInt(await heading.innerText(), 10));
      await p.keyboard.press("F1");
      await summary.waitFor({ state: "hidden" });
      assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
      assert.deepEqual(errors, []);
      console.log(
        mode,
        kind,
        report.rivalAges,
        report.armies.map((a) => a.length),
      );
    }
    await p.close();
  }
} finally {
  await browser.close();
}
