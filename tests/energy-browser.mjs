import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const [demo, mode] of [
    ["industrial", "gpu"],
    ["rail", "gl"],
  ]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e);
      errors.push(e.message);
    });
    p.setDefaultTimeout(45000);
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = async (label) =>
      p.screenshot({
        path: "test-results/screenshots/power-" + demo + "-" + label + ".jpg",
        quality: 93,
      });
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=river&seed=17&raids=off&demo=" +
        demo,
    );
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.inspectGrid?.()[13] === 2,
    );
    const openGrid = async () => {
      if (await p.isVisible("#grid-toggle")) return p.click("#grid-toggle");
      if (await p.isVisible("#info-oil")) return p.click("#info-oil");
      await p.click("#raw-group .stock-heading");
      return p.locator("#raw-list button").filter({ hasText: "Oil" }).click();
    };
    assert.equal(await p.isVisible("#grid-toggle"), demo === "rail");
    const energy = () => p.evaluate(() => window.__rts.inspectGrid());
    await openGrid();
    await p.waitForSelector("#grid-drill:visible");
    await p.waitForFunction(() =>
      document.querySelector("#grid-pickups").innerText.includes("2 / 2"),
    );
    const modeId = demo === "rail" ? 3 : 4;
    await p.click("#energy [data-policy='" + modeId + "']");
    await p.waitForFunction(
      (mode) => window.__rts.inspectGrid()[14] === mode,
      modeId,
    );
    // A train can leave while the browser is still starting. Only measure
    // consumption from the tick the new fuel policy takes effect.
    const fuelAtSwitch = (await energy())[11];
    await shot("panel");
    assert.equal(await p.locator("#grid-spill").isVisible(), false);
    await p.click("#grid-drill");
    await p.mouse.move(710, 455);
    await p.mouse.wheel(0, -1100);
    await p.waitForTimeout(1000);
    await shot("pump");
    await p.waitForTimeout(920);
    await shot("stroke");
    await p.waitForFunction(() => window.__rts.inspectGrid()[10] > 0);
    assert.equal(await p.locator("#grid-spill").isVisible(), false);
    assert.ok(
      await p.evaluate(() => {
        const box = document
          .querySelector("#selection-panel")
          .getBoundingClientRect();
        return ["info-oil", "grid-toggle", "dispatch-badge"].every((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return r.right <= box.left || r.bottom <= box.top;
        });
      }),
      "Building panel remains clear of fuel and railway controls",
    );
    const current = await energy();
    console.log(
      demo,
      await p.evaluate(() => window.__rts.renderer),
      current,
      await p.evaluate(() => window.__rts.inspectTankers()),
    );
    assert.equal(current[13], 2);
    if (demo === "rail") assert.equal(current[1], 120);
    await openGrid();
    await p.click("#grid-desk");
    await p.waitForSelector("#dispatch[open]");
    await shot("freight");
    await p.locator("[data-follow]").first().click();
    await p.waitForSelector("#dispatch-watch:visible");
    await p.mouse.move(712, 435);
    await p.waitForTimeout(900);
    const start = await p.evaluate(() => window.__rts.camera);
    await p.waitForFunction(
      (a) =>
        Math.hypot(window.__rts.camera.x - a.x, window.__rts.camera.z - a.z) >
        6,
      start,
      { timeout: 21000 },
    );
    await p.waitForFunction((steam) => {
      const engines = window.__rts.inspectSmoke().filter((f) => f.locomotive);
      return steam
        ? engines.some(
            (f) =>
              f.puffs.length > 4 &&
              f.puffs.some(
                ([x, , z]) =>
                  Math.hypot(x - f.origin[0], z - f.origin[2]) > 1.6,
              ),
          )
        : !engines.length;
    }, demo === "industrial");
    await p.waitForTimeout(500);
    await shot("follow");
    await p.mouse.wheel(0, -340);
    assert.ok(await p.isVisible("#dispatch-watch"));
    await p.keyboard.press("Escape");
    assert.ok(await p.isVisible("#dispatch-badge"));
    if (demo === "rail") {
      await openGrid();
      await p.click("#grid-plant");
      await p.waitForFunction(
        () =>
          window.__rts
            .inspectSmoke()
            .filter((f) => f.origin[1] > 5.2 && f.puffs.length >= 4).length >=
          4,
      );
      assert.match(await p.innerText("#grid-status"), /60 MW/);
      await p.waitForTimeout(960);
      await shot("station");
    }
    await p.setViewportSize({ width: 980, height: 645 });
    await openGrid();
    assert.ok(
      await p
        .locator("#grid-panel")
        .evaluate(
          (e) =>
            e.getBoundingClientRect().bottom <= innerHeight + 1 &&
            e.scrollWidth <= e.clientWidth + 1,
        ),
    );
    await p.waitForFunction(() =>
      document.getElementById("grid-arrivals").getAttribute("d")?.includes("M"),
    );
    assert.match(await p.innerText("#grid-net"), /oil · \d+s/);
    assert.ok(
      await p
        .locator("#grid-desk")
        .evaluate(
          (btn) =>
            btn.getBoundingClientRect().bottom <=
            document.querySelector("#grid-panel").getBoundingClientRect()
              .bottom,
        ),
      "Freight button stays in view on a short screen",
    );
    await shot("compact");
    await p.waitForFunction(() => window.__rts.inspectShipping()[10] === 10);
    if (demo === "industrial") {
      assert.equal((await energy())[11], fuelAtSwitch);
      await p.click("#energy [data-policy='0']:visible");
      await p.waitForFunction(
        (before) => window.__rts.inspectGrid()[11] >= before + 6,
        fuelAtSwitch,
      );
    } else {
      await p.waitForFunction(
        () => window.__rts.inspectGrid()[20] === 1,
        null,
        { timeout: 85000 },
      );
      await shot("express");
      await p.click("#grid-desk");
      await p.waitForFunction(() =>
        document
          .querySelector("#dispatch-foot")
          ?.textContent.includes("12 lots"),
      );
      await p.waitForFunction(
        () => window.__rts.inspectShipping()[6] === 12,
        null,
        { timeout: 80000 },
      );
      await shot("express-freight");
      await p.click("#dispatch-close");
      await openGrid();
      await p.click("#energy [data-policy='0']:visible");
      await p.waitForFunction(
        () =>
          window.__rts.inspectGrid()[14] === 0 &&
          window.__rts.inspectGrid()[20] === 0,
      );
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(await p.evaluate(() => window.__rts.errors), []);
    await p.close();
  }
} finally {
  await browser.close();
}
