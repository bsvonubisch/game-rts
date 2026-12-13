import { catalog, ageHeaders } from "./support/roster.mjs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { browserExecutable } from "../tests/support/browser.mjs";
import assert from "node:assert/strict";
const bundle = await build({
  entryPoints: ["scripts/support/building-review.ts"],
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
  }),
  dir = "test-results/building-art";
await mkdir(dir, { recursive: true });
const label = process.env.ART_LABEL || "after";
const kinds = catalog.BUILDINGS.map((_, k) => k);
try {
  for (const fallback of process.env.ART_BASELINE ? [false] : [false, true]) {
    const p = await browser.newPage({ viewport: { width: 560, height: 400 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.route("**/art-review", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<style>body{margin:0}canvas{width:560px;height:400px}</style><canvas width="560" height="400"></canvas>',
      }),
    );
    await p.goto("http://127.0.0.1:4173/art-review");
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    const renderer = await p.evaluate((f) => window.initReview(f), fallback),
      cells = [],
      stats = [];
    for (const kind of kinds)
      for (let age = 0; age < catalog.AGES.length; age++) {
        if (catalog.buildingAge(kind) > age) {
          cells.push("<div></div>");
          continue;
        }
        const r = await p.evaluate(
          ([a, k]) => window.renderBuilding(a, k),
          [age, kind],
        );
        const { half, halfWidth = half } = catalog.BUILDINGS[kind];
        assert.ok(
          Math.max(Math.abs(r.min[0]), Math.abs(r.max[0])) <= halfWidth + 0.5 &&
            Math.max(Math.abs(r.min[2]), Math.abs(r.max[2])) <= half + 0.5,
          JSON.stringify({ age, kind, min: r.min, max: r.max }),
        );
        assert.ok(r.vertices > 0 && r.meshes > 0);
        if (![7, 8, 14, 23, 34].includes(kind)) assert.equal(r.meshes, 1);
        stats.push({ age, kind, vertices: r.vertices, min: r.min, max: r.max });
        cells.push(
          `<figure><img src="${r.png}"><figcaption>${catalog.buildingLabel(kind, age)}</figcaption></figure>`,
        );
        await writeFile(
          `${dir}/${label}-${age}-${kind}-${renderer}.png`,
          Buffer.from(r.png.split(",")[1], "base64"),
        );
      }
    assert.deepEqual(errors, []);
    await p.close();
    const sheet = await browser.newPage({
      viewport: { width: 1620, height: 960 },
    });
    await sheet.setContent(
      `<style>*{box-sizing:border-box}body{margin:0;background:#e4decd;color:#27372e;font:16px system-ui}header{padding:24px 30px 12px}h1{margin:0 0 8px;font-size:26px}p{margin:0;color:#6b6d59}.ages,.grid{display:grid;grid-template-columns:repeat(${catalog.AGES.length},1fr);gap:10px;padding:0 20px}.ages{margin:20px 0 8px;font-size:19px;font-weight:700;text-align:center}.grid{padding-bottom:20px}figure{margin:0;background:#e3decc;border-radius:8px;overflow:hidden;border:1px solid #c8c4ac}img{width:100%;display:block}figcaption{text-align:center;padding:4px 0 10px;font-weight:600}</style><header><h1>First Dawn · Building progression</h1><p>Actual game models · Same camera and scale · ${renderer}</p></header><div class="ages">${ageHeaders}</div><div class="grid">${cells.join("")}</div>`,
    );
    await sheet
      .locator("img")
      .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
    await sheet.screenshot({
      path: `${dir}/${label}-${renderer}-sheet.png`,
      fullPage: true,
    });
    await sheet.close();
    await writeFile(
      `${dir}/${label}-${renderer}.json`,
      JSON.stringify(stats, null, 2),
    );
    console.log(
      renderer,
      stats.map((x) => ({ age: x.age, kind: x.kind, vertices: x.vertices })),
    );
  }
} finally {
  await browser.close();
}
