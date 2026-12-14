import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap, MAP_SIZE } from "./support/map.mjs";
import { useTool } from "./support/toolbar.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});

async function checkMap(p, mode) {
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  if (mode === "gl")
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "gpu", { value: undefined }),
    );
  const url = new URL(process.env.BASE_URL || "http://127.0.0.1:4173/");
  url.searchParams.set("seed", "0");
  url.searchParams.set("raids", "off");
  url.searchParams.set("fog", "off");
  await p.goto(url.href);
  const ready = () =>
    p.waitForFunction(() => window.__rts?.ready && window.__rts.camera?.alpha);
  await ready();
  const map = p.locator("#minimap");
  const panel = p.locator(".minimap-panel");
  const handle = p.locator("#minimap-handle");
  const box = await map.boundingBox();
  const initial = await panel.boundingBox();
  assert.equal(box.width, box.height);
  assert.equal(
    await panel.locator(".map-footer, #rival-report, #rival-focus").count(),
    0,
  );
  assert.doesNotMatch(await panel.innerText(), /rival|160/i);

  const pan = async (x, z) => {
    await clickMinimap(p, x, z);
    await p.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.__rts.camera.x - x, window.__rts.camera.z - z) < 1.9,
      { x, z },
      { timeout: 3500 },
    );
  };
  const compass = p.locator("#north-pointer");
  const orbit = async (dx) => {
    await p.mouse.move(600, 420);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(600 + dx, 420, { steps: 8 });
    await p.mouse.up({ button: "middle" });
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  const bridge = await p.evaluate(() =>
    window.__rts.buildings.find((b) => b.kind === 3),
  );
  // The shared bridge is the only sand-colored site near the island center.
  const scan = () =>
    map.evaluate((map, size) => {
      const w = map.width,
        h = map.height;
      const pixels = map.getContext("2d").getImageData(0, 0, w, h).data;
      let x = 0,
        y = 0,
        count = 0,
        blank = 0,
        water = 0,
        enemySites = 0,
        enemyWorkers = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const col = (i / 4) % w,
          row = Math.floor(i / 4 / w);
        if (pixels[i + 3] < 255) blank++;
        if (pixels[i] === 222 && pixels[i + 1] === 64 && pixels[i + 2] === 54)
          enemySites++;
        if (pixels[i] === 255 && pixels[i + 1] === 101 && pixels[i + 2] === 89)
          enemyWorkers++;
        if (pixels[i + 2] > 145 && pixels[i + 2] > pixels[i] + 19) water++;
        if (
          // Allow the faint gold tint inside the camera outline.
          Math.abs(pixels[i] - 223) < 7 &&
          Math.abs(pixels[i + 1] - 200) < 7 &&
          Math.abs(pixels[i + 2] - 148) < 7 &&
          Math.hypot(col - w / 2, row - h / 2) < (26 * w) / size
        ) {
          x += col + 0.5;
          y += row + 0.5;
          count++;
        }
      }
      return {
        x: x / count / w,
        y: y / count / h,
        count,
        blank,
        water,
        enemySites,
        enemyWorkers,
      };
    }, MAP_SIZE);
  await orbit(40); // Align the opening view exactly with north.
  await orbit(137);
  assert.equal(
    await compass.textContent(),
    "↑",
    "A tiny move past the diagonal keeps the map stable",
  );
  await orbit(-137);
  for (const [i, north] of ["↑", "←", "↓", "→"].entries()) {
    if (i) await orbit(262);
    assert.equal(await compass.textContent(), north);
    await pan(0, 0);
    await p.waitForTimeout(200);
    const mark = await scan();
    assert.equal(mark.blank, 0);
    assert.ok(
      mark.enemySites > 0 && mark.enemyWorkers > 0,
      JSON.stringify(mark),
    );
    assert.ok(
      mark.count > 120 && mark.water > 5000,
      JSON.stringify({ north, mark }),
    );
    const screen = await p.evaluate(({ x, z }) => {
      const pos = window.__rts.project(x, z);
      return [pos.x - innerWidth / 2, pos.y - innerHeight / 2];
    }, bridge);
    // The central bridge lies directly on the N/S axis. Perspective
    // can shift the projection several pixels along the other axis.
    const [main, cross] = i % 2 ? [mark.x, mark.y] : [mark.y, mark.x];
    assert.ok(
      Math.abs(cross - 0.5) < 0.008,
      "bridge centered across the river",
    );
    assert.equal(
      Math.sign(main - 0.5),
      Math.sign(screen[i % 2 ? 0 : 1]),
      "bridge faces same direction as battlefield",
    );
    if (i === 2) {
      await useTool(p, "#dev-fog");
      await p.waitForFunction(() => window.__rts.inspectSight(116, 12) === 0);
      await p.waitForTimeout(220);
      const fogged = await scan();
      assert.equal(fogged.enemySites + fogged.enemyWorkers, 0);
      assert.ok(
        fogged.water > 60 && fogged.water < mark.water / 4,
        "explored river near bridge stays visible",
      );
      assert.ok(Math.abs(fogged.x - 0.5) < 0.008 && fogged.y > 0.5);
      await p.screenshot({
        path: "test-results/screenshots/minimap-south-" + mode + ".png",
      });
      await useTool(p, "#dev-fog");
      await p.waitForFunction(() => window.__rts.inspectSight(116, 12) === 2);
    }
    // Click what the player sees, independent of the test coordinate helper.
    await p.mouse.click(
      box.x + 1 + mark.x * (box.width - 2),
      box.y + 1 + mark.y * (box.height - 2),
    );
    await p.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.__rts.camera.x - x, window.__rts.camera.z - z) < 2.5,
      bridge,
      { timeout: 3500 },
    );
    await pan(-36, 28);
  }
  const drag = async (x, y) => {
    const r = await panel.boundingBox();
    const h = await handle.boundingBox();
    const offset = h.y + h.height / 2 - r.y;
    await p.mouse.move(r.x + 35, r.y + offset);
    await p.mouse.down();
    await p.mouse.move(x + 35, y + offset, { steps: 8 });
    await p.mouse.up();
  };
  const camera = await p.evaluate(() => window.__rts.camera);
  await drag(430, 360);
  const moved = await panel.boundingBox();
  assert.ok(Math.abs(moved.x - 430) < 2 && Math.abs(moved.y - 360) < 2);
  assert.deepEqual(await p.evaluate(() => window.__rts.camera), camera);
  await pan(-36, -28);
  await p.reload();
  await ready();
  assert.deepEqual(await panel.boundingBox(), moved);
  await drag(1220, 680);
  const right = await panel.boundingBox();
  await p.keyboard.press("F1");
  const dock = await p.locator(".hud").boundingBox();
  const clamped = await panel.boundingBox();
  assert.ok(
    clamped.x + clamped.width < dock.x || clamped.y + clamped.height < dock.y,
    "minimap clears either a side panel or the bottom unit deck",
  );
  await p.keyboard.press("Escape");
  assert.deepEqual(await panel.boundingBox(), right);
  await p.setViewportSize({ width: 1152, height: 680 });
  await p.waitForTimeout(300);
  const edge = await panel.boundingBox();
  assert.ok(edge.x + edge.width < 1152);
  assert.ok(
    edge.y + edge.height < (await p.locator(".dev-bar").boundingBox()).y,
  );
  const small = await map.boundingBox();
  assert.equal(small.width, small.height);
  await pan(22, 12);
  await p.screenshot({
    path: "test-results/screenshots/minimap-moved-" + mode + ".png",
  });
  await handle.dblclick();
  assert.ok((await panel.boundingBox()).x < 30);
  await handle.focus();
  await p.keyboard.press("ArrowRight");
  assert.ok((await panel.boundingBox()).x >= 30);
  await p.keyboard.press("Home");
  await p.setViewportSize({ width: 1440, height: 960 });
  assert.deepEqual(await panel.boundingBox(), initial);
  assert.deepEqual(errors, []);
  console.log(
    mode,
    "Bridge and fog alignment, four camera angles, targeting, dragging, storage, dock, resize and reset passed",
  );
}
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    try {
      await checkMap(p, mode);
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
