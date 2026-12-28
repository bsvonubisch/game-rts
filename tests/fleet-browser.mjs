import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { clickMinimap } from "./support/map.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const demo of ["bronze", "rail"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    p.setDefaultTimeout(22000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(String(e));
    });
    if (demo === "rail")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const photo = async (label) =>
      p.screenshot({
        path: "test-results/screenshots/fleet-" + demo + "-" + label + ".jpg",
        quality: 91,
      });
    const press = (id) =>
      p.click('#sea-actions button[data-action="' + id + '"]');
    const wait = (at, n) =>
      p.waitForFunction(
        ([at, n]) => {
          const f = window.__rts.inspectFleet(),
            i = f.findIndex((v, i) => i % 20 === 0 && v === 8);
          return i >= 0 && (n === -1 ? f[i + at] > 0 : f[i + at] === n);
        },
        [at, n],
      );
    try {
      await p.goto(
        (process.env.BASE_URL || "http://127.0.0.1:4173/") +
          "?map=coast&seed=17&raids=off&fog=off&navy=1&demo=" +
          demo +
          (demo === "rail" ? "&fleet=1" : ""),
      );
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.inspectFleet()[0] === 0,
      );
      console.log(demo, await p.evaluate(() => window.__rts.renderer));
      await p.click("#sea-toggle");
      await press(33);
      if (demo === "bronze") await press(15);
      await wait(9, 1);
      await press(34);
      await p.mouse.move(730, 435);
      await p.mouse.wheel(0, -920);
      await p.waitForTimeout(760);
      await photo("port");
      await press(18);
      await wait(11, 3);
      if (demo === "rail") {
        await press(19);
        await wait(11, 4);
        await p.waitForTimeout(880);
        await photo("convoy");
      } else {
        await press(17);
        await clickMinimap(p, 7, 1);
        await p.waitForTimeout(530);
        const pos = await p.evaluate(() => window.__rts.projectWorld(7, 0, 1));
        await p.mouse.click(pos.x, pos.y);
        await wait(11, 2);
        await wait(4, -1);
        await photo("battle");
        await press(16);
        await p.mouse.click(pos.x, pos.y);
        await p.waitForFunction(
          () =>
            window.__rts
              .inspectFleet()
              .some((key, i, n) => i % 20 === 0 && key === 1 && n[i + 9] === 0),
          null,
          { timeout: 35000 },
        );
        await p.waitForTimeout(500);
        await photo("sunk");
      }
      await press(20);
      await wait(11, 0);
      assert.deepEqual(errors, []);
      console.log("in port", await p.innerText("#sea-stats"));
    } catch (error) {
      await photo("error");
      console.log(
        await p.innerText("#harbor"),
        await p.evaluate(() => window.__rts?.inspectFleet()),
      );
      throw error;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
