import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { minimapPoint } from "./support/map.mjs";
import { mkdir } from "node:fs/promises";
await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const demo of ["rail", "bronze"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 910 } });
    const errors = [];
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => errors.push(String(e)));
    if (demo === "bronze")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    const shot = async (label) =>
      p.screenshot({
        path: "test-results/screenshots/ships-" + demo + "-" + label + ".jpg",
        quality: 93,
      });
    const read = async (key) =>
      p.evaluate((key) => {
        const a = window.__rts.inspectFleet(),
          i = a.findIndex((v, i) => i % 20 === 0 && v === key);
        return a.slice(i, i + 20);
      }, key);
    const reach = async (key, x, z) =>
      p.waitForFunction(
        ([key, x, z]) => {
          const a = window.__rts.inspectFleet(),
            i = a.findIndex((v, i) => i % 20 === 0 && v === key);
          return i >= 0 && Math.hypot(a[i + 6] - x, a[i + 7] - z) < 1.9;
        },
        [key, x, z],
      );
    const press = (id) =>
      p.click('#sea-actions button[data-action="' + id + '"]');
    const click = async (x, z, button = "left", y = 0) => {
      const pos = await p.evaluate(
        ([x, y, z]) => window.__rts.projectWorld(x, y, z),
        [x, y, z],
      );
      await p.mouse.click(pos.x, pos.y, { button });
    };
    try {
      await p.goto(
        (process.env.BASE_URL || "http://127.0.0.1:4173/") +
          "?map=coast&seed=17&demo=" +
          demo +
          "&fleet=1&raids=off",
      );
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.inspectFleet()[0] === 0,
      );
      console.log(demo, await p.evaluate(() => window.__rts.renderer));
      await p.click("#sea-toggle");
      await press(11);
      await p.waitForTimeout(620);
      await shot("port");
      await p.click("#sea-close");
      const a = await read(0);
      await p.keyboard.press("F2");
      await p.waitForTimeout(200);
      console.log(
        "initial selection",
        await p.evaluate(() => window.__rts.selected.length),
        a.slice(2, 8),
      );
      const x = demo === "rail" ? -163 : -9,
        z = a[7] + 10;
      await click(a[6], a[7], "left", 0.7);
      await click(x, z, "right");
      await reach(0, x, z);
      assert.equal(await p.evaluate(() => window.__rts.selected.length), 0);
      console.log("transport arrived", (await read(0)).slice(6, 8));
      await press(4);
      await reach(0, a[6], a[7]);
      const e = await read(8);
      await click(e[6], e[7], "left", 0.8);
      await click(x, z - 16, "right");
      await reach(8, x, z - 16);
      await shot("escort");
      await press(20);
      console.log("escort arrived");
      if (demo === "rail") {
        await press(33);
        await press(30);
        await press(31);
        await p.waitForTimeout(350);
        const c = await read(4);
        await click(c[6], c[7], "left", 0.8);
        await click(-165, c[7] - 9, "right");
        await reach(4, -165, c[7] - 9);
        await p.waitForTimeout(480);
        assert.equal((await read(4))[12], 9);
        await shot("cargo");
        await press(14);
        await p.waitForFunction(() => {
          const a = window.__rts.inspectFleet(),
            i = a.findIndex((v, i) => i % 20 === 0 && v === 4);
          return a[i + 13] === 1 && a[i + 15] === 0;
        });
        console.log("cargo arrived and resumed");
      }
      await press(demo === "rail" ? 30 : 33);
      await press(11);
      const mini = await p.locator("#minimap").boundingBox(),
        north = await p.locator("#north-pointer").textContent();
      const target = minimapPoint(mini, x, a[7] + 17, north);
      await p.mouse.click(target[0], target[1], { button: "right" });
      await reach(0, x, a[7] + 17);
      assert.deepEqual(errors, []);
      console.log("minimap OK");
    } catch (e) {
      await shot("error");
      console.log(
        "failure",
        errors,
        await p.innerText("#harbor"),
        (await read(0)).slice(6, 16),
      );
      throw e;
    }
    await p.close();
  }
} finally {
  await browser.close();
}
