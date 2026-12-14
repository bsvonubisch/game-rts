import { minimapPoint } from "./support/map.mjs";
import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";

// A busy town with a row of houses, opposing entrances and overlapping deliveries.
// Advance six simulation frames per snapshot to accumulate real traffic quickly.
const fixture = (await fs.readFile("src/sim.worker.ts", "utf8"))
  .replaceAll("\r", "")
  .replace(
    "const positions = convoy ? [] : spawnPositions(count);",
    `
api.dev_advance();
api.dev_advance();
const shift = field.homeX + 10;
for (const [kind, x, z, rotation = 0] of [
  [0, -27, -1], [0, -35, -1], [0, -1, -1], [2, 8, -2],
  [4, -10, 12, Math.PI], [6, 0, 12, Math.PI],
  [5, 21, 7], [5, 21, 19, Math.PI],
  [7, -2, 32], [8, -14, 32],
]) api.restore_building(kind, x + shift, z, rotation, 1, 1);
api.restore_mine_level(12,3);
const positions = convoy ? [] : spawnPositions(count);`,
  )
  .replace(
    "// The benchmark runs without a rival.",
    `
// The lodge and mine are the last two buildings in the fixture.
for (let i = 0; i < 6; i++) {
  const id = api.spawn_worker(-13 + shift + 2 * i, 6);
  api.assign_workplace(id, 11 + (i % 2));
}
for (const [i, x, z] of [[5, -102, -24], [6, -98, 7], [7, -114, 5]]) {
  const node = resources.findIndex(r => r.x === x && r.z === z);
  if (node >= 0) api.gather(i, node);
}
// The benchmark runs without a rival.`,
  )
  .replace("if (!paused) {", "if (!paused && tick<4800) {")
  .replace("api.step(1 / 30);", "for(let i=0;i<6;i++)api.step(1/30);")
  .replace("tick++;", "tick+=6;")
  .replace("1000 / 30);", "9);");
const js = await build({
  stdin: {
    contents: fixture,
    resolveDir: path.join(process.cwd(), "src"),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  write: false,
  target: "es2022",
});
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({
      viewport: { width: 1490, height: 1090 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (mode === "gl")
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: js.outputFiles[0].text,
      }),
    );
    await p.goto("http://127.0.0.1:4173/?map=river&seed=0&raids=off&fog=off");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.buildings.length === 13,
    );
    const box = await p.locator("#minimap").boundingBox();
    const home = await p.evaluate(() => window.__rts.buildings[1].x);
    await p.mouse.click(...minimapPoint(box, home, 16));
    await p.mouse.move(1050, 436);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(566, 512, { steps: 10 });
    await p.mouse.up({ button: "middle" });
    await p.mouse.wheel(0, 85);
    await p.waitForFunction(
      () => window.__rts.stock[0] >= 140 && window.__rts.stock[3] >= 100,
    );
    await p.waitForTimeout(1700);
    const stats = await p.evaluate(() => {
      const t = window.__rts,
        r = t.inspectRoads();
      return {
        renderer: t.renderer,
        stock: t.stock,
        buildings: t.buildings.length,
        linked: r.linkedCells,
        worn: r.wornCells,
        trails: r.trailCells,
        painted: r.detailedRoadNodes,
        paintMs: r.texturePaintMs,
        grass: t.inspectTerrain().visibleGrassOnRoad,
      };
    });
    console.log(stats);
    await p.screenshot({
      path: `test-results/screenshots/roads-town-${mode}.png`,
    });
    assert.ok(stats.linked > 0 && stats.worn > 0 && stats.painted > 0);
    assert.ok(stats.trails > 0 && stats.trails < stats.worn * 0.7);
    assert.equal(stats.grass, 0);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
