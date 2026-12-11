import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_EXECUTABLE ||
    (process.platform === "win32"
      ? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
      : undefined),
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fs.mkdir(".test-artifacts", { recursive: true });
await page.route("**/sim.worker.js", async (route) => {
  const response = await route.fetch();
  await route.fulfill({
    response,
    body:
      "const nativeInterval=globalThis.setInterval;globalThis.setInterval=(cb,delay)=>nativeInterval(()=>{for(let i=0;i<6;i++)cb();},delay);\n" +
      (await response.text()),
  });
});
const state = () => page.evaluate(() => window.__rts);
async function selectBuilding(id) {
  await page.waitForFunction(
    (id) =>
      window.__rts.selectableBuildings.some((b) => b.key === "built:" + id),
    id,
  );
  const b = (await state()).selectableBuildings.find(
    (b) => b.key === "built:" + id,
  );
  await page.mouse.click(b.screenX, b.screenY);
  assert.equal((await state()).selectedBuilding, "built:" + id);
}
async function point(x, z) {
  const p = await page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(100);
  return p;
}
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts?.ready && window.__rts.units.length === 8,
  );
  let s = await state();
  assert.equal(s.units.filter((u) => u.kind === 1).length, 4);
  assert.equal(s.units.filter((u) => u.kind === 0).length, 4);
  assert.deepEqual(
    s.buildings.map((b) => b.kind),
    [0, 1],
  );
  assert.ok(s.buildings.every((b) => b.x % 2 === 0 && b.z % 2 === 0));
  assert.deepEqual(s.housing, {
    population: 8,
    capacity: 8,
    housed: 8,
    needed: 0,
    available: 0,
  });
  for (const [id, title] of [
    ["info-wood", "Wood stock"],
    ["info-stone", "Stone stock"],
    ["info-population", "Your people"],
    ["housing-summary", "Settlement housing"],
  ]) {
    await page.locator("#" + id).click();
    assert.equal(await page.locator("#economy-info-title").innerText(), title);
    assert.ok(await page.locator("#economy-info").isVisible());
    assert.equal(await page.locator("#selection-panel").isVisible(), false);
    assert.equal(
      await page.locator("#" + id).getAttribute("aria-expanded"),
      "true",
    );
  }
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#economy-info").isVisible(), false);
  assert.equal(await page.locator(".topbar #fps").count(), 0);
  assert.equal(await page.locator(".dev-bar #fps").count(), 1);
  assert.ok(
    !/WASD|Rotate|Zoom/.test(await page.locator(".dev-bar").innerText()),
  );
  await page.locator("#dev-wood").click();
  await page.locator("#dev-stone").click();
  await page.waitForFunction(
    () => window.__rts.stock[0] === 500 && window.__rts.stock[1] === 500,
  );
  for (const kind of [1, 0, 2]) {
    const count = (await state()).units.length;
    await page.locator("#dev-unit").selectOption(String(kind));
    await page.locator("#dev-spawn").click();
    await page.waitForFunction(
      (n) => window.__rts.units.length === n,
      count + 1,
    );
    assert.equal((await state()).units[count].kind, kind);
  }
  assert.equal((await state()).housing.needed, 3);
  checks.push(
    "small grid-aligned start, clickable economy details, FPS developer bar, grants and all unit types",
  );
  await page.locator("#reset").click();
  await page.waitForFunction(
    () => window.__rts.units.length === 8 && window.__rts.stock[0] === 0,
  );
  await selectBuilding(1);
  assert.ok(await page.locator("#demolish-building").isDisabled());
  assert.match(
    await page.locator("#demolish-building").getAttribute("title"),
    /delivering/,
  );
  await page.locator("#dev-wood").click();
  await page.locator("#dev-stone").click();
  await page.waitForFunction(() => window.__rts.stock[0] === 500);
  await page.keyboard.press("F1");
  await page.locator("#build-hut").click();
  await point(14.35, 3.55);
  s = await state();
  assert.equal(s.placement.mode, "grid");
  assert.ok(s.placement.gridVisible);
  assert.equal(s.placement.x % 2, 0);
  assert.equal(s.placement.z % 2, 0);
  await page.locator("#placement-free").click();
  s = await state();
  assert.equal(s.placement.mode, "free");
  assert.equal(s.placement.gridVisible, false);
  assert.ok(Math.abs(s.placement.x - 14.35) < 0.2);
  assert.ok(Math.abs(s.placement.z - 3.55) < 0.2);
  await page.keyboard.press("g");
  assert.equal((await state()).placement.mode, "grid");
  await page.keyboard.press("g");
  let p = await point(14.35, 3.55);
  const expected = (await state()).placement;
  assert.ok(expected.valid);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    () =>
      window.__rts.buildings.length === 3 &&
      window.__rts.buildings[2].progress === 1,
    null,
    { timeout: 15000 },
  );
  s = await state();
  assert.ok(Math.abs(s.buildings[2].x - expected.x) < 0.001);
  assert.ok(Math.abs(s.buildings[2].z - expected.z) < 0.001);
  assert.equal(s.housing.capacity, 16);
  await selectBuilding(2);
  await page.locator("#demolish-building").click();
  await page.waitForFunction(
    () =>
      window.__rts.buildings.length === 2 &&
      window.__rts.housing.capacity === 8,
  );
  assert.equal(await page.locator("#selection-panel").isVisible(), false);
  await selectBuilding(0);
  await page.locator("#demolish-building").click();
  await page.waitForFunction(
    () =>
      window.__rts.housing.capacity === 0 &&
      !window.__rts.buildings.some((b) => b.id === 0),
  );
  await page.keyboard.press("F1");
  await page.locator("#placement-grid").click();
  await page.locator("#build-hut").click();
  p = await point(-14, -10);
  assert.ok((await state()).placement.valid);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(
    () => window.__rts.buildings.find((b) => b.id === 0)?.progress === 1,
    null,
    { timeout: 15000 },
  );
  assert.equal(
    (await state()).buildings.find((b) => b.id === 0).starting,
    false,
  );
  assert.equal((await state()).housing.capacity, 8);
  checks.push(
    "grid/free toggle and grid visibility, fractional placement, housing removal, starting footprint rebuild and stable slot reuse",
  );
  await page.keyboard.press("F1");
  await page.locator("#build-storehouse").click();
  p = await point(-12, 26);
  assert.ok((await state()).placement.valid);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() =>
    window.__rts.buildings.some((b) => b.id === 2),
  );
  await page.locator("#pause").click();
  await selectBuilding(1);
  assert.ok(await page.locator("#demolish-building").isDisabled());
  await page.locator("#pause").click();
  await page.waitForFunction(
    () => window.__rts.buildings.find((b) => b.id === 2)?.progress === 1,
    null,
    { timeout: 15000 },
  );
  await page.waitForFunction(
    () => !document.getElementById("demolish-building").disabled,
  );
  await page.locator("#demolish-building").click();
  await page.waitForFunction(
    () => !window.__rts.buildings.some((b) => b.id === 1),
  );
  await selectBuilding(2);
  assert.ok(await page.locator("#demolish-building").isDisabled());
  checks.push(
    "original storehouse protected until replacement works; remaining storehouse stays protected",
  );
  await page.locator("#reset").click();
  await page.waitForFunction(
    () =>
      window.__rts.units.length === 8 && window.__rts.buildings.length === 2,
  );
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "docs/preview.png" });
  await page.locator("#housing-summary").click();
  await page.screenshot({ path: ".test-artifacts/settlement-details.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  const reset = await page.locator("#reset").boundingBox();
  assert.ok(reset.x + reset.width <= 1280);
  const bar = await page.locator(".dev-bar").boundingBox();
  assert.equal(bar.y + bar.height, 720);
  await page.screenshot({ path: ".test-artifacts/settlement-1280.png" });
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  await fs.writeFile(
    "settlement-validation.json",
    JSON.stringify({ passed: true, clockMultiplier: 6, checks }, null, 2),
  );
  console.log(JSON.stringify({ passed: true, checks }, null, 2));
} catch (error) {
  console.error(error);
  console.log(
    JSON.stringify(
      {
        checks,
        errors,
        state: await page.evaluate(() => ({
          buildings: window.__rts.buildings,
          placement: window.__rts.placement,
          selected: window.__rts.selected,
          selectedBuilding: window.__rts.selectedBuilding,
          stock: window.__rts.stock,
        })),
      },
      null,
      2,
    ),
  );
  await page.screenshot({ path: ".test-artifacts/settlement-failure.png" });
  process.exitCode = 1;
} finally {
  await browser.close();
}
