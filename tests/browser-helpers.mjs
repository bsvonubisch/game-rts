import assert from "node:assert/strict";
export async function testHouse(page, x = 5, z = 27) {
  const camera = await page.evaluate(() => window.__rts.camera);
  await page.locator("#dev-wood").click();
  await page.locator("#dev-stone").click();
  const pan = async (x, z) => {
    const b = await page.locator("#minimap").boundingBox();
    await page.mouse.click(
      b.x + ((x + 56) / 112) * b.width,
      b.y + ((56 - z) / 112) * b.height,
    );
    await page.waitForTimeout(750);
  };
  await pan(-2, 4);
  await page.locator("#battlefield").focus();
  await page.keyboard.press("F1");
  await page.locator("#build-hut").click();
  const point = await page.evaluate(
    ([x, z]) => window.__rts.project(x, z),
    [x, z],
  );
  await page.mouse.move(point.x, point.y);
  await page.waitForTimeout(100);
  assert.ok(
    await page.evaluate(() => window.__rts.placement.valid),
    "test house site is valid",
  );
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => window.__rts.housing.capacity >= 16, null, {
    timeout: 30000,
  });
  await page.keyboard.press("Escape");
  await pan(camera.x, camera.z);
}
