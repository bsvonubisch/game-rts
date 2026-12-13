import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";

// A staffed Rail City exercises all building range types, including a mixed tower.
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const gl of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
    if (gl)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:4173/?seed=0&raids=off&map=river&demo=rail");
    await p.waitForFunction(
      () => window.__rts?.age === 6 && window.__rts.units.length > 120,
    );
    const read = () =>
      p.evaluate(() => {
        const { x, z, radii, affected } = window.__rts.inspectRange();
        return { x, z, radii, affected };
      });
    for (const kind of [26, 5, 13, 9, 14, 28, 32, 36]) {
      const b = await p.evaluate(
        (k) => window.__rts.buildings.find((b) => b.kind === k),
        kind,
      );
      assert.ok(b, "Missing building " + kind);
      await clickMinimap(p, b.x, b.z);
      await p.waitForTimeout(600);
      const pos = await p.evaluate(
        (id) =>
          window.__rts.selectableBuildings.find((b) => b.key === "built:" + id),
        b.id,
      );
      await p.mouse.move(pos.screenX, pos.screenY);
      await p.waitForFunction(
        ({ x, z }) => {
          const r = window.__rts.inspectRange();
          return r.visible && r.x === x && r.z === z;
        },
        b,
        { timeout: 3500 },
      );
      const preview = await read();
      assert.equal(await p.evaluate(() => window.__rts.selectedBuilding), null);
      await p.mouse.click(pos.screenX, pos.screenY);
      await p.mouse.move(110, 40);
      await p.waitForFunction(
        (id) => window.__rts.selectedBuilding === "built:" + id,
        b.id,
        { timeout: 3500 },
      );
      assert.deepEqual(
        await read(),
        preview,
        "Pinned coverage for kind " + kind,
      );
      await p.keyboard.press("Escape");
      await p.waitForFunction(
        () => !window.__rts.inspectRange().visible,
        null,
        { timeout: 3500 },
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Hover, pin and clear passed for all eight building roles",
      gl ? "WebGL2" : "WebGPU",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
