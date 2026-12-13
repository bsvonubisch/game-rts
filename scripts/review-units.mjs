import { catalog, activeUnit, ageHeaders } from "./support/roster.mjs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { browserExecutable } from "../tests/support/browser.mjs";
import assert from "node:assert/strict";
const bundle = await build({
  entryPoints: ["scripts/support/unit-review.ts"],
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
  }),
  dir = "test-results/unit-art";
await mkdir(dir, { recursive: true });
const workers = process.argv.includes("--workers");
const label = process.env.ART_LABEL || (workers ? "workers" : "after");
const kinds = workers ? Array(6).fill(1) : catalog.recruits.map((_, k) => k);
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
    for (const [row, kind] of kinds.entries())
      for (let age = 0; age < catalog.AGES.length; age++) {
        if (!activeUnit(kind, age)) {
          cells.push("<div></div>");
          continue;
        }
        const r = await p.evaluate(
          ([a, k, id]) => window.renderUnit(a, k, "idle", false, false, id),
          [age, kind, workers ? row : 0],
        );
        assert.ok(r.vertices > 0);
        assert.ok(r.reusesGeometry, "repeated appearances share geometry");
        if (workers) assert.equal(r.appearance, row);
        assert.ok(
          r.meshes <=
            ([2, 6, 8, 17].includes(kind)
              ? 18
              : kind === 3
                ? 6
                : kind <= 5
                  ? 5
                  : 14),
          JSON.stringify({ age, kind, meshes: r.meshes }),
        );
        assert.notDeepEqual(
          r.animation.before,
          r.animation.after,
          "moving joints animate",
        );
        assert.deepEqual(
          r.animation.after,
          r.animation.paused,
          "pause keeps joints fixed",
        );
        for (let resource = 0; resource < 4; resource++)
          assert.deepEqual(
            r.animation.cargo[resource],
            [0, 1, 2, 3].map(
              (i) => (kind === 1 || kind === 6) && i === resource,
            ),
          );
        if (kind === 6)
          assert.ok(r.cartLoadsOnFrame, "Cart cargo stays on its frame");
        assert.ok([...r.min, ...r.max].every(Number.isFinite));
        stats.push({
          age,
          kind,
          variant: r.appearance,
          vertices: r.vertices,
          min: r.min,
          max: r.max,
        });
        cells.push(
          `<figure><img src="${r.png}"><figcaption>${workers ? "Worker " + (row + 1) : catalog.unitLabel(kind, age)}</figcaption></figure>`,
        );
        await writeFile(
          `${dir}/${label}-${age}-${kind}-${workers ? row + "-" : ""}${renderer}.png`,
          Buffer.from(r.png.split(",")[1], "base64"),
        );
      }
    // Inspect working, loaded and rear silhouettes as well as standing portraits.
    for (let age = 0; age < catalog.AGES.length; age++)
      for (const pose of ["work", "carry", "back"]) {
        const r = await p.evaluate(
          ([age, pose]) => window.renderUnit(age, 1, pose, pose === "back"),
          [age, pose],
        );
        await writeFile(
          `${dir}/${label}-worker-${age}-${pose}-${renderer}.png`,
          Buffer.from(r.png.split(",")[1], "base64"),
        );
      }
    assert.deepEqual(errors, []);
    await p.close();
    const sheet = await browser.newPage({
      viewport: { width: 1620, height: 960 },
    });
    await sheet.setContent(
      `<style>*{box-sizing:border-box}body{margin:0;background:#e4decd;color:#27372e;font:16px system-ui}header{padding:24px 30px 12px}h1{margin:0 0 8px;font-size:26px}p{margin:0;color:#6b6d59}.ages,.grid{display:grid;grid-template-columns:repeat(${catalog.AGES.length},1fr);gap:10px;padding:0 20px}.ages{margin:20px 0 8px;font-size:19px;font-weight:700;text-align:center}.grid{padding-bottom:20px}figure{margin:0;background:#e3decc;border-radius:8px;overflow:hidden;border:1px solid #c8c4ac}img{width:100%;display:block}figcaption{text-align:center;padding:4px 0 10px;font-weight:600}</style><header><h1>First Dawn · Unit progression</h1><p>Actual game models · Actual outfits and equipment · ${renderer}</p></header><div class="ages">${ageHeaders}</div><div class="grid">${cells.join("")}</div>`,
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
