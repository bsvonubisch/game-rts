import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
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
const state = () => page.evaluate(() => window.__rts);
const orders = () => page.evaluate(() => window.__rts.inspectOrders());
const point = (x, z) =>
  page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
async function pan(x, z) {
  const b = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(b, x, z));
  await page.waitForTimeout(750);
}
async function select(id, double = false) {
  const u = (await state()).units[id];
  await pan(u.x, u.z);
  const p = (await state()).units[id];
  if (double) await page.mouse.dblclick(p.screenX, p.screenY);
  else await page.mouse.click(p.screenX, p.screenY);
}
async function move(x, z) {
  await pan(x, z);
  await page.keyboard.press("m");
  const p = await point(x, z);
  await page.mouse.click(p.x, p.y);
}
async function drag(x, z, tx, tz) {
  const a = await point(x, z),
    b = await point(tx, tz);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(b.x, b.y, { steps: 10 });
}
try {
  await fs.mkdir("test-results/screenshots", { recursive: true });
  if (process.env.FORCE_WEBGL)
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "gpu", { value: undefined }),
    );
  await page.route("**/sim.worker.js*", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      response: r,
      body:
        "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
        (await r.text()),
    });
  });
  await page.goto(
    process.env.BASE_URL || "http://127.0.0.1:4173/?seed=0&raids=off",
    {
      waitUntil: "networkidle",
    },
  );
  await page.waitForFunction(
    () => window.__rts.ready && window.__rts.units.length === 8,
  );
  await page.waitForTimeout(700);
  assert.deepEqual(
    (await page.evaluate(() => window.__rts.inspectCombat())).visuals
      .friendlyHealthBars,
    [true, true, true, true, true, false, false, false],
  );
  for (const [id, expected] of [
    [0, [0, 1]],
    [2, [2, 3]],
    [4, [4]],
    [5, [5, 6, 7]],
  ]) {
    await select(id, true);
    assert.deepEqual((await state()).selected, expected);
  }
  await select(0);
  assert.equal(
    await page.locator("#unit-health-value").innerText(),
    "100 / 100 HP",
  );
  assert.equal(
    await page.locator("#unit-health-bar").getAttribute("aria-valuenow"),
    "100",
  );
  await page.keyboard.press("Escape");
  await pan(-10, -2);
  let b = (await state()).selectableBuildings.find((b) => b.key === "built:1");
  await page.mouse.move(b.screenX, b.screenY);
  await page.waitForTimeout(200);
  assert.equal(await page.locator("#resource-hint").isVisible(), true);
  assert.equal(await page.locator("#selection-panel").isVisible(), false);
  await page.mouse.click(b.screenX, b.screenY);
  assert.equal(await page.locator("#unit-health").isVisible(), false);
  console.log("Selection, hover and healthy overhead bars passed");
  await pan(-6, 18);
  await page.keyboard.press("F2");
  await page.selectOption("#formation", "line");
  await drag(-6, 18, 0, 18);
  let preview = (await orders()).preview;
  assert.equal(preview.slots.length, 5);
  assert.ok(Math.abs(preview.angle - Math.PI / 2) < 0.01);
  assert.ok((await state()).units.every((u) => !u.moving));
  await page.screenshot({
    path: "test-results/screenshots/formation-facing.png",
  });
  await page.mouse.up({ button: "right" });
  await page.waitForFunction(
    () => window.__rts.inspectOrders().routes.length > 0,
  );
  await page.keyboard.press("p");
  await page.waitForTimeout(100);
  assert.ok((await orders()).routes.length > 0);
  await page.screenshot({
    path: "test-results/screenshots/movement-routes.png",
  });
  await page.keyboard.press("Escape");
  assert.ok(
    (await orders()).routes.length > 0,
    "routes persist after deselection",
  );
  await page.keyboard.press("p");
  // Routes may clear on deselection before the sampled unit positions refresh.
  // Wait for the army to actually arrive before inspecting its facing.
  await page.waitForFunction(
    () =>
      window.__rts.inspectOrders().routes.length === 0 &&
      window.__rts.units.slice(0, 5).every((u) => !u.moving && u.z > 11),
    null,
    { timeout: 20000 },
  );
  for (const u of (await state()).units.slice(0, 5))
    assert.ok(
      Math.abs(
        Math.atan2(
          Math.sin(u.angle - Math.PI / 2),
          Math.cos(u.angle - Math.PI / 2),
        ),
      ) < 0.02,
    );
  await page.keyboard.press("F2");
  await page.selectOption("#formation", "wedge");
  await pan(-6, 30);
  await drag(-6, 30, -6, 24);
  preview = (await orders()).preview;
  assert.equal(preview.slots.length, 5);
  await page.keyboard.press("Escape");
  await page.mouse.up({ button: "right" });
  assert.equal((await orders()).preview, null);
  assert.equal((await orders()).routes.length, 0);
  assert.equal((await state()).selected.length, 5);
  await drag(-6, 30, -6, 24);
  preview = (await orders()).preview;
  await page.mouse.up({ button: "right" });
  await page.waitForFunction(
    () => window.__rts.inspectOrders().routes.length > 0,
  );
  await page.waitForFunction(
    () =>
      window.__rts.inspectOrders().routes.length === 0 &&
      window.__rts.units.slice(0, 5).every((u) => !u.moving && u.z > 23),
    null,
    { timeout: 20000 },
  );
  for (const u of (await state()).units.slice(0, 5)) {
    assert.ok(Math.abs(Math.abs(u.angle) - Math.PI) < 0.02);
    assert.ok(
      preview.slots.some((p) => Math.hypot(u.x - p.x, u.z - p.z) < 1.2),
      "crowd avoidance keeps units near their preview slots",
    );
  }
  console.log("Line, wedge, direction, cancellation and routes passed");
  await page.locator("#reset").click();
  await page.click("#layout-accept");
  await page.waitForFunction(
    () => window.__rts.units.length === 8 && window.__rts.units[0].z < 10,
  );
  await page.keyboard.press("F2");
  await move(-42, -40);
  await page.keyboard.press("F1");
  await move(-42, -30);
  await page.waitForFunction(
    () => window.__rts.units.every((u) => !u.moving),
    null,
    { timeout: 25000 },
  );
  await select(5);
  await move(28, 13);
  await page.waitForFunction(
    () => !window.__rts.units[5].moving && window.__rts.units[5].x > 25,
    null,
    { timeout: 25000 },
  );
  await useTool(page, "#dev-enemy");
  await page.waitForFunction(() => window.__rts.units[5].hp < 60, null, {
    timeout: 25000,
  });
  await page.keyboard.press("p");
  await page.waitForTimeout(700);
  assert.ok(
    await page.evaluate(
      () => window.__rts.inspectCombat().visuals.friendlyHealthBars[5],
    ),
  );
  assert.match(
    await page.locator("#unit-health-status").innerText(),
    /paused/i,
  );
  await page.screenshot({
    path: "test-results/screenshots/injured-worker.png",
  });
  await move(0, 20);
  await page.keyboard.press("p");
  await page.waitForFunction(() => window.__rts.units[5].healing, null, {
    timeout: 20000,
  });
  await page.waitForFunction(() =>
    document.querySelector("#unit-health-status").classList.contains("healing"),
  );
  assert.match(
    await page.locator("#unit-health-status").innerText(),
    /Healing.*1 HP/,
  );
  await pan((await state()).units[5].x, (await state()).units[5].z);
  const badge = page.locator('.world-badge.healing[data-badge="healing:5"]');
  await badge.waitFor({ state: "visible" });
  await page.screenshot({ path: "test-results/screenshots/unit-healing.png" });
  // Follow the rendered HP bar, including frames between badge UI refreshes.
  const alignment = () =>
    badge.evaluate((el) => {
      const game = window.__rts;
      const bar = game.inspectCombat().visuals.friendlyBarGeometry[5];
      const p = game.projectWorld(...bar.position);
      const rect = el.getBoundingClientRect();
      const cross = el.querySelector("svg").getBoundingClientRect();
      return {
        x: bar.position[0],
        error: Math.max(
          Math.abs(rect.left + rect.width / 2 - p.x),
          Math.abs(rect.bottom + 5 - p.y),
          Math.abs(cross.left + cross.width / 2 - p.x),
          Math.abs(cross.top + cross.height / 2 - rect.top - rect.height / 2),
        ),
      };
    });
  const atRest = await alignment();
  assert.ok(atRest.error < 0.5);
  const destination = await point(-8, 24);
  await page.keyboard.press("m");
  await page.mouse.click(destination.x, destination.y);
  await page.mouse.wheel(0, -425);
  await page.keyboard.down("q");
  let moved = false;
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(45);
    const sample = await alignment();
    moved ||= Math.abs(sample.x - atRest.x) > 0.2;
    assert.ok(
      sample.error < 0.5,
      "Healing badge drifted by " + sample.error + "px",
    );
  }
  await page.keyboard.up("q");
  assert.ok(moved, "worker moved during healing");
  await page.screenshot({
    path:
      "test-results/screenshots/healing-motion-" +
      (await state()).renderer +
      ".png",
  });
  await page.keyboard.press("p");
  await badge.waitFor({ state: "detached" });
  assert.equal(
    await page.locator("#unit-health-status").getAttribute("class"),
    "",
  );
  await page.keyboard.press("p");
  await page.waitForFunction(() => window.__rts.units[5].hp === 60, null, {
    timeout: 25000,
  });
  await page.waitForTimeout(700);
  assert.equal(
    await page.evaluate(
      () => window.__rts.inspectCombat().visuals.friendlyHealthBars[5],
    ),
    false,
  );
  assert.equal(
    await page.locator("#unit-health-status").innerText(),
    "Full health",
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press("F1");
  await page.locator("#unit-health").scrollIntoViewIfNeeded();
  assert.ok(await page.locator("#unit-health").isVisible());
  assert.ok(
    await page
      .locator("#unit-health")
      .evaluate((el) => el.scrollWidth === el.clientWidth),
  );
  await page.screenshot({
    path: "test-results/screenshots/unit-panel-1280.png",
  });
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  const result = {
    passed: true,
    checks: [
      "double-click same type including workers and riders",
      "selected health meter",
      "building hover stays closed",
      "combat bars always, worker bars only when injured",
      "line and wedge facing preview",
      "facing retained on arrival",
      "Escape cancels direction preview",
      "actual routes persist through deselection and pause then disappear",
      "healing badge alignment in motion, zoom, rotation, pause and full recovery",
      "compact health layout",
    ],
  };
  await fs.writeFile(
    reportPath("unit-controls-validation.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(result);
} catch (error) {
  await page.screenshot({
    path: "test-results/screenshots/unit-controls-failure.png",
  });
  const debug = await state();
  delete debug.resources;
  console.log(
    JSON.stringify({ errors, state: debug, orders: await orders() }, null, 2),
  );
  throw error;
} finally {
  await browser.close();
}
