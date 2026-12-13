import "./support/output.mjs";
import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1360, height: 840 } }),
      errors = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.log(err.message);
    });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const every=setInterval;globalThis.setInterval=(cb,ms)=>every(()=>{for(let i=0;i<5;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    const shot = (label) =>
      p.screenshot({
        path: "test-results/screenshots/alerts-" + label + "-" + mode + ".png",
      });
    if (mode === "gl")
      await p.addInitScript(() =>
        localStorage.setItem(
          "first-dawn.minimap.v1",
          JSON.stringify({ x: 24, y: 580 }),
        ),
      );
    await p.goto("http://127.0.0.1:4173/?map=plains&seed=17&raids=off");
    await p.waitForFunction(() => window.__rts?.ready);
    assert.ok(await p.isHidden("#loss-feed"));
    // Look away from town, with fog enabled, and let paid defenders fight.
    await clickMinimap(p, 74, 67);
    for (let i = 0; i < 6; i++) await useTool(p, "#dev-raid");
    await p.waitForSelector("#attack-notice:visible", { timeout: 30000 });
    await p.waitForTimeout(160);
    await shot("incoming");
    assert.equal(await p.evaluate(() => window.__rts.inspectSight(74, 67)), 0);
    await p.waitForFunction(
      () => {
        const m = document.getElementById("minimap");
        const data = m
          .getContext("2d")
          .getImageData(0, 0, m.width / 2, m.height).data;
        let red = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i] > 245 && data[i + 1] < 100 && data[i + 2] < 95) red++;
        return red > 40;
      },
      null,
      { timeout: 3500 },
    );
    const feed = p.locator("#loss-feed");
    await feed.waitFor({ state: "visible", timeout: 25000 });
    await shot("loss");
    const box = await feed.boundingBox(),
      map = await p.locator(".minimap-panel").boundingBox();
    assert.ok(
      box.y + box.height <= map.y ||
        box.y >= map.y + map.height ||
        box.x >= map.x + map.width,
    );
    assert.match(await feed.innerText(), /lost|destroyed/);
    await p.click("#attack-notice");
    await p.waitForFunction(() => window.__rts.camera.x < 0);
    await p.waitForFunction(
      () =>
        document
          .querySelector("#activity-entries")
          .textContent.includes("destroyed"),
      null,
      { timeout: 35000 },
    );
    await shot("destroyed");
    assert.ok(await p.locator("#activity-toggle.has-loss").count());
    assert.match(await feed.innerText(), /destroyed/);
    await feed.click();
    assert.ok(await feed.isHidden());
    assert.ok(await p.isVisible("#activity-log"));
    const log = await p.innerText("#activity-entries");
    assert.match(log, /lost/);
    assert.match(log, /destroyed/);
    await p.click("#activity-close");
    await p.click("#reset");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () =>
        document.querySelector("#attack-notice").hidden &&
        document.querySelector("#activity-unread").hidden,
    );
    assert.ok(await feed.isHidden());
    assert.deepEqual(errors, []);
    console.log(
      "Off-screen attack ping through fog, focus, losses, activity and reset passed",
      mode,
    );
    await p.close();
  }
} finally {
  await browser.close();
}
