import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { catalog } from "../scripts/support/roster.mjs";
import { useTool } from "./support/toolbar.mjs";
import "./support/output.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(11000);
    try {
      const base = process.env.BASE_URL || "http://127.0.0.1:4173/";
      for (const age of [0, 4, 5, 6]) {
        const id = catalog.towns[age].id;
        await page.goto(
          base +
            "?map=river&seed=0&raids=off&demo=" +
            id +
            (gl ? "&renderer=webgl" : ""),
        );
        await page.waitForFunction(
          () => window.__rts?.selectableBuildings.length >= 8,
          null,
          { timeout: 35000 },
        );
        const point = await page.evaluate(() => {
          const game = window.__rts;
          const hall = game.buildings.find((b) => b.kind === 4);
          return game.selectableBuildings.find(
            (b) => b.key === "built:" + hall.id,
          );
        });
        await page.mouse.click(point.screenX, point.screenY);
        await page.waitForSelector("#government-controls");
        const table = page.locator("#age-requirements");
        if (age === 6) {
          assert.ok(await table.isHidden());
          assert.match(
            await page.innerText("#advance-age"),
            /Modern Age reached/,
          );
          continue;
        }
        await table.waitFor();
        const check = async () => {
          const { stock, rows } = await page.evaluate(() => ({
            stock: window.__rts.stock,
            rows: Array.from(
              document.querySelectorAll("#age-requirements tbody tr"),
              (row) => Array.from(row.cells, (cell) => cell.textContent),
            ),
          }));
          const format = (n) => Math.floor(n + 0.001).toLocaleString("en-US");
          const expected = catalog.AGES[age].cost.flatMap((n, i) => {
            const have = stock[i] ?? 0,
              need = Math.ceil(n - have - 0.001);
            return n
              ? [
                  [
                    catalog.GOODS[i],
                    format(have) + " / " + format(n),
                    need > 0 ? format(need) : "✓ Ready",
                  ],
                ]
              : [];
          });
          assert.deepEqual(rows, expected);
        };
        await check();
        assert.ok(await page.isDisabled("#advance-age"));
        if (!gl)
          await page.screenshot({
            path: "test-results/screenshots/requirements-" + id + ".png",
            clip: { x: 828, y: 82, width: 452, height: 598 },
          });
        await useTool(page, "#dev-all");
        await page.waitForSelector("#advance-age:enabled");
        await check();
        await page.click("#advance-age");
        await page.waitForSelector("#age-progress-fill", { state: "visible" });
        assert.ok(await table.isHidden());
        console.log(id, "live requirements and progress passed");
      }
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
