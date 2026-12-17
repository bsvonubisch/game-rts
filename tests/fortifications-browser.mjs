import { useTool } from "./support/toolbar.mjs";
import { clickMinimap } from "./support/map.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
await mkdir("test-results/screenshots", { recursive: true });
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    // Fixed Crown Pass layout with a fort and two towers.
    await p.addInitScript(() => {
      const buildings = [
        [0, -93, -1],
        [1, -84, -2],
        [5, -85, 18],
        [5, -69, 18],
        [13, -105, 18],
      ].map(([kind, x, z]) => ({
        kind,
        x,
        z,
        rotation: 0,
        span: kind === 3 ? 34 : undefined,
        progress: 1,
        health: 1,
      }));
      localStorage.setItem(
        "first-dawn.layout.v1",
        JSON.stringify({
          version: 2,
          seed: 17,
          map: "plains",
          age: 3,
          buildings,
        }),
      );
    });
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<6;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    const shot = async (label) => {
      await p.waitForTimeout(260);
      await p.screenshot({
        path: "test-results/screenshots/fort-" + label + "-" + mode + ".png",
      });
    };
    const pan = async (x, z) => {
      await clickMinimap(p, x, z);
      await p.waitForTimeout(750);
    };
    const at = (x, z) =>
      p.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
    const workers = async () => {
      await p.keyboard.press("Escape");
      await p.keyboard.press("F1");
    };
    const aim = async (x, z) => {
      const a = await at(x, z);
      await p.mouse.move(a.x, a.y, { steps: 4 });
      await p.waitForTimeout(140);
      return p.evaluate(() => window.__rts.placement);
    };
    const tool = async (name) => {
      await workers();
      await useTool(p, "#build-" + name);
    };
    const preview = async () => {
      const q = await p.evaluate(() => window.__rts.placement);
      assert.ok(q?.valid, JSON.stringify(q));
      return q.line;
    };
    const waitForCount = async (n) =>
      p.waitForFunction((n) => window.__rts?.buildings?.length === n, n, {
        timeout: 16000,
      });
    try {
      await p.goto(
        "http://127.0.0.1:4173/?map=plains&raids=off&seed=17&match=off&fog=off",
      );
      await p.waitForFunction(() => window.__rts?.ready);
      await useTool(p, "#dev-load-layout");
      await p.click("#layout-accept");
      await waitForCount(5);
      for (const name of ["wood", "stone", "wood", "stone"])
        await useTool(p, "#dev-" + name);
      await pan(-87, 10);
      await tool("hut");
      assert.equal((await aim(-98, 7)).valid, false);
      assert.match(await p.innerText("#placement-banner"), /Mine the stone/i);
      await aim(-93, 7);
      await preview();
      assert.match(await p.innerText("#placement-banner"), /Clears .*tree/);
      await shot("clearing");
      await p.mouse.down();
      await p.mouse.up();
      await waitForCount(6);
      await p.waitForFunction(() =>
        window.__rts.resources.some(
          (r) => r.x === -93 && r.z === 7 && r.remaining === 0,
        ),
      );
      await pan(-78, 20);
      await tool("wall");
      await aim(-85, 18);
      await p.mouse.down();
      await aim(-69, 18);
      assert.deepEqual(
        (await preview()).map((q) => q.x),
        [-81, -77, -73],
      );
      assert.match(await p.innerText("#placement-banner"), /247 slots left/);
      const notice = await p.locator("#toast").boundingBox();
      const previewBox = await p.locator("#placement-banner").boundingBox();
      assert.ok(!notice || notice.y >= previewBox.y + previewBox.height);
      await shot("linked");
      await p.mouse.up();
      await waitForCount(9);
      await p.waitForFunction(
        () => window.__rts.buildings.slice(6).every((b) => b.progress === 1),
        null,
        { timeout: 35000 },
      );
      await shot("complete");
      await tool("gate");
      // Hit the raised masonry rather than the ground at its feet.
      const target = await p.evaluate(() =>
        window.__rts.selectableBuildings.find((b) => b.key === "built:7"),
      );
      await p.mouse.move(target.screenX, target.screenY);
      await p.waitForTimeout(170);
      assert.equal((await preview())[0].replace, 7);
      await shot("gate");
      await p.mouse.down();
      await p.mouse.up();
      await p.waitForFunction(
        () =>
          window.__rts.buildings[7]?.kind === 11 &&
          window.__rts.buildings[7].progress === 1,
        null,
        { timeout: 16000 },
      );
      await tool("wall");
      await aim(-85, 18);
      await p.mouse.down();
      await aim(-77, 30);
      const line = await preview();
      assert.equal(line.length, 5);
      await shot("corner");
      await p.keyboard.press("Tab");
      const blocked = await p.evaluate(() => window.__rts.placement);
      assert.equal(blocked.valid, false, "do not close the gate passage");
      await p.keyboard.press("Tab");
      await preview();
      await p.mouse.up();
      await waitForCount(14);
      await p.waitForFunction(
        () => window.__rts.buildings.slice(9).every((b) => b.progress === 1),
        null,
        { timeout: 30000 },
      );
      await shot("built");
      await tool("tower");
      const corner = await p.evaluate(() =>
        window.__rts.selectableBuildings.find((b) => b.key === "built:11"),
      );
      await p.mouse.move(corner.screenX, corner.screenY);
      await p.waitForTimeout(170);
      assert.equal((await preview())[0].replace, 11);
      await p.mouse.down();
      await p.mouse.up();
      await p.waitForFunction(() => window.__rts.buildings[11].kind === 5);
      await tool("gate");
      await aim(-85, 10);
      await p.mouse.down();
      await aim(-69, 10);
      const gated = await preview();
      assert.equal(gated.filter((p) => p.kind === 11).length, 1);
      await p.keyboard.press("Escape");
      await p.mouse.up();
      assert.equal(await p.evaluate(() => window.__rts.buildings.length), 14);
      await pan(-95, 18);
      await tool("wall");
      await aim(-105, 18);
      await p.mouse.down();
      await aim(-85, 18);
      const fitted = await preview();
      assert.equal(fitted.length, 4);
      await shot("fitted");
      await p.mouse.up();
      await waitForCount(18);
      assert.deepEqual(errors, []);
      console.log(
        "Crown Pass fort, tree clearance, deposits, towers, gates and corners passed",
        mode,
      );
    } catch (e) {
      await shot("failure");
      console.log(
        await p.evaluate(() => ({
          hint: document.querySelector("#placement-banner")?.innerText,
          plan: window.__rts.placement,
          toast: document.querySelector("#toast")?.innerText,
          sites: window.__rts.buildings.map((b) => [
            b.kind,
            b.x,
            b.z,
            b.progress,
          ]),
        })),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
