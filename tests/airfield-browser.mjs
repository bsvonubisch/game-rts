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
    await p.waitForFunction(
      () =>
        document.querySelector("#train-plane").disabled &&
        document.querySelector("#train-helicopter").disabled,
    );
    assert.match(await p.innerText("#train-plane"), /2\/2/);
    assert.match(await p.innerText("#train-helicopter"), /1\/1/);
    assert.ok(await p.isEnabled("#train-drone"));
    await shot("orders");
    await key("Escape");
    await p.mouse.move(719, 404);
    await p.mouse.wheel(0, -920);
    await p.mouse.move(290, 200);
    await p.waitForTimeout(1150);
    await shot("parked");
    const craft = await p.evaluate(() =>
      window.__rts.units
        .filter((u) => u.kind >= 20)
        .map((u) => [u.kind, u.x, u.z, u.screenX, u.screenY]),
    );
    assert.deepEqual(
      craft.map((row) => row[0]),
      [20, 20, 21],
    );
    // Select the helicopter between planes so each click must change the title.
    for (const [kind, , , x, y] of [craft[0], craft[2], craft[1]]) {
      await p.mouse.click(x, y);
      await p.waitForFunction(
        (kind) =>
          document.getElementById("unit-title").textContent ===
          (kind === 20 ? "Strike plane" : "Transport helicopter"),
        kind,
        { timeout: 3500 },
      );
      assert.ok(await p.isVisible("#return-home"));
    }
    const sound = () => p.evaluate(() => window.__rts.inspectAudio());
    const expectCue = async (name, count) => {
      await p.waitForFunction(
        (name) => window.__rts.inspectAudio().lastAircraft === name,
        name,
        { timeout: 14500 },
      );
      const report = await sound();
      assert.equal(report.aircraftEvents, count);
      assert.equal(report.aircraft, 1);
      assert.equal(report.failed, 0);
    };
    assert.equal((await sound()).aircraft, 0);
    // Recall from flight and watch the actual landing and taxi back to the bay.
    await p.mouse.click(1000, 310, { button: "right" });
    await p.mouse.move(280, 230);
    const roll = () =>
      p.waitForFunction(
        ({ x, z }) =>
          window.__rts.units.some(
            (u) =>
              u.kind === 20 &&
              Math.abs(u.z - z + 5.76) < 0.12 &&
              Math.abs(u.x - x) < 9,
          ),
        b,
        { timeout: 16000 },
      );
    await roll();
    assert.match(await p.innerText("#unit-description"), /Taking off/);
    await expectCue("takeoff", 1);
    await shot("runway");
    await p.waitForFunction(
      (x) => window.__rts.units.some((u) => u.kind === 20 && u.x > x + 16),
      b.x,
      { timeout: 5500 },
    );
    await p.click("#return-home");
    await p.waitForFunction(
      () =>
        document
          .querySelector("#unit-description")
          .textContent.includes("Returning to the airport"),
      null,
      { timeout: 3500 },
    );
    await roll();
    assert.match(await p.innerText("#unit-description"), /Landing/);
    await expectCue("landing", 2);
    await shot("landing");
    await p.waitForFunction(
      ([x, z]) =>
        window.__rts.units.some(
          (u) =>
            u.kind === 20 && Math.hypot(u.x - x, u.z - z) < 0.05 && !u.moving,
        ),
      [craft[1][1], craft[1][2]],
      { timeout: 14000 },
    );
    assert.equal((await sound()).aircraft, 0);
    const helicopter = await p.evaluate(() =>
      window.__rts.units.find((u) => u.kind === 21),
    );
    await p.mouse.click(helicopter.screenX, helicopter.screenY);
    await p.mouse.click(975, 350, { button: "right" });
    await expectCue("heliLift", 3);
    await p.waitForTimeout(1200);
    await key("p");
    await p.waitForFunction(() => window.__rts.inspectAudio().quiet);
    assert.equal((await sound()).aircraft, 0);
    await key("p");
    await p.waitForFunction(() => window.__rts.inspectAudio().aircraft === 1);
    assert.equal((await sound()).aircraftEvents, 3);
    await p.click("#return-home");
    await p.waitForFunction(
      () =>
        document
          .querySelector("#unit-description")
          .textContent.includes("Returning to the airport"),
      null,
      { timeout: 3500 },
    );
    await expectCue("heliLand", 4);
    await p.waitForFunction(() => !window.__rts.inspectAudio().aircraft);
    assert.equal((await sound()).aircraftEvents, 4);
    await p.waitForFunction(
      ({ x, z }) =>
        window.__rts.units.some(
          (u) =>
            u.kind === 21 && !u.moving && Math.hypot(u.x - x, u.z - z) < 0.05,
        ),
      helicopter,
      { timeout: 5000 },
    );
    assert.deepEqual(errors, []);
    console.log(
      "Starting fleet, parking, recall, runway, sound and pause passed",
      gl ? "WebGL2" : "WebGPU",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
