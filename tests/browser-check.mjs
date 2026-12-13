import { useTool } from "./support/toolbar.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off";
await fs.mkdir("test-results/screenshots", { recursive: true });
(async () => {
  const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
    args: ["--enable-webgl", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  const errors = [];
  const results = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  try {
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    if (await page.locator("#begin").isVisible())
      await page.locator("#begin").click();
    const get = () =>
      page.evaluate(() => ({
        selected: window.__rts.selected,
        units: window.__rts.units.filter((u) => u.kind !== 1),
        camera: window.__rts.camera,
        fps: window.__rts.fps,
        simMs: window.__rts.simMs,
        renderer: window.__rts.renderer,
        errors: window.__rts.errors,
      }));
    let state = await get();
    let p = state.units[0];
    await page.mouse.click(p.screenX, p.screenY);
    assert.deepEqual((await get()).selected, [0]);
    results.push("single click selection");
    p = state.units[1];
    await page.keyboard.down("Shift");
    await page.mouse.click(p.screenX, p.screenY);
    await page.keyboard.up("Shift");
    assert.equal((await get()).selected.length, 2);
    results.push("shift add selection");
    await page.keyboard.press("Escape");
    state = await get();
    const xs = state.units.map((p) => p.screenX),
      ys = state.units.map((p) => p.screenY);
    await page.mouse.move(Math.min(...xs) - 14, Math.min(...ys) - 14);
    await page.mouse.down();
    await page.mouse.move(Math.max(...xs) + 14, Math.max(...ys) + 14, {
      steps: 10,
    });
    await page.mouse.up();
    assert.equal((await get()).selected.length, 5);
    results.push("drag selection");
    await page.keyboard.press("Control+1");
    await page.keyboard.press("Escape");
    await page.keyboard.press("1");
    assert.equal((await get()).selected.length, 5);
    results.push("control groups");
    let target = await page.evaluate(() => window.__rts.project(5, 22));
    await page.mouse.click(target.x, target.y, { button: "right" });
    await page.waitForFunction(() => window.__rts.units.some((u) => u.moving));
    await page.waitForFunction(
      () => window.__rts.units.every((u) => !u.moving),
      null,
      { timeout: 20000 },
    );
    state = await get();
    const center = state.units.reduce(
      (p, u) => ({ x: p.x + u.x / 5, z: p.z + u.z / 5 }),
      { x: 0, z: 0 },
    );
    assert.ok(
      Math.hypot(center.x - 5, center.z - 22) < 1.5,
      JSON.stringify(center),
    );
    results.push("right click formation move and arrival");
    await page.keyboard.press("Space");
    await page.waitForTimeout(700);
    assert.ok(Math.abs((await get()).camera.x - center.x) < 1);
    results.push("focus camera");
    let before = (await get()).camera;
    await page.keyboard.down("w");
    await page.waitForTimeout(350);
    await page.keyboard.up("w");
    await page.keyboard.down("e");
    await page.waitForTimeout(350);
    await page.keyboard.up("e");
    await page.waitForTimeout(700);
    let after = (await get()).camera;
    assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 2);
    assert.ok(Math.abs(after.alpha - before.alpha) > 0.15);
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, -250);
    await page.waitForTimeout(700);
    assert.ok((await get()).camera.radius < before.radius);
    results.push("pan rotate zoom");

    // Test in screen space after camera rotation. The top and bottom points
    // are on the overlaid bars, the side points just outside the HUD.
    let stopped = (await get()).camera;
    for (const [x, y, horizontal, vertical] of [
      [1439, 480, 1, 0],
      [1, 480, -1, 0],
      [720, 1, 0, 1],
      [720, 959, 0, -1],
      [1439, 1, 1, 1],
    ]) {
      await page.mouse.move(x, y);
      await page.waitForFunction(
        (old) => {
          const c = window.__rts.camera;
          return Math.hypot(c.x - old.x, c.z - old.z) > 2;
        },
        stopped,
        { timeout: 3500 },
      );
      await page.mouse.move(700, 400);
      await page.waitForTimeout(740);
      const c = (await get()).camera;
      const dx = c.x - stopped.x,
        dz = c.z - stopped.z;
      const right = -Math.sin(c.alpha) * dx + Math.cos(c.alpha) * dz;
      const forward = -Math.cos(c.alpha) * dx - Math.sin(c.alpha) * dz;
      assert.ok(
        horizontal ? right * horizontal > 1 : Math.abs(right) < 0.001,
        "edge pan horizontal " + x + "," + y,
      );
      assert.ok(
        vertical ? forward * vertical > 1 : Math.abs(forward) < 0.001,
        "edge pan vertical " + x + "," + y,
      );
      stopped = c;
    }
    await page.mouse.down();
    await page.mouse.move(1439, 480);
    await page.waitForTimeout(750);
    assert.deepEqual(
      (await get()).camera,
      stopped,
      "selection drag cannot move camera",
    );
    await page.mouse.up();
    await page.mouse.move(700, 400);
    await page.waitForTimeout(750);
    assert.deepEqual(
      (await get()).camera,
      stopped,
      "camera stops away from edges",
    );
    results.push(
      "all four edges, diagonal panning, rotated camera, selection drag and stop",
    );
    await page.locator("#reset").click();
    await page.click("#layout-accept");
    await page.waitForTimeout(800);
    await page.keyboard.press("F2");
    assert.equal((await get()).selected.length, 5);
    await page.locator("#formation").selectOption("wedge");
    await page.locator("#move-mode").click();
    target = await page.evaluate(() => window.__rts.project(8, 20));
    await page.mouse.click(target.x, target.y);
    await page.waitForFunction(() => window.__rts.units.some((u) => u.moving));
    await page.locator("#pause").click();
    await page.waitForTimeout(800);
    before = (await get()).units;
    await page.waitForTimeout(800);
    after = (await get()).units;
    assert.deepEqual(
      before.map((u) => [u.x, u.z]),
      after.map((u) => [u.x, u.z]),
    );
    results.push("move button and pause");
    await page.locator("#pause").click();
    await page.locator("#stop").click();
    await page.waitForFunction(() =>
      window.__rts.units.every((u) => !u.moving),
    );
    results.push("stop command");
    await useTool(page, "#benchmark");
    await page.waitForFunction(() => window.__rts.units.length === 200);
    await page.keyboard.press("F2");
    await page.locator("#formation").selectOption("grid");
    target = await page.evaluate(() => window.__rts.project(-3, 25));
    await page.mouse.click(target.x, target.y, { button: "right" });
    await page.waitForFunction(() => window.__rts.units.some((u) => u.moving));
    await page.waitForTimeout(2000);
    state = await get();
    results.push({
      benchmark: {
        units: 200,
        fps: state.fps,
        simMs: state.simMs,
        renderer: state.renderer,
      },
    });
    assert.equal(state.errors.length, 0);
    await page.screenshot({
      path: "test-results/screenshots/battlefield-200.png",
    });
    await page.locator("#reset").click();
    await page.click("#layout-accept");
    await page.waitForFunction(() => window.__rts.units.length === 8);
    await page.keyboard.press("F2");
    await page.waitForTimeout(800);
    await page.screenshot({ path: "test-results/screenshots/battlefield.png" });
    // High-DPI picking must use CSS coordinates, not render-buffer coordinates.
    const hi = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    await hi.goto(baseUrl, { waitUntil: "networkidle" });
    await hi.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 8,
    );
    if (await hi.locator("#begin").isVisible())
      await hi.locator("#begin").click();
    p = await hi.evaluate(() => window.__rts.units[0]);
    await hi.mouse.click(p.screenX, p.screenY);
    target = await hi.evaluate(() => window.__rts.project(5, 16));
    await hi.mouse.click(target.x, target.y, { button: "right" });
    await hi.waitForFunction(() => window.__rts.units[0].moving);
    await hi.waitForFunction(() => !window.__rts.units[0].moving, null, {
      timeout: 15000,
    });
    p = await hi.evaluate(() => window.__rts.units[0]);
    assert.ok(Math.hypot(p.x - 5, p.z - 16) < 0.3, JSON.stringify(p));
    results.push("high DPI movement accuracy");
    await hi.close();
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ passed: true, results, errors }, null, 2));
    await fs.writeFile(
      reportPath("validation.json"),
      JSON.stringify({ passed: true, results, errors }, null, 2),
    );
  } catch (error) {
    console.error(error);
    console.log(
      JSON.stringify(
        { results, errors, state: await page.evaluate(() => window.__rts) },
        null,
        2,
      ),
    );
    await page.screenshot({
      path: "test-results/screenshots/gameplay-failure.png",
    });
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
