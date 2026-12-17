import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const viewport of [
    { width: 1440, height: 960 },
    { width: 1280, height: 720 },
  ]) {
    const page = await browser.newPage({ viewport }),
      errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    if (viewport.width === 1280)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await page.goto(
      process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off",
      {
        waitUntil: "networkidle",
      },
    );
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    await page.waitForTimeout(600);
    assert.equal(await page.locator("#selection-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    assert.equal(await page.locator("#worker-panel").isVisible(), false);
    assert.equal(await page.locator("#training-panel").isVisible(), false);
    assert.equal(await page.locator(".scenario").count(), 0);
    const map = await page.locator(".minimap-panel").boundingBox(),
      bar = await page.locator(".topbar").boundingBox(),
      counts = await page.locator("#worker-summary").boundingBox();
    assert.ok(map.x < 30 && map.y >= bar.height && map.y < 120);
    assert.ok(
      counts.y >= bar.y && counts.y + counts.height <= bar.height + bar.y,
    );
    await page.screenshot({
      path: `test-results/screenshots/hud-empty-${viewport.width}.png`,
    });
    assert.equal(await page.innerText("#worker-total"), "3");
    assert.equal(await page.isVisible("#workers-menu"), false);
    await page.click("#workers-toggle");
    assert.equal(await page.isVisible("#cycle-wood"), true);
    await page.keyboard.press("Escape");
    assert.equal(await page.isVisible("#workers-menu"), false);
    assert.ok(await page.isVisible("#dev-toggle"));
    assert.equal(await page.isVisible("#stock-toggle"), false);
    await page.click("#dev-toggle");
    await page.click("#stock-toggle");
    await page.click("#dev-wood");
    await page.click("#dev-wood");
    await page.waitForFunction(() => window.__rts.stock[0] === 1000);
    await page.click("#layout-toggle");
    assert.equal(await page.isVisible("#dev-town"), true);
    assert.equal(await page.isVisible("#stock-menu"), false);
    await page.click("#cycle-idle");
    assert.equal(await page.isVisible("#layout-menu"), false);
    assert.equal(await page.locator("#selection-panel").isVisible(), true);
    assert.equal(await page.locator("#worker-panel").isVisible(), true);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    const panel = await page.locator("#selection-panel").boundingBox(),
      worker = await page.locator("#worker-panel").boundingBox();
    assert.ok(panel.x + panel.width <= worker.x);
    assert.ok(
      panel.y > viewport.height - 230 && worker.y > viewport.height - 230,
    );
    assert.ok(
      worker.y + worker.height <
        (await page.locator(".dev-bar").boundingBox()).y,
    );
    await page.click("#open-build");
    assert.ok(await page.isVisible("#build-hut"));
    await page.keyboard.press("Escape");
    assert.ok(!(await page.isVisible("#build-hut")));
    await page.click("#open-mine");
    assert.ok(await page.isVisible("#task-stone"));
    await page.keyboard.press("Escape");
    assert.ok(await page.isVisible("#task-wood"));
    assert.equal(
      await page
        .locator("#worker-panel")
        .evaluate((e) => e.closest(".hud") !== null),
      true,
    );
    await page.screenshot({
      path: `test-results/screenshots/hud-workers-${viewport.width}.png`,
    });
    await page.keyboard.press("F2");
    assert.equal(await page.locator("#worker-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), true);
    const orders = await page.locator("#orders-panel").boundingBox();
    assert.ok(orders.x > panel.x && orders.y > viewport.height - 245);
    await page.screenshot({
      path: `test-results/screenshots/hud-army-${viewport.width}.png`,
    });
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#selection-panel").isVisible(), false);
    assert.equal(await page.locator("#orders-panel").isVisible(), false);
    await page.locator("#help-toggle").click();
    assert.equal(await page.locator("#guide").isVisible(), true);
    await page.locator("#close-guide").click();
    await page.keyboard.press("Escape");
    for (let i = 1; i <= 5; i++) {
      await page.click("#dev-advance");
      await page.waitForFunction((age) => window.__rts.age === age, i);
    }
    await page.click("#workers-toggle");
    await page.waitForTimeout(350);
    await page.screenshot({
      path: `test-results/screenshots/hud-industrial-${viewport.width}.png`,
    });
    for (const selector of [".topbar", ".dev-bar"])
      assert.ok(
        await page
          .locator(selector)
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
    assert.ok(await page.isVisible("#cycle-coal"));
    await page.click("#stock-toggle");
    await page.waitForTimeout(150);
    await page.screenshot({
      path: `test-results/screenshots/hud-resources-${viewport.width}.png`,
    });
    assert.ok(await page.isVisible("#dev-coal"));
    await page.click("#dev-all");
    await page.waitForFunction(() => window.__rts.stock[0] >= 10000);
    await page.keyboard.press("Escape");
    for (const width of [viewport.width, 1600, 1120, 900]) {
      await page.setViewportSize({ ...viewport, width });
      assert.ok(
        await page
          .locator(".top-actions")
          .evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              [...el.querySelectorAll("button:not(.hidden)")].every(
                (b) => !b.clientWidth || b.scrollWidth <= b.clientWidth + 1,
              ),
          ),
      );
      assert.ok(await page.isVisible("#housing-summary"));
    }
    await page.locator("#raw-group .stock-heading").hover();
    await page.waitForSelector("#raw-list:popover-open");
    assert.equal(await page.locator("#raw-list button:visible").count(), 6);
    await page.click("#refined-group .stock-heading");
    await page.waitForSelector("#refined-list:popover-open");
    assert.equal(await page.locator("#refined-list button:visible").count(), 2);
    await page.locator("#refined-list button").first().click();
    await page.waitForSelector("#economy-info-title");
    assert.match(await page.innerText("#economy-info-title"), /metal/i);
    assert.deepEqual(errors, []);
    results.push({
      viewport,
      passed: true,
      checks: [
        "no empty selection panel",
        "minimap top left",
        "worker counts in top bar and tools on right",
        "selection and orders in the bottom dock",
        "deselect hides controls",
        "optional help",
      ],
    });
    await page.close();
  }
  await fs.writeFile(
    reportPath("hud-validation.json"),
    JSON.stringify({ passed: true, results }, null, 2),
  );
  console.log(JSON.stringify({ passed: true, results }, null, 2));
} catch (error) {
  console.error(error);
  for (const context of browser.contexts())
    for (const page of context.pages())
      await page.screenshot({
        path: "test-results/screenshots/hud-failure.png",
      });
  process.exitCode = 1;
} finally {
  await browser.close();
}
