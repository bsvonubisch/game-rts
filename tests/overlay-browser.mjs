import { chromium } from "playwright";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { browserExecutable } from "./support/browser.mjs";
const code = await build({
  stdin: {
    contents: `import {OverlayLayout} from './src/ui/overlay-layout';window.OverlayLayout=OverlayLayout;`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await p.goto("http://127.0.0.1:4173/?raids=off");
  await p.waitForFunction(() => window.__rts?.ready);
  await p.keyboard.press("F1");
  await p.addScriptTag({ content: code.outputFiles[0].text });
  for (const size of [
    { width: 1440, height: 960 },
    { width: 1280, height: 720 },
  ]) {
    await p.setViewportSize(size);
    const checks = await p.evaluate(() => {
      const layout = new window.OverlayLayout();
      layout.refresh();
      const dock = document.querySelector(".hud").getBoundingClientRect();
      const badge = document.createElement("div");
      badge.className = "world-badge research";
      badge.textContent = "Advancing to Iron Age";
      document.body.append(badge);
      layout.world(badge, { x: dock.left + 50, y: 400, z: 0.5 });
      const hidden = badge.hidden;
      layout.world(badge, { x: innerWidth / 2, y: 400, z: 0.5 });
      const returns = !badge.hidden;
      const tip = document.querySelector("#resource-hint");
      tip.textContent = "Government hall · 600 / 600 HP";
      layout.tooltip(tip, dock.left - 5, 450);
      const r = tip.getBoundingClientRect();
      const beside = !tip.hidden && r.right <= dock.left - 6;
      layout.tooltip(tip, dock.left + 20, 450);
      const overPanel = tip.hidden;
      badge.remove();
      return { hidden, returns, beside, overPanel };
    });
    assert.deepEqual(checks, {
      hidden: true,
      returns: true,
      beside: true,
      overPanel: true,
    });
  }
  console.log(
    "World overlays avoid panels and return in view; hover tips stay beside dock at 1440p/720p.",
  );
} finally {
  await browser.close();
}
