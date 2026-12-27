import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

await mkdir("test-results/screenshots", { recursive: true });
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30000);
  await page.goto(
    (process.env.BASE_URL || "http://127.0.0.1:4173/") +
      "?map=crossroads&demo=rail&raids=off&seed=3279527557",
  );
  await page.waitForFunction(
    () => window.__rts?.ready && window.__rts.inspectGrid()[1] === 120,
  );
  const energy = () => page.evaluate(() => window.__rts.inspectGrid());
  async function removeStation(remaining) {
    await page.click("#grid-plant");
    await page.waitForSelector("#grid-status:visible");
    assert.match(await page.innerText("#grid-status"), /Station capacity/);
    await page.click("#demolish-building");
    await page.waitForFunction(
      (n) => window.__rts.inspectGrid()[6] === n,
      remaining,
    );
    await page.click("#energy summary");
    await page.waitForFunction(
      () => document.querySelector("#grid-backup").textContent === "Backup",
    );
  }
  async function choose(mode) {
    await page.click("#energy [data-policy='" + mode + "']");
    await page.waitForFunction(
      (n) => window.__rts.inspectGrid()[14] === n,
      mode,
    );
  }
  async function capture(label) {
    await page.mouse.move(640, 350);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: "test-results/screenshots/grid-" + label + ".jpg",
      quality: 92,
    });
    console.log(label, await energy());
  }
  await page.click("#energy summary");
  await removeStation(1);
  assert.match(await page.innerText("#grid-balance"), /55 MW short/);
  const slowed = (await energy())[19];
  assert.ok(slowed > 0 && slowed < 1);
  await choose(3);
  assert.equal((await energy())[19], 1);
  await capture("priority");
  await choose(1);
  const focused = await energy();
  assert.equal(focused[22], 1);
  assert.ok(focused[19] < slowed);
  await removeStation(0);
  await choose(0);
  const backup = await energy();
  assert.equal(backup[1], 0);
  assert.equal(backup[19], 0);
  assert.ok(backup[7] > 0.64 && backup[8] > 0.64);
  assert.equal(backup[20], 0);
  assert.match(await page.innerText("#grid-hint"), /Build a power station/);
  await capture("backup");
  // A total outage still permits slow local deliveries.
  await page.waitForFunction(
    (prev) => window.__rts.inspectGrid()[10] > prev,
    backup[10],
    { timeout: 45000 },
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.__rts.errors), []);
} finally {
  await browser.close();
}
