import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { minimapPoint } from "./support/map.mjs";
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
  await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/");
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
    await p.mouse.click(...minimapPoint(await map.boundingBox(), x, z));
    await p.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.__rts.camera.x - x, window.__rts.camera.z - z) < 1.9,
      { x, z },
      { timeout: 3500 },
    );
  };
  // Capture the actual river's horizontal position on each scan line.
  // Ignore the moving viewport outline and use a generous color threshold.
  const scan = () =>
    map.evaluate((map) => {
      const { width: w, height: h } = map;
      const pixels = map.getContext("2d").getImageData(0, 0, w, h).data;
      const river = [];
      let blank = 0;
      for (let y = 0; y < h; y++) {
        const row = [];
        for (let x = 0; x < w; x++) {
          const i = 4 * (y * w + x);
          if (pixels[i + 3] < 255) blank++;
          if (pixels[i + 2] > 145 && pixels[i + 2] > pixels[i] + 19)
            row.push(x);
        }
        river.push(row.length >= 5 ? row[Math.floor(row.length / 2)] : null);
      }
      return { river, blank };
    });
  const start = await scan();
  assert.equal(start.blank, 0);
  assert.ok(
    start.river.filter((x) => x !== null).length > start.river.length * 0.8,
  );
  for (const [i, dx] of [0, 263, 259, 268].entries()) {
    if (dx) {
      await p.mouse.move(600, 420);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(600 + dx, 420, { steps: 10 });
      await p.mouse.up({ button: "middle" });
    }
    await p.waitForFunction(
      (i) =>
        Math.cos(
          window.__rts.camera.alpha - (-Math.PI / 2 + 0.24 - (i * Math.PI) / 2),
        ) > 0.99,
      i,
      { timeout: 3500 },
    );
    await pan(...(i % 2 === 0 ? [-16, 18] : [34, -22]));
    const now = await scan();
    assert.equal(now.blank, 0);
    const stable = now.river.filter(
      (x, j) =>
        x !== null &&
        start.river[j] !== null &&
        Math.abs(x - start.river[j]) < 4,
    );
    assert.ok(
      stable.length > now.river.length * 0.8,
      "Terrain stays fixed through camera rotation",
    );
    if (i === 2)
      await p.screenshot({
        path: "test-results/screenshots/minimap-fixed-" + mode + ".png",
      });
  }
  const drag = async (x, y) => {
    const r = await panel.boundingBox();
    await p.mouse.move(r.x + 35, r.y + 15);
    await p.mouse.down();
    await p.mouse.move(x + 35, y + 15, { steps: 8 });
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
  assert.ok(clamped.x + clamped.width < dock.x);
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
    "North-up river, four camera angles, targeting, dragging, storage, dock, resize and reset passed",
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
