import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { useTool } from "./support/toolbar.mjs";
import assert from "node:assert/strict";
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
    p.setDefaultTimeout(22000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = async (label) =>
      p.screenshot({
        path:
          "test-results/screenshots/overseas-" + label + "-" + mode + ".jpg",
        quality: 90,
      });
    await p.goto(
      (process.env.BASE_URL || "http://127.0.0.1:4173/") +
        "?map=crossroads&demo=" +
        demo +
        "&raids=off&seed=3279527557",
    );
    await p.waitForFunction(() => window.__rts?.ready && window.__rts.age >= 5);
    const read = () => p.evaluate(() => window.__rts.inspectShipping());
    console.log(demo, await read());
    assert.equal((await read())[2], mode === "gpu" ? 3 : 6);
    await p.locator("#dispatch-badge").click();
    await p.waitForSelector("#dispatch[open]");
    await shot("desk");
    await p.click("#dispatch-coastal-follow");
    await p.waitForSelector("#dispatch-watch:visible");
    await p.waitForTimeout(700);
    await p.mouse.move(716, 460);
    await p.mouse.wheel(0, -920);
    await p.waitForFunction(
      () =>
        document
          .querySelector("#dispatch-badge")
          ?.textContent.includes("Exchanging cargo") &&
        window.__rts.inspectShipping()[7] >= 0.45,
      null,
      { timeout: 42000 },
    );
    await shot("pier");
    await p.click("#dispatch-watch");
    await p.click("#dispatch-badge");
    await p.click("#dispatch-pause");
    await p.waitForFunction(() => window.__rts.inspectShipping()[4] === 0);
    await p.waitForFunction(
      () => window.__rts.inspectShipping()[10] === 10,
      null,
      { timeout: 42000 },
    );
    await shot("arrival");
    await p.selectOption("#dispatch-to", "2");
    await p.fill("#dispatch-keep", "375");
    await p.click("#dispatch-start");
    await p.waitForFunction(() => window.__rts.inspectShipping()[2] === 2);
    assert.equal((await read())[3], 375);
    assert.equal(
      (await read())[4],
      0,
      "editing a paused contract leaves departures paused",
    );
    await p.click("#dispatch-pause");
    await p.waitForFunction(() => window.__rts.inspectShipping()[4] === 1);
    await p.setViewportSize({ width: 980, height: 645 });
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".dispatch-lines [data-station]").length ===
        2,
    );
    await shot("compact");
    assert.ok(
      await p
        .locator("#dispatch")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await p.keyboard.press("Escape");
    await useTool(p, "#dev-save-layout");

    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem("first-dawn.layout.v1"))?.buildings.some(
        (b) => b.coastal?.[2] === 375,
      ),
    );
    assert.deepEqual(errors, []);
    console.log("Arrived, changed and saved", demo, await read());
    // Load a pre-contract save and make the first connection by dragging.
    await p.setViewportSize({ width: 1440, height: 910 });
    await p.evaluate(() => {
      const k = "first-dawn.layout.v1";
      const save = JSON.parse(localStorage.getItem(k));
      for (const b of save.buildings) delete b.coastal;
      localStorage.setItem(k, JSON.stringify(save));
    });
    await useTool(p, "#dev-load-layout");
    await p.uncheck("#layout-match-rival");
    await p.click("#layout-accept");
    await p.waitForFunction(() => window.__rts.inspectShipping()[0] === -1);
    await useTool(p, "#dev-all");
    await p.click("#dispatch-badge");
    await p.waitForFunction(
      () => !document.getElementById("dispatch-start").disabled,
    );
    await shot("new");
    const line = await p.locator("#dispatch-line").boundingBox();
    await p.locator("#dispatch-engine").hover();
    await p.mouse.down();
    await p.mouse.move(line.x + line.width, line.y + line.height / 2, {
      steps: 10,
    });
    await p.mouse.up();
    await p.waitForFunction(() => window.__rts.inspectShipping()[0] >= 0);
    assert.deepEqual(errors, []);
    console.log("Connected by drag", demo);
    await p.close();
  }
} finally {
  await browser.close();
}
