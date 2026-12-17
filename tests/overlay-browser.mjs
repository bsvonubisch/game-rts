import { chromium } from "playwright";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { clickMinimap } from "./support/map.mjs";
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
  p.setDefaultTimeout(5000);
  await p.addScriptTag({ content: code.outputFiles[0].text });
  for (const size of [
    { width: 1440, height: 960 },
    { width: 1280, height: 720 },
  ]) {
    await p.setViewportSize(size);
    for (const bottom of [true, false]) {
      if (bottom) {
        await p.keyboard.press("F1");
        await p.waitForSelector(".hud.unit-deck");
      } else {
        await p.keyboard.press("Escape");
        const { x, z } = await p.evaluate(() => window.__rts.buildings[0]);
        await clickMinimap(p, x + 10, z);
        await p.waitForTimeout(750);
        const home = await p.evaluate(() =>
          window.__rts.selectableBuildings.find((b) => b.key === "built:0"),
        );
        await p.mouse.move(home.screenX, home.screenY);
        await p.mouse.click(home.screenX, home.screenY);
        await p.waitForSelector(
          ".hud:not(.unit-deck) #building-details:visible",
        );
      }
      const checks = await p.evaluate((bottom) => {
        const layout = new window.OverlayLayout();
        layout.beginFrame();
        const dock = document.querySelector(".hud").getBoundingClientRect();
        const badge = document.createElement("div");
        badge.className = "world-badge research";
        badge.textContent = "Advancing to Iron Age";
        document.body.append(badge);
        // Off-camera labels must not trigger a layout measurement.
        let reads = 0;
        const top = document.querySelector(".topbar");
        const bounds = top.getBoundingClientRect.bind(top);
        top.getBoundingClientRect = () => {
          reads++;
          return bounds();
        };
        layout.world(badge, { x: -10, y: 400, z: 0.5 });
        const skipped = badge.hidden && reads === 0;
        const x = (dock.left + dock.right) / 2,
          y = (dock.top + dock.bottom) / 2;
        layout.world(badge, { x, y, z: 0.5 });
        const hidden = badge.hidden;
        layout.world(badge, { x: innerWidth / 2, y: 400, z: 0.5 });
        const returns = !badge.hidden && reads === 1;
        delete top.getBoundingClientRect;
        const tip = document.querySelector("#resource-hint");
        tip.textContent = "Government hall · 600 / 600 HP";
        layout.tooltip(
          tip,
          bottom ? x : dock.left - 8,
          bottom ? dock.top - 8 : y,
        );
        const r = tip.getBoundingClientRect();
        const beside =
          !tip.hidden &&
          (bottom ? r.bottom <= dock.top - 6 : r.right <= dock.left - 6);
        layout.tooltip(tip, x, y);
        const overPanel = tip.hidden;
        badge.remove();
        return { skipped, hidden, returns, beside, overPanel };
      }, bottom);
      assert.deepEqual(checks, {
        skipped: true,
        hidden: true,
        returns: true,
        beside: true,
        overPanel: true,
      });
      // Open Activity on top of a selection and exercise a log that needs
      // vertical scrolling. The unit strip's ornaments used to add 14px here.
      await p.click("#activity-toggle");
      const log = await p.locator("#activity-entries").evaluate((list) => {
        const dock = list.closest(".hud");
        const dialog = list.closest("#activity-log");
        const noOverflow = () =>
          [dock, dialog, list].every((el) => el.scrollWidth <= el.clientWidth);
        const empty = noOverflow();
        list.innerHTML =
          "<li><time>102:30</time><span>Armored carrier created at the vehicle plant</span></li>".repeat(
            24,
          );
        list.scrollTop = list.scrollHeight;
        return { empty, full: noOverflow(), scrolled: list.scrollTop > 0 };
      });
      assert.deepEqual(log, { empty: true, full: true, scrolled: true });
      await p.click("#activity-close");
      assert.ok(await p.isHidden("#activity-log"));
    }
  }
  await p.click("#return-menu");
  await p.waitForSelector("#paused-banner:visible");
  assert.ok(await p.isVisible("#exit-match"));
  await p.screenshot({ path: "test-results/screenshots/exit-match.png" });
  await p.keyboard.press("Escape");
  await p.waitForSelector("#paused-banner", { state: "hidden" });
  await p.click("#pause");
  await p.click("#return-menu");
  await p.click("#exit-cancel");
  assert.ok(await p.isVisible("#paused-banner"));
  await p.click("#return-menu");
  await p.click("#exit-confirm");
  await p.waitForSelector("#title-menu:visible");
  assert.equal(new URL(p.url()).search, "");
  assert.ok(
    (await p.isVisible("#single-player")) && (await p.isVisible("#duel-open")),
  );
  console.log("Cancel, resume, preserve existing pause, return to menu passed");
  console.log(
    "World overlays skip off-screen work and avoid both docks at 1440×960 and 1280×720.",
  );
} finally {
  await browser.close();
}
