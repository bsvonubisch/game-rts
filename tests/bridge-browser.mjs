import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route("**/sim.worker.js*", async (route) => {
  const r = await route.fetch();
  await route.fulfill({
    response: r,
    body:
      "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
      (await r.text()),
  });
});
try {
  await page.goto(
    process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off&seed=0&fog=off",
    {
      waitUntil: "networkidle",
    },
  );
  await page.waitForFunction(() => window.__rts.ready);
  await useTool(page, "#dev-wood");
  await useTool(page, "#dev-stone");
  const map = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(map, 34, 4));
  await page.locator("#battlefield").focus();
  await page.keyboard.press("F1");
  await page.locator("#build-bridge").click();
  const p = await page.evaluate(() => window.__rts.project(34, -4));
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(100);
  assert.equal(
    await page.evaluate(() => window.__rts.placement?.valid),
    true,
    "clear banks allow bridge placement",
  );
  assert.equal(
    await page.evaluate(() => window.__rts.exitVisible),
    false,
    "bridges do not recruit units",
  );
  const automatic = await page.evaluate(() => window.__rts.placement.span);
  assert.ok(automatic > 24);
  await page.getByRole("button", { name: "Lengthen bridge" }).click();
  assert.equal(
    await page.evaluate(() => window.__rts.placement.span),
    automatic + 2,
  );
  await page.getByRole("button", { name: "Auto fit" }).click();
  assert.equal(
    await page.evaluate(() => window.__rts.placement.span),
    automatic,
  );
  await page.mouse.move(p.x, p.y);
  await page.keyboard.press("]");
  assert.equal(
    await page.evaluate(() => window.__rts.placement.span),
    automatic + 2,
  );
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    () =>
      window.__rts.buildings.some(
        (b) => b.kind === 3 && !b.starting && b.progress === 1,
      ),
    null,
    { timeout: 20000 },
  );
  const bridge = await page.evaluate(() =>
    window.__rts.buildings.find((b) => b.kind === 3 && !b.starting),
  );
  const b = await page.evaluate(
    (id) =>
      window.__rts.selectableBuildings.find((b) => b.key === "built:" + id),
    bridge.id,
  );
  await page.mouse.click(b.screenX, b.screenY);
  assert.equal(
    await page.evaluate(() => window.__rts.selectedBuilding),
    "built:" + bridge.id,
  );
  assert.equal(await page.locator("#training-panel").isVisible(), false);
  await page.keyboard.press("Space");
  await page.mouse.move(650, 400);
  await page.mouse.wheel(0, -500);
  await page.keyboard.press("Escape");
  await page.mouse.move(200, 850);
  await fs.mkdir("test-results/screenshots", { recursive: true });
  await page.screenshot({ path: "test-results/screenshots/clay-bridge.png" });
  // Order a worker onto the finished deck; visual elevation must stay above the river.
  await page.keyboard.press("F1");
  const dest = await page.evaluate(() => window.__rts.project(34, -4));
  await page.mouse.click(dest.x, dest.y, { button: "right" });
  await page.waitForFunction(
    () =>
      window.__rts.units.some(
        (u) =>
          u.kind === 1 &&
          Math.abs(u.x - 34) < 2 &&
          Math.abs(u.z + 4) < 2 &&
          !u.moving,
      ),
    null,
    { timeout: 15000 },
  );
  const worker = await page.evaluate(() =>
    window.__rts.units.findIndex(
      (u) => u.kind === 1 && Math.abs(u.x - 34) < 2 && Math.abs(u.z + 4) < 2,
    ),
  );
  assert.ok(
    (
      await page.evaluate((id) => window.__rts.inspectArt(id).position, worker)
    )[1] > 0.6,
    "units stand on deck, not riverbed",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
  console.log(
    "PASS bridge preview, construction, selection, no recruitment panel, walkable raised deck",
  );
} finally {
  await browser.close();
}
