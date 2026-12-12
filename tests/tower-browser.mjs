import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { testHouse } from "./browser-helpers.mjs";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const state = () => page.evaluate(() => window.__rts),
  towers = () => page.evaluate(() => window.__rts.inspectTowers());
const point = (x, z) =>
  page.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
async function pan(x, z) {
  const b = await page.locator("#minimap").boundingBox();
  await page.mouse.click(...minimapPoint(b, x, z));
  await page.waitForTimeout(750);
}
async function move(key, x, z) {
  await pan(x, z);
  await page.keyboard.press(key);
  await page.keyboard.press("m");
  const p = await point(x, z);
  await page.mouse.click(p.x, p.y);
}
async function selectUnit(id, double = false) {
  let u = (await state()).units[id];
  await pan(u.x, u.z);
  u = (await state()).units[id];
  if (double) await page.mouse.dblclick(u.screenX, u.screenY);
  else {
    // At the default angle the tower roof can hide the exit. Box-select
    // the released unit without clicking through the roof.
    await page.mouse.move(u.screenX - 9, u.screenY - 9);
    await page.mouse.down();
    await page.mouse.move(u.screenX + 9, u.screenY + 9, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction((id) => window.__rts.selected.includes(id), id);
    assert.deepEqual((await state()).selected, [id]);
  }
}
async function towerClick(id, right = false) {
  const t = (await state()).buildings[id];
  await pan(t.x, t.z);
  const b = (await state()).selectableBuildings.find(
    (b) => b.key === "built:" + id,
  );
  await page.mouse.click(b.screenX, b.screenY, {
    button: right ? "right" : "left",
  });
}
try {
  await fs.mkdir("test-results/screenshots", { recursive: true });
  if (process.env.WEBGL)
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "gpu", { value: undefined }),
    );
  await page.route("**/sim.worker.js*", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      response: r,
      body:
        "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<3;i++)cb()},ms);\n" +
        (await r.text()),
    });
  });
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
    waitUntil: "networkidle",
  });
  await page.waitForFunction(
    () => window.__rts.ready && window.__rts.units.length === 8,
  );
  await page.waitForTimeout(750);
  await move("F2", -42, -40);
  await page.waitForFunction(
    () => window.__rts.units.slice(0, 5).every((u) => !u.moving),
    null,
    { timeout: 25000 },
  );
  await useTool(page, "#dev-wood");
  await useTool(page, "#dev-stone");
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 1);
  await pan(0, 15);
  await page.keyboard.press("F1");
  await page.locator("#build-tower").click();
  let chosen;
  for (const [x, z] of [
    [2, 12],
    [-2, 16],
    [0, 24],
    [-6, 20],
    [-4, 12],
  ]) {
    const p = await point(x, z);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(100);
    if ((await state()).placement.valid) {
      chosen = p;
      break;
    }
  }
  assert.ok(chosen);
  await page.screenshot({ path: "test-results/screenshots/tower-preview.png" });
  await page.mouse.click(chosen.x, chosen.y);
  await page.waitForFunction(
    () =>
      window.__rts.buildings.length === 4 &&
      window.__rts.buildings[3].progress === 1,
    null,
    { timeout: 30000 },
  );
  assert.equal((await towers()).models[0].crew, 0);
  assert.equal((await state()).units.length, 8);
  assert.deepEqual((await state()).stock.slice(0, 2), [340, 400]);
  await towerClick(3);
  assert.equal(await page.locator("#building-size").textContent(), "6 × 6");
  assert.equal(await page.locator("#tower-count").innerText(), "0 / 4");
  assert.equal(await page.locator("#tower-release-all").isDisabled(), true);
  await testHouse(page);
  await page.locator("#dev-unit").selectOption("3");
  await page.locator("#dev-spawn").click();
  await page.locator("#dev-spawn").click();
  await page.waitForFunction(() => window.__rts.units.length === 10);
  const population = (await state()).housing.population;
  // The first spawned recruit can be hidden behind the tower roof.
  await selectUnit(2, true);
  assert.equal((await state()).selected.length, 4);
  await towerClick(3, true);
  await page.waitForFunction(
    () => window.__rts.inspectTowers().models[0].crew === 4,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(750);
  assert.equal((await state()).housing.population, population);
  assert.equal(await page.locator("#tower-count").innerText(), "4 / 4");
  assert.equal(await page.locator("#tower-slots button:visible").count(), 4);
  await page.screenshot({
    path: "test-results/screenshots/defense-tower-bronze-garrison.png",
  });
  const occupants = (await state()).units
    .map((u, id) => (u.inTower ? id : -1))
    .filter((id) => id >= 0);
  assert.equal(occupants.length, 4);
  assert.ok(
    await page.evaluate(
      (ids) =>
        ids.every(
          (id) => !window.__rts.inspectCombat().visuals.friendlyHealthBars[id],
        ),
      occupants,
    ),
    "garrison health bars are hidden",
  );
  await page.keyboard.press("F2");
  assert.equal(
    (await state()).selected.length,
    3,
    "garrison does not get ground army move orders",
  );
  await move("F1", -42, -30);
  await page.waitForFunction(
    () => window.__rts.units.filter((u) => !u.inTower).every((u) => !u.moving),
    null,
    { timeout: 25000 },
  );
  await towerClick(3);
  await useTool(page, "#dev-enemy");
  await page.waitForFunction(
    () => window.__rts.inspectCombat().battle[4] > 0,
    null,
    { timeout: 30000 },
  );
  assert.ok((await state()).units.filter((u) => u.inTower).length === 4);
  await useTool(page, "#dev-enemy-kind", "3");
  for (let i = 0; i < 3; i++) await useTool(page, "#dev-enemy");
  await page.waitForFunction(
    () => window.__rts.units.some((u) => u.inTower && u.hp < 70),
    null,
    { timeout: 30000 },
  );
  await page.screenshot({
    path: "test-results/screenshots/tower-archers-under-fire.png",
  });
  await page.waitForFunction(
    () => window.__rts.inspectCombat().battle[4] >= 4,
    null,
    { timeout: 30000 },
  );
  await towerClick(3);
  const remainingCrew = (await towers()).models[0].crew;
  assert.ok(remainingCrew > 0);
  const released = (await state()).units.findIndex((u) => u.inTower);
  await page
    .locator('#tower-slots button[data-unit="' + released + '"]')
    .click();
  await page.waitForFunction((id) => !window.__rts.units[id].inTower, released);
  await page.waitForFunction(
    (id) => window.__rts.inspectCombat().visuals.friendlyHealthBars[id],
    released,
  );
  assert.equal((await towers()).models[0].crew, remainingCrew - 1);
  await selectUnit(released);
  await towerClick(3, true);
  await page.waitForFunction(
    (count) => window.__rts.inspectTowers().models[0].crew === count,
    remainingCrew,
  );
  if (remainingCrew < 4) {
    for (let i = remainingCrew; i < 4; i++)
      await page.locator("#dev-spawn").click();
    await page.waitForTimeout(750);
    const recruit = (await state()).units.findIndex(
      (u) => u.kind === 3 && u.alive && !u.inTower,
    );
    await selectUnit(recruit, true);
    await towerClick(3, true);
    await page.waitForFunction(
      () => window.__rts.inspectTowers().models[0].crew === 4,
    );
  }
  const finalOccupants = (await state()).units
    .map((u, id) => (u.inTower ? id : -1))
    .filter((id) => id >= 0);
  await page.waitForTimeout(750);
  await towerClick(3);
  assert.match(
    await page.locator("#building-purpose").textContent(),
    /crossbow guards.*Range 18/,
  );
  assert.equal((await towers()).models[0].crew, 4);
  await page.screenshot({
    path: "test-results/screenshots/defense-tower-bronze.png",
  });
  await page.locator("#dev-advance").click();
  await page.waitForFunction(() => window.__rts.age === 2);
  await page.waitForTimeout(750);
  await towerClick(3);
  assert.equal((await towers()).models[0].crew, 4);
  for (const id of finalOccupants) {
    assert.ok((await state()).units[id].inTower);
    const position = await page.evaluate(
      (id) => window.__rts.inspectArt(id).position,
      id,
    );
    assert.ok(
      Math.abs(position[1] - (await towers()).models[0].position[1] - 4.035) <
        0.02,
      "Iron archers stand on the unchanged tower deck",
    );
  }
  await page.screenshot({
    path: "test-results/screenshots/defense-tower-iron.png",
  });
  const before = (await state()).housing.population;
  await page.locator("#demolish-building").click();
  await page.waitForFunction(
    () => window.__rts.inspectTowers().models.length === 0,
  );
  await page.waitForTimeout(750);
  assert.equal((await state()).housing.population, before);
  for (const id of finalOccupants) {
    assert.equal((await state()).units[id].inTower, false);
    assert.ok((await state()).units[id].alive);
  }
  await page.keyboard.press("F2");
  assert.equal((await state()).selected.length, 7);
  assert.deepEqual(errors, []);
  assert.deepEqual((await state()).errors, []);
  const result = {
    passed: true,
    renderer: (await state()).renderer,
    checks: [
      "compact 6x6 tower starts empty",
      "correct cost and no automatic crew",
      "four ground archers enter and retain housing",
      "garrison excluded from ground army orders",
      "automatic ranged defense",
      "enemy archers damage garrison",
      "individual release and refill",
      "Bronze adobe model with range 18",
      "Iron round stone model preserves all four archers and deck height",
      "demolition releases surviving archers without changing population",
    ],
  };
  await fs.writeFile(
    reportPath(
      "tower-" + (process.env.WEBGL ? "webgl" : "webgpu") + "-validation.json",
    ),
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(result);
} catch (e) {
  await page.screenshot({ path: "test-results/screenshots/tower-failure.png" });
  console.log(
    JSON.stringify(
      { errors, state: await state(), towers: await towers() },
      null,
      2,
    ),
  );
  throw e;
} finally {
  await browser.close();
}
