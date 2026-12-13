import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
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
    p.on("pageerror", (err) => errors.push(err.message));
    const goto = async (demo) => {
      await p.goto(
        "http://127.0.0.1:4173/?seed=0&raids=off&map=river&fog=off&demo=" +
          demo,
      );
      await p.waitForFunction(() => window.__rts?.units.length > 0, null, {
        timeout: 50000,
      });
      await p.waitForTimeout(1100);
      await p.mouse.move(718, 150);
    };
    const shot = async (label) =>
      await p.screenshot({
        path:
          "test-results/screenshots/aircraft-" +
          label +
          "-" +
          (gl ? "gl" : "gpu") +
          ".png",
      });
    const key = async (k) => await p.keyboard.press(k);
    const hit = async (k) => await p.click("#" + k);
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<14;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    await goto("rail");
    const b = await p.evaluate(() =>
      window.__rts.buildings.find((b) => b.kind === 33),
    );
    await clickMinimap(p, b.x, b.z);
    await p.waitForTimeout(680);
    const pos = await p.evaluate((b) => window.__rts.project(b.x, b.z), b);
    await p.mouse.click(pos.x, pos.y - 22);
    await p.waitForTimeout(460);
    assert.equal(await p.locator("#building-name").innerText(), "Airport");
    await hit("train-plane");
    await hit("train-helicopter");
    await hit("train-plane");
    await p.waitForFunction(
      () =>
        document.querySelector("#train-plane").disabled &&
        document.querySelector("#train-helicopter").disabled,
    );
    assert.match(await p.innerText("#train-plane"), /2\/2/);
    assert.match(await p.innerText("#train-helicopter"), /1\/1/);
    assert.ok(await p.isEnabled("#train-drone"));
    await shot("orders");
    await p.waitForFunction(
      () => window.__rts.units.filter((u) => u.kind >= 20).length === 3,
      null,
      { timeout: 39000 },
    );
    await key("Escape");
    await p.mouse.move(719, 404);
    await p.mouse.wheel(0, -920);
    await p.mouse.move(290, 200);
    await p.waitForTimeout(1150);
    await shot("parked");
    let craft = await p.evaluate(() =>
      window.__rts.units
        .filter((u) => u.kind >= 20)
        .map((u) => [u.kind, u.x, u.z, u.screenX, u.screenY]),
    );
    assert.deepEqual(
      craft.map((row) => row[0]),
      [20, 21, 20],
    );
    for (const [kind, , , x, y] of craft) {
      await p.mouse.click(x, y);
      await p.waitForFunction(
        (kind) =>
          document.getElementById("unit-title").textContent ===
          (kind === 20 ? "Strike plane" : "Transport helicopter"),
        kind,
        { timeout: 3500 },
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Airport queue, fleet limits, bays and helipad passed",
      gl ? "WebGL2" : "WebGPU",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
