import { useTool } from "./support/toolbar.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { reportPath } from "./support/output.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [],
  checks = [];
page.on("pageerror", (e) => errors.push(String(e)));
await fs.mkdir("test-results/screenshots", { recursive: true });
await page.route("**/sim.worker.js*", async (route) => {
  const response = await route.fetch();
  await route.fulfill({
    response,
    body:
      "const nativeInterval=globalThis.setInterval;globalThis.setInterval=(callback,delay)=>nativeInterval(()=>{for(let i=0;i<6;i++)callback();},delay);\n" +
      (await response.text()),
  });
});
const state = () => page.evaluate(() => window.__rts);
const movePointer = async (x, z) => {
  const p = await page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(100);
  return p;
};
const choose = async (ids) => {
  await page.keyboard.press("Escape");
  for (let i = 0; i < ids.length; i++) {
    const u = (await state()).units[ids[i]];
    if (i) await page.keyboard.down("Shift");
    await page.mouse.click(u.screenX, u.screenY);
    if (i) await page.keyboard.up("Shift");
  }
  assert.deepEqual(
    (await state()).selected.sort((a, b) => a - b),
    ids,
  );
};
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts?.ready && window.__rts.units.length === 8,
  );
  assert.deepEqual((await state()).housing, {
    population: 8,
    capacity: 8,
    housed: 8,
    needed: 0,
    available: 0,
  });
  assert.equal(await page.locator("#housed-count").innerText(), "8");
  assert.equal((await state()).housing.needed, 0);
  const hut = (await state()).selectableBuildings.find(
    (b) => b.key === "built:0",
  );
  await page.mouse.click(hut.screenX, hut.screenY);
  assert.equal(
    await page.locator("#house-occupancy").innerText(),
    "8 / 8 housed",
  );
  assert.equal(
    await page.locator("#house-availability").innerText(),
    "0 places available · 0 recruits reserved settlement-wide",
  );
  checks.push("starting settlement and individual hut housing");
  await page.locator("#pause").click();
  for (const [ids, kind] of [
    [[5], "tree"],
    [[6, 7], "rock"],
  ]) {
    await choose(ids);
    const node = (await state()).resources
      .filter(
        (r) =>
          r.kind === kind &&
          r.screenX > 250 &&
          r.screenX < 1030 &&
          r.screenY > 220 &&
          r.screenY < 600,
      )
      .sort((a, b) => Math.hypot(a.x + 5, a.z) - Math.hypot(b.x + 5, b.z))[0];
    await page.mouse.click(node.screenX, node.screenY, { button: "right" });
  }
  await page.locator("#pause").click();
  await page.waitForFunction(
    () => window.__rts.stock[0] >= 220 && window.__rts.stock[1] >= 130,
    null,
    { timeout: 60000 },
  );
  await page.keyboard.press("F1");
  await page.locator("#worker-stop").click();
  await page.waitForFunction(() => window.__rts.units.every((u) => !u.moving));
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 1);
  await useTool(page, "#dev-bronze");
  await page.waitForFunction(() => window.__rts.stock[2] > 0);
  const stocks = (await state()).stock;
  for (const [button, kind] of [
    ["build-hut", 0],
    ["build-storehouse", 1],
    ["build-stable", 6],
  ]) {
    await page.locator("#" + button).click();
    await movePointer(-4, 26);
    const p = (await state()).placement;
    assert.equal(p.kind, kind);
    assert.ok(
      p.visible && p.meshes >= 1 && p.vertices > 1000,
      "merged finished geometry is present",
    );
    assert.equal((await state()).exitVisible, kind !== 0);
    await page.screenshot({
      path: `test-results/screenshots/preview-${kind}.png`,
    });
    await page.keyboard.press("Escape");
    assert.equal((await state()).placement, null);
    assert.deepEqual((await state()).stock, stocks);
  }
  checks.push(
    "finished-model previews for every building, correct exit visibility, free cancellation",
  );
  await page.locator("#build-stable").click();
  const point = await movePointer(-4, 26);
  const camera = (await state()).camera;
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(150);
  let p = (await state()).placement;
  assert.ok(Math.abs(p.rotation - 0.3) < 0.01);
  assert.ok(p.valid);
  const beforeFine = p.rotation;
  await page.keyboard.down("Shift");
  await page.mouse.wheel(0, 100);
  await page.keyboard.up("Shift");
  await page.waitForTimeout(150);
  assert.ok(
    Math.abs((await state()).placement.rotation - beforeFine - 0.05) < 0.01,
  );
  await page.keyboard.down("e");
  await page.waitForTimeout(300);
  await page.keyboard.up("e");
  p = (await state()).placement;
  assert.ok(p.rotation > 0.55 && p.rotation < 1.1);
  assert.ok(Math.abs((await state()).camera.alpha - camera.alpha) < 0.001);
  assert.ok(Math.abs((await state()).camera.radius - camera.radius) < 0.001);
  const beforeDrag = p.rotation;
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(point.x + 35, point.y);
  await page.mouse.up({ button: "middle" });
  await page.waitForTimeout(120);
  p = (await state()).placement;
  assert.ok(Math.abs(p.rotation - beforeDrag - 0.28) < 0.02);
  assert.equal(p.x, -4);
  assert.equal(p.z, 26);
  await movePointer(-4, 26);
  p = (await state()).placement;
  assert.ok(p.valid);
  assert.ok(
    Math.hypot(
      p.exit.x - (-4 + Math.sin(p.rotation) * 7),
      p.exit.z - (26 + Math.cos(p.rotation) * 7),
    ) < 0.001,
  );
  await page.screenshot({
    path: "test-results/screenshots/rotated-preview.png",
  });
  const rotation = p.rotation,
    exit = p.exit;
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 4);
  assert.ok(
    Math.abs((await state()).buildings[3].rotation - rotation) < 0.00001,
  );
  assert.equal((await state()).placement, null);
  await page.waitForFunction(
    () => window.__rts.buildings[3].progress === 1,
    null,
    { timeout: 15000 },
  );
  const built = (await state()).selectableBuildings.find(
    (b) => b.key === "built:3",
  );
  await page.mouse.click(built.screenX, built.screenY);
  await page.waitForFunction(() => window.__rts.exitVisible);
  assert.ok(
    await page.locator("#train-rider").isDisabled(),
    "full housing blocks recruitment",
  );
  await page.keyboard.press("F1");
  await page.locator("#build-hut").click();
  const housePoint = await movePointer(14, 3);
  await page.mouse.wheel(0, 210);
  await page.waitForTimeout(150);
  assert.ok((await state()).placement.valid);
  await page.mouse.click(housePoint.x, housePoint.y);
  await page.waitForFunction(() => window.__rts.buildings.length === 5);
  await page.locator("#pause").click();
  await page.waitForTimeout(700);
  const foundation = (await state()).selectableBuildings.find(
    (b) => b.key === "built:4",
  );
  await page.mouse.click(foundation.screenX, foundation.screenY);
  assert.equal(
    await page.locator("#house-occupancy").innerText(),
    "0 / 8 housed",
  );
  assert.equal((await state()).housing.capacity, 8);
  assert.match(
    await page.locator("#house-availability").innerText(),
    /construction/,
  );
  await page.locator("#pause").click();
  await page.waitForFunction(
    () => window.__rts.buildings[4].progress === 1,
    null,
    { timeout: 15000 },
  );
  const trainer = (await state()).selectableBuildings.find(
    (b) => b.key === "built:3",
  );
  await page.mouse.click(trainer.screenX, trainer.screenY);
  await page.locator("#train-rider").click();
  await page.waitForFunction(() => window.__rts.units.length === 9, null, {
    timeout: 15000,
  });
  const rider = (await state()).units[8];
  assert.ok(Math.hypot(rider.x - exit.x, rider.z - exit.z) <= 2.7);
  const completed = (await state()).selectableBuildings.find(
    (b) => b.key === "built:4",
  );
  await page.mouse.click(completed.screenX, completed.screenY);
  await page.waitForFunction(
    () =>
      document.getElementById("house-occupancy").textContent === "1 / 8 housed",
  );
  assert.deepEqual((await state()).housing, {
    population: 9,
    capacity: 16,
    housed: 9,
    needed: 0,
    available: 7,
  });
  assert.equal((await state()).housing.needed, 0);
  assert.equal(
    await page.locator("#house-availability").innerText(),
    "7 places available · 0 recruits reserved settlement-wide",
  );
  await page.screenshot({
    path: "test-results/screenshots/housing-completed.png",
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  const top = await page.locator("#housing-summary").boundingBox();
  assert.ok(top.x >= 0 && top.x + top.width < 1280 && top.y + top.height <= 94);
  const reset = await page.locator("#reset").boundingBox();
  assert.ok(reset.x + reset.width <= 1280);
  await page.screenshot({ path: "test-results/screenshots/housing-1280.png" });
  await page.locator("#reset").click();
  await page.click("#layout-accept");
  await page.waitForFunction(
    () =>
      window.__rts.housing.needed === 0 && window.__rts.housing.capacity === 8,
  );
  checks.push(
    "full housing blocks recruitment; completed houses unlock recruits and show occupancy; reset and narrow layout",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  await fs.writeFile(
    reportPath("placement-validation.json"),
    JSON.stringify(
      { passed: true, clockMultiplier: 6, checks, errors },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ passed: true, checks }, null, 2));
} catch (error) {
  console.error(error);
  console.log(
    JSON.stringify(
      {
        checks,
        errors,
        state: await page.evaluate(() => ({
          placement: window.__rts.placement,
          buildings: window.__rts.buildings,
          housing: window.__rts.housing,
          stock: window.__rts.stock,
          selected: window.__rts.selected,
          selectedBuilding: window.__rts.selectedBuilding,
        })),
      },
      null,
      2,
    ),
  );
  await page.screenshot({
    path: "test-results/screenshots/placement-failure.png",
  });
  process.exitCode = 1;
} finally {
  await browser.close();
}
