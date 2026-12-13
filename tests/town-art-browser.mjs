import { useTool } from "./support/toolbar.mjs";
import { minimapPoint } from "./support/map.mjs";
import { build } from "esbuild";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { browserExecutable } from "./support/browser.mjs";
const source = (await fs.readFile("src/sim.worker.ts", "utf8")).replace(
  "const positions = spawnPositions(count);",
  `for (const [x,z] of [[-28,-1],[-1,-1],[7,1],[-27,13],[-9,15],[-1,15],[7,29]]) {if(api.can_place(0,x,z))api.add_starting_building(0,x,z,0);}\n const positions = spawnPositions(count);`,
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
});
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
        body: fixture.outputFiles[0].text,
      }),
    );
    await p.goto("http://127.0.0.1:4173/?raids=off");
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.buildings.length >= 6,
    );
    const b = await p.locator("#minimap").boundingBox();
    await p.mouse.click(...minimapPoint(b, -12, 8));
    await p.mouse.move(650, 500);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(1220, 500, { steps: 20 });
    await p.mouse.up({ button: "middle" });
    await p.mouse.wheel(0, -500);
    for (let age = 0; age < 3; age++) {
      if (age) await useTool(p, "#dev-advance");
      await p.waitForFunction((a) => window.__rts.age === a, age);
      await p.mouse.move(20, 500);
      await p.waitForTimeout(age === 2 ? 4300 : 3200);
      const smoke = () => p.evaluate(() => window.__rts.inspectSmoke());
      const plumes = await smoke();
      const houses = await p.evaluate(() =>
        window.__rts.buildings.filter((b) => b.kind === 0 && b.progress >= 1),
      );
      assert.equal(plumes.length, age === 2 ? houses.length : 0);
      for (const plume of plumes) {
        const house = houses.find((b) => b.id === plume.id);
        assert.ok(Math.abs(plume.origin[0] - house.x + 1.4) < 0.001);
        assert.ok(Math.abs(plume.origin[2] - house.z + 1.2) < 0.001);
        assert.ok(plume.puffs.length > 1);
        assert.ok(plume.puffs.every((puff) => puff[1] > plume.origin[1]));
      }
      await p.screenshot({
        path:
          "test-results/screenshots/town-road-" +
          age +
          "-" +
          (fallback ? "webgl" : "webgpu") +
          ".png",
      });
      const f = await p.evaluate(() => window.__rts.inspectTerrain());
      assert.equal(f.visibleGrassInside, 0);
      assert.equal(f.visibleGrassOnRoad, 0);
      assert.ok(f.maxGroundError < 0.01);
      if (age === 2) {
        assert.notDeepEqual(await smoke(), plumes, "the smoke moves");
        await p.locator("#pause").click();
        await p.waitForTimeout(250);
        const frozen = await smoke();
        await p.waitForTimeout(350);
        assert.deepEqual(await smoke(), frozen, "pause freezes the smoke");
        await p.locator("#reset").click();
        await p.waitForFunction(() => window.__rts.age === 0);
        assert.deepEqual(await smoke(), []);
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
  console.log(
    "Town streets and foundations rendered in all ages and both renderers.",
  );
} finally {
  await browser.close();
}
