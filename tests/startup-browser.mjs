import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";

const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  const p = await browser.newPage();
  const url = process.env.BASE_URL || "http://127.0.0.1:4173/";
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let requests = 0;
  const versions = new Set();
  p.on("request", (r) => {
    const u = new URL(r.url());
    if (/\/(main\.js|sim\.worker\.js|simulation\.wasm)$/.test(u.pathname))
      versions.add(u.searchParams.get("build"));
  });
  await p.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await p.route("**/main.js*", (r) => {
    requests++;
    if (requests === 1)
      return r.fulfill({ contentType: "application/javascript", body: "" });
    return r.continue();
  });
  await p.goto(url);
  await p.click("#single-player");
  assert.equal(await p.isVisible("#map-town"), false);
  assert.equal(await p.isVisible("#map-raids"), false);
  await p.waitForSelector("#map-picker[open]", { timeout: 8000 });
  assert.equal(await p.locator("#map-list button").count(), 5);
  assert.equal(requests, 0, "the map menu can open without the renderer");
  await p.reload();
  await p.click("#single-player");
  await p.click("#map-start");
  const ready = () =>
    p.waitForFunction(
      () => window.__rts?.ready && window.__rts.units.length >= 8,
      null,
      { timeout: 35000 },
    );
  await ready();
  assert.equal(requests, 2, "retry an empty module exactly once");
  assert.equal(versions.size, 1);
  assert.ok(!versions.has(null));
  await p.unroute("**/main.js*");
  await p.route("**/main.js*", (r) => r.abort());
  await p.reload();
  await p.waitForSelector("#load-retry", { timeout: 5000 });
  await p.unroute("**/main.js*");
  await p.click("#load-retry");
  await ready();
  assert.deepEqual(errors, []);
  console.log(
    "Self-contained menu, reload, empty download and manual retry passed",
  );
} finally {
  await browser.close();
}
