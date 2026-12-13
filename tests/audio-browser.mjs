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
  for (const mode of ["gpu", "gl"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript((fallback) => {
      if (fallback)
        Object.defineProperty(navigator, "gpu", { value: undefined });
      // Tap the master bus without touching the machine's playback settings.
      const compressor = AudioContext.prototype.createDynamicsCompressor;
      AudioContext.prototype.createDynamicsCompressor = function () {
        const node = compressor.call(this),
          meter = this.createAnalyser();
        node.connect(meter);
        const samples = new Float32Array(meter.fftSize);
        window.peak = () => {
          meter.getFloatTimeDomainData(samples);
          return samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
        };
        return node;
      };
    }, mode === "gl");
    const read = () => page.evaluate(() => window.__rts.inspectAudio());
    const shot = async (n) =>
      page.screenshot({
        path: "test-results/screenshots/audio-" + n + "-" + mode + ".png",
      });
    const pan = async (x, z) => {
      const b = await page.locator("#minimap").boundingBox();
      await page.mouse.click(...minimapPoint(b, x, z));
    };
    try {
      await page.goto(
        process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off",
      );
      await page.waitForFunction(
        () => window.__rts?.ready && window.__rts.units.length === 8,
      );
      assert.equal((await read()).started, false);
      await page.click("#sound-toggle");
      await page.waitForFunction(
        () =>
          window.__rts.inspectAudio().loaded ===
          window.__rts.inspectAudio().total,
        null,
        { timeout: 20000 },
      );
      assert.equal((await read()).failed, 0);
      assert.equal((await read()).beds, 2);
      await page.waitForFunction(() => window.peak() > 0.0001);
      await shot("mix");
      await page.locator("#sound-nature").fill("38");
      assert.equal((await read()).levels.nature, 38);
      await page.click("#sound-mute");
      await page.waitForTimeout(380);
      assert.ok(
        await page.evaluate(() => window.peak() < 0.00001),
        "mute silences the output",
      );
      await page.click("#sound-mute");
      // River bends change with the seed. Listen from the actual crossing.
      const bridge = await page.evaluate(() =>
        window.__rts.buildings.find((b) => b.kind === 3),
      );
      await pan(bridge.x, bridge.z);
      await page.waitForFunction(
        () => window.__rts.inspectAudio().water > 0.85,
      );
      await page.waitForFunction(() => window.peak() > 0.001);
      await pan(-4, 6);
      await page.keyboard.press("F1");
      await page.click("#task-wood");
      await page.waitForFunction(
        () => window.__rts.inspectAudio().last?.startsWith("chop"),
        null,
        { timeout: 18000 },
      );
      await page.keyboard.press("p");
      await page.waitForTimeout(380);
      assert.equal((await read()).quiet, true);
      assert.ok(await page.evaluate(() => window.peak() < 0.00001));
      await page.keyboard.press("p");
      await page.waitForFunction(() => window.peak() > 0.001);
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.click("#sound-toggle");
      await shot("compact");
      assert.ok(
        await page.evaluate(
          () =>
            document.querySelector("#reset").getBoundingClientRect().right <=
            innerWidth,
        ),
      );
      await page.click("#sound-mute");
      await page.reload();
      await page.waitForFunction(() => window.__rts?.ready);
      assert.equal((await read()).levels.nature, 38);
      assert.equal((await read()).levels.muted, true);
      await page.click("#sound-toggle");
      await page.click("#sound-mute");
      await page.waitForFunction(() => window.peak?.() > 0.0001);
      assert.deepEqual(errors, []);
      console.log(
        mode,
        "first input, all clips, audible output, river, work, pause, mix and persistent mute passed",
      );
    } catch (e) {
      console.log(errors, await read());
      await shot("failure");
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
