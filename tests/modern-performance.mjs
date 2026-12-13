import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { clickMinimap } from "./support/map.mjs";
import { useTool } from "./support/toolbar.mjs";
import { catalog } from "../scripts/support/roster.mjs";

const population = catalog.cityPopulation;
const demo = process.argv.includes("--demo");
const duration = Number(process.env.SAMPLE_SECONDS || (demo ? 8.7 : 20)) * 1000;

async function measure(page, scenario) {
  const result = await page.evaluate(async (ms) => {
    const g = window.__rts;
    const frames = [],
      sim = [],
      moving = [],
      draws = [],
      visible = [];
    let first, last;
    await new Promise((resolve) => {
      function frame(t) {
        first ??= t;
        if (last !== undefined) frames.push(t - last);
        last = t;
        if (t - first >= ms) return resolve();
        sim.push(g.simMs);
        draws.push(g.artStats.drawCalls);
        if (frames.length % 20 === 0) {
          moving.push(g.units.filter((u) => u.moving).length);
          visible.push(
            g.units.filter(
              (u) =>
                u.screenX >= 0 &&
                u.screenX < innerWidth &&
                u.screenY >= 0 &&
                u.screenY < innerHeight,
            ).length,
          );
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const mean = (a) => +(a.reduce((s, n) => s + n, 0) / a.length).toFixed(2);
    frames.sort((a, b) => a - b);
    const pct = (p) => Math.round(frames[Math.floor((frames.length - 1) * p)]);
    return {
      version: document.querySelector(".prototype").innerText,
      renderer: g.renderer,
      sites: g.buildings.length,
      units: g.units.length,
      seconds: +((last - first) / 1000).toFixed(1),
      visible: Math.round(mean(visible)),
      moving: Math.round(mean(moving)),
      fps: +(1000 / mean(frames)).toFixed(1),
      p95: pct(0.95),
      p99: pct(0.99),
      max: pct(1),
      over50: frames.filter((t) => t > 50.5).length,
      simMs: mean(sim),
      draws: Math.round(mean(draws)),
      meshes: g.artStats.meshes,
    };
  }, duration);
  console.log(scenario, JSON.stringify(result));
  assert.equal(result.units, population);
  assert.equal(result.sites, 256);
  assert.ok(result.fps >= 15 && result.p95 <= 200, "Severe slowdown");
  return { scenario, ...result };
}

// Fixed camera and orders for a repeatable comparison of the public demo.
// Use fresh pages so the two renderers never share a match or local layout.
async function measureDemo(page, renderer) {
  await page.goto(
    "http://127.0.0.1:4173/?seed=0&raids=off&demo=modern&map=river&fog=off",
  );
  await page.waitForFunction(
    (count) => window.__rts?.units.length === count,
    population,
    { timeout: 60000 },
  );
  await page.waitForTimeout(3000);
  const sample = async (label) => {
    await page.waitForTimeout(900);
    const result = await measure(page, label);
    assert.equal(result.renderer, renderer);
    return result;
  };
  const city = await sample("demo city");
  await page.keyboard.press("F2");
  await page.mouse.click(1020, 575, { button: "right" });
  const march = await sample("demo march");
  assert.ok(march.moving > city.moving, "Army did not start moving");
  await clickMinimap(page, 98, 18);
  const away = await sample("demo away");
  assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
  assert.deepEqual(await page.evaluate(() => window.__rts.displayRestores), []);
  return [city, march, away];
}

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const results = [];
try {
  for (const gl of [false, true]) {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 960 },
      }),
      errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    if (gl)
      await page.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    if (demo) {
      results.push(...(await measureDemo(page, gl ? "WebGL2" : "WebGPU")));
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    await page.goto("http://127.0.0.1:4173/?seed=0&raids=off");
    await page.waitForFunction(() => window.__rts?.ready);
    await useTool(page, "#dev-save-layout");
    await page.waitForFunction(() =>
      localStorage.getItem("first-dawn.layout.v1"),
    );
    const bridge = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("first-dawn.layout.v1")).buildings.find(
        (b) => b.kind === 3,
      ),
    );
    await page.evaluate((layout) => {
      localStorage.setItem("first-dawn.layout.v1", JSON.stringify(layout));
      window.dispatchEvent(new Event("storage"));
    }, catalog.modernCity(bridge));
    await useTool(page, "#dev-load-layout");
    await page.check("#layout-with-staff");
    await page.check("#layout-match-rival");
    await page.click("#layout-accept");
    await page.waitForFunction(
      () =>
        window.__rts.age === 6 &&
        window.__rts.inspectCombat().rival.at(-1) === 6,
      null,
      { timeout: 60000 },
    );
    const info = await page.evaluate(() => {
      const g = window.__rts;
      return {
        sites: g.buildings.length,
        kinds: new Set(g.buildings.map((b) => b.kind)).size,
        staffed: g.units.length,
        garrison: g.units.filter((u) => u.inTower).length,
        camera: g.camera,
        renderer: g.renderer,
      };
    });
    console.log("loaded", info);
    assert.equal(info.renderer, gl ? "WebGL2" : "WebGPU");
    assert.equal(info.kinds, catalog.BUILDINGS.length);
    assert.equal(info.garrison, 20);
    assert.equal(
      info.staffed,
      94,
      "Expected workers, teacher, garrisons and starting units",
    );
    await useTool(page, "#dev-all");
    await page.evaluate(
      ([target, mix]) => {
        const select = document.querySelector("#dev-unit"),
          spawn = document.querySelector("#dev-spawn");

        for (let i = window.__rts.units.length; i < target; i++) {
          select.value = String(mix[i % mix.length]);
          spawn.click();
        }
      },
      [population, catalog.cityMix],
    );
    await page.waitForFunction(
      (n) => window.__rts.units.length === n,
      population,
      { timeout: 90000 },
    );
    assert.equal(
      await page.evaluate(
        () => new Set(window.__rts.units.map((u) => u.kind)).size,
      ),
      14,
    );
    await page.mouse.move(720, 480);
    await page.mouse.wheel(0, 1320);
    await page.waitForTimeout(3000);
    results.push(await measure(page, "working city"));
    await useTool(page, "#dev-raids");
    await useTool(page, "#dev-raid");
    await page.focus("#battlefield");
    await page.keyboard.press("F2");
    const goal = await page.evaluate(() => window.__rts.project(-58, 27));
    console.log("destination", goal);
    assert.ok(goal.x > 0 && goal.x < 1440 && goal.y > 0 && goal.y < 960);
    await page.mouse.click(goal.x, goal.y, { button: "right" });
    await page.waitForFunction(
      () => window.__rts.units.filter((u) => u.moving).length >= 150,
    );
    await page.screenshot({
      path: "test-results/screenshots/modern-crowd-" + info.renderer + ".png",
    });
    results.push(await measure(page, "march with raids"));
    await page.mouse.wheel(0, -9200);
    await page.waitForFunction(
      () => window.__rts.inspectRoads().detailScale > 7,
    );
    await page.waitForTimeout(1400);
    results.push(await measure(page, "close-up streets"));
    assert.deepEqual(errors, []);
    await page.close();
  }
  await writeFile(
    reportPath(
      demo ? "modern-performance-demo.json" : "modern-performance.json",
    ),
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
