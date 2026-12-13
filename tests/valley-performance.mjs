import { useTool } from "./support/toolbar.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

// Fixed camera, seed and clock. Measure the long frames as well as mean FPS.
async function measure(page, scenario) {
  await page.waitForTimeout(1400);
  const stats = await page.evaluate(async () => {
    const times = [],
      sim = [],
      start = performance.now();
    let last;
    await new Promise((resolve) => {
      function frame(t) {
        if (last !== undefined) times.push(t - last);
        last = t;
        if (t - start >= 5000) resolve();
        else requestAnimationFrame(frame);
        sim.push(window.__rts.simMs);
      }
      requestAnimationFrame(frame);
    });
    const game = window.__rts;
    const total = times.reduce((a, b) => a + b, 0);
    times.sort((a, b) => a - b);
    const pct = (q) => Math.round(times[Math.floor((times.length - 1) * q)]);
    return {
      renderer: game.renderer,
      fps: Math.round((1000 * times.length) / total),
      p95: pct(0.95),
      p99: pct(0.99),
      max: pct(1),
      over50: times.filter((t) => t > 50.5).length,
      simMs: +(sim.reduce((a, b) => a + b, 0) / sim.length).toFixed(2),
      draws: game.artStats.drawCalls,
      meshes: game.artStats.meshes,
      paint: game.inspectRoads().texturePaintMs,
      units: game.units.length,
    };
  });
  assert.ok(
    stats.fps >= 15 && stats.p95 <= 200,
    scenario + " severe slowdown " + JSON.stringify(stats),
  );
  console.log(scenario, JSON.stringify(stats));
  return { scenario, ...stats };
}
const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
  }),
  results = [];
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
    await p.waitForFunction(() => window.__rts?.ready);
    results.push(await measure(p, "opening"));
    await useTool(p, "#dev-town");
    await p.check("#layout-match-rival");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () =>
        window.__rts.age === 2 &&
        window.__rts.inspectCombat().rival.at(-1) === 2,
    );
    results.push(await measure(p, "matched towns"));
    await useTool(p, "#benchmark");
    await p.waitForFunction(() => window.__rts.units.length === 200);
    for (let i = 1; i <= 2; i++) {
      await useTool(p, "#dev-advance");
      await p.waitForFunction((a) => window.__rts.age === a, i);
    }
    await p.focus("#battlefield");
    await p.keyboard.press("F2");
    const point = await p.evaluate(() => window.__rts.project(4, 22));
    await p.mouse.click(point.x, point.y, { button: "right" });
    await p.waitForFunction(() => window.__rts.units.some((u) => u.moving));
    results.push(await measure(p, "200 moving"));
    // Stress one full layout, including the boundary between the old and
    // new caps. A closed perimeter of 192 sections surrounds 64 buildings.
    await p.evaluate(() => {
      const buildings = [];
      function add(kind, x, z, rotation = 0) {
        buildings.push({ kind, x, z, rotation, progress: 1, health: 1 });
      }
      add(1, -10, -2);
      for (let row = 0; row < 7; row++)
        for (let col = 0; col < 9; col++) add(0, -96 + 9 * col, -27 + 9 * row);
      for (let x = -130; x <= 10; x += 4)
        for (const z of [-122, 122]) add(x === -62 ? 11 : 10, x, z);
      for (let z = -118; z < 122; z += 4)
        for (const x of [-130, 10]) add(z === 2 ? 11 : 10, x, z, Math.PI / 2);
      localStorage.setItem(
        "first-dawn.layout.v1",
        JSON.stringify({ seed: 0, version: 2, age: 5, buildings }),
      );
      window.dispatchEvent(new Event("storage"));
    });
    await useTool(p, "#dev-load-layout");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () => window.__rts.buildings.length === 256 && window.__rts.age === 5,
    );
    results.push(await measure(p, "256 structures"));
    await useTool(p, "#dev-save-layout");
    await p.click("#layout-accept");
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("first-dawn.layout.v1"))
          .technologies !== undefined,
    );
    assert.equal(
      await p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("first-dawn.layout.v1")).buildings
            .length,
      ),
      256,
    );
    // Exercise crowd separation and fog while keeping the full town in view.
    await p.evaluate(() => {
      document.querySelector("#dev-unit").value = "3";
      const spawn = document.querySelector("#dev-spawn");
      for (let i = window.__rts.units.length; i < 200; i++) spawn.click();
    });
    await p.waitForFunction(() => window.__rts.units.length >= 200);
    await useTool(p, "#dev-raids");
    await useTool(p, "#dev-raid");
    await p.focus("#battlefield");
    await p.keyboard.press("F2");
    const goal = await p.evaluate(() => window.__rts.project(-36, 13));
    await p.mouse.click(goal.x, goal.y, { button: "right" });
    await p.waitForFunction(
      () => window.__rts.units.filter((u) => u.moving).length > 80,
    );
    results.push(await measure(p, "crowded town with raids"));
    assert.deepEqual(errors, []);
    await p.close();
  }
  await writeFile(
    reportPath("valley-performance.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
