import { build } from "esbuild";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
const original = await fs.readFile("src/sim.worker.ts", "utf8");
const source = original
  .replace(
    "function reset(count: number, layout?: Layout) {",
    "function reset(count: number, layout?: Layout) { count = 200;",
  )
  .replace(
    "  tick = 0;",
    `  for(let i=0;i<200;i++)api.move_unit(i,39+(i%7)*1.7,-13+Math.floor(i/7)*1.7,0);\n  tick = 0;`,
  );
const fixture = await build({
  stdin: {
    contents: source,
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
  }),
  results = [];
await fs.mkdir("test-results/screenshots", { recursive: true });
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<8;i++)cb()},ms);\n" +
          fixture.outputFiles[0].text,
      }),
    );
    await p.goto("http://127.0.0.1:4173/?raids=off");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length === 200,
    );
    const river = 27 + Math.sin(13 * 0.065) * 5,
      b = await p.locator("#minimap").boundingBox();
    await p.mouse.click(
      b.x + ((river + 56) / 112) * b.width,
      b.y + ((56 - 13) / 112) * b.height,
    );
    await p.mouse.move(700, 500);
    await p.mouse.wheel(0, -350);
    await p.waitForTimeout(1000);
    await p.screenshot({
      path: `test-results/screenshots/bridge-crowd-${fallback ? "webgl" : "webgpu"}.png`,
    });
    await p.waitForFunction(
      () =>
        window.__rts.units.every((u) => u.x > 27 + Math.sin(u.z * 0.065) * 5),
      null,
      { timeout: 35000 },
    );
    const count = await p.evaluate(
      () =>
        window.__rts.units.filter((u) => u.x > 27 + Math.sin(u.z * 0.065) * 5)
          .length,
    );
    assert.equal(count, 200);
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      crossed: count,
      errors,
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("bridge-crowds-validation.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(results);
} finally {
  await browser.close();
}
