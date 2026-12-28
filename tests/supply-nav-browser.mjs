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
  const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(25000);
  await p.goto(
    (process.env.BASE_URL || "http://127.0.0.1:4173/") +
      "?map=crossroads&demo=rail&raids=off&seed=3279527557",
  );
  await p.waitForFunction(
    () => window.__rts?.ready && window.__rts.inspectGrid()[13] === 2,
  );
  await p.click("#dev-toggle");
  await p.click("#stock-toggle");
  await p.click("#dev-all");
  await p.keyboard.press("Escape");
  await p.click("#dev-toggle");
  await p.click("#grid-toggle");
  await p.click("#grid-panel [data-policy='2']");
  await p.waitForFunction(() => window.__rts.inspectGrid()[14] === 2);
  await p.keyboard.press("Escape");
  const issues = [];
  for (const width of [
    1920, 1600, 1440, 1366, 1280, 1120, 1024, 980, 900, 850, 800, 680, 622, 600,
    390, 320,
  ]) {
    const height = width < 1000 ? 670 : 840;
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(100);
    await p.screenshot({
      path: "test-results/screenshots/supply-" + width + ".jpg",
      clip: { x: 0, y: 0, width, height: width < 621 ? 152 : 106 },
      quality: 93,
    });
    const result = await p.evaluate(() => {
      const bar = document.querySelector(".topbar");
      const plate = bar.querySelector(".top-actions");
      const bounds = plate.getBoundingClientRect();
      const bad = [];
      const previous = [];
      for (const selector of [
        "#raw-group",
        "#refined-group",
        "#grid-power",
        "#dispatch-badge",
        "#housing-summary",
      ]) {
        const el = bar.querySelector(selector);
        if (!el?.offsetWidth) {
          bad.push(selector + " missing");
          continue;
        }
        const r = el.getBoundingClientRect();
        if (
          r.x < bounds.x ||
          r.right > bounds.right + 0.5 ||
          r.y < bounds.y ||
          r.bottom > bounds.bottom + 0.5
        )
          bad.push(selector + " outside");
        for (const [other, o] of previous) {
          if (
            r.x < o.right - 0.5 &&
            r.right > o.x + 0.5 &&
            r.y < o.bottom - 0.5 &&
            r.bottom > o.y + 0.5
          )
            bad.push(selector + " overlaps " + other);
        }
        previous.push([selector, r]);
      }
      for (const el of [
        plate,
        bar,
        ...plate.querySelectorAll(".stat-button,.stock-heading,.supply-stat"),
      ]) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          bad.push(
            (el.id || el.className) + " +" + (el.scrollWidth - el.clientWidth),
          );
      }
      return bad;
    });
    if (result.length) issues.push([width, ...result]);
  }
  console.log("Overflow checks", issues);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.click("#raw-group #info-oil");
  await p.waitForSelector("#grid-panel:popover-open");
  await p.click("#grid-panel [data-policy='3']");
  await p.waitForFunction(() => window.__rts.inspectGrid()[14] === 3);
  assert.ok(await p.isVisible("#grid-panel"));
  await p.keyboard.press("Escape");
  assert.ok(!(await p.isVisible("#grid-panel")));
  await p.click("#grid-power");
  await p.waitForSelector("#grid-panel:popover-open");
  await p.click("#workers-toggle");
  assert.ok(!(await p.isVisible("#grid-panel")));
  await p.click("#dispatch-badge");
  await p.waitForSelector("#dispatch[open]");
  await p.click("#dispatch-close");
  await p.setViewportSize({ width: 900, height: 670 });
  await p.click("#raw-group .stock-heading");
  const oilRow = p.locator("#raw-list button").filter({ hasText: "Oil" });
  await oilRow.click();
  await p.waitForSelector("#grid-panel:popover-open");
  assert.ok(!(await p.isVisible("#raw-list")));
  await p.keyboard.press("Escape");
  assert.ok(!(await p.isVisible("#grid-panel")));
  assert.deepEqual(errors, []);
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
