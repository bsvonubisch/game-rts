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
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await p.goto("http://127.0.0.1:4173/");
  await p.waitForFunction(
    () =>
      window.__rts?.ready && document.querySelector("#minimap").dataset.angle,
  );
  const map = p.locator("#minimap");
  const box = await map.boundingBox();
  assert.equal(box.width, box.height);
  for (const [i, dx] of [0, 263, 259, 268].entries()) {
    if (dx) {
      await p.mouse.move(600, 420);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(600 + dx, 420, { steps: 10 });
      await p.mouse.up({ button: "middle" });
    }
    await p.waitForTimeout(250);
    const angle = Number(await map.getAttribute("data-angle"));
    assert.ok(
      Math.abs(Math.cos(angle - (0.24 - (i * Math.PI) / 2)) - 1) < 0.01,
    );
    const [x, z] = [i % 2 === 0 ? -16 : 34, i % 2 === 0 ? 18 : -22];
    await p.mouse.click(...minimapPoint(box, x, z, angle));
    await p.waitForFunction(
      ({ x, z }) =>
        Math.hypot(window.__rts.camera.x - x, window.__rts.camera.z - z) < 1.9,
      { x, z },
      { timeout: 2500 },
    );
    const projections = await p.evaluate(
      ([x, z]) =>
        [
          [x, z],
          [x + 10, z],
          [x, z + 10],
        ].map(([x, z]) => window.__rts.projectWorld(x, 0, z)),
      [x, z],
    );
    for (const [j, [tx, tz]] of [
      [x + 10, z],
      [x, z + 10],
    ].entries()) {
      const [a, b] = minimapPoint(box, x, z, angle),
        [c, d] = minimapPoint(box, tx, tz, angle);
      assert.equal(
        Math.sign(c - a),
        Math.sign(projections[j + 1].x - projections[0].x),
      );
      assert.equal(
        Math.sign(d - b),
        Math.sign(projections[j + 1].y - projections[0].y),
      );
    }
    if (i === 2)
      await p.screenshot({
        path: "test-results/screenshots/minimap-reversed.png",
      });
  }
  console.log(
    "Camera direction and minimap clicks agree across four rotations",
  );
} finally {
  await browser.close();
}
