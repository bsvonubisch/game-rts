import { useTool } from "./support/toolbar.mjs";
import { clickMinimap, MAP_SIZE, HALF_MAP } from "./support/map.mjs";
import { reportPath } from "./support/output.mjs";
import { browserExecutable } from "./support/browser.mjs";
import { chromium } from "playwright";
import { build } from "esbuild";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

// Test the actual atlas composition, not a duplicate of its layering logic.
const bundle = await build({
  stdin: {
    contents: `
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TerrainSurface } from './src/world/terrain-surface';
import { Roads } from './src/world/roads';
import { buildingSites } from './src/world/building-ground';
window.checkFoundationLayers=()=>{
 const engine=new NullEngine();engine.getCaps().maxTextureSize=4096;
 const scene=new Scene(engine),surface=new TerrainSurface(scene),roads=new Roads(),scale=2048/${MAP_SIZE};
 if(surface.texture.getSize().width!==2048)throw Error('Test atlas resolution mismatch');
 const c=surface.texture.getContext(),pixel=(x,z)=>Array.from(c.getImageData(Math.round((x+${HALF_MAP})*scale),Math.round((z+${HALF_MAP})*scale),1,1).data).join(',');
 const checks=[];
 for(const age of [0,1,2,3,4,5,6])for(const rotation of [0,.47,1.15]){
   surface.setAge(age);
   const street=()=>{ for(let i=-5;i<=5;i++) roads.links[Math.floor(${HALF_MAP}/2)*(${MAP_SIZE}/2)+Math.floor(${HALF_MAP}/2)+i]=.75 };
   street();surface.setSites([]);surface.paint(roads);
   const points=[];for(let x=-3;x<=3;x+=.6)for(let z=-3;z<=3;z+=.6)points.push([x*Math.cos(rotation)+z*Math.sin(rotation),-x*Math.sin(rotation)+z*Math.cos(rotation)]);
   const sample=()=>points.map(p=>pixel(...p));const original=sample(),line=()=>[-1,0,1].map(x=>pixel(x,1)).join(";"),asphalt=line();
   surface.setSites(buildingSites(new Float32Array([0,0,0,0]),new Float32Array([rotation])));surface.paint(roads);const covered=sample();if(line()!==asphalt)throw Error("Foundation obscures road "+age+"/"+rotation);
   roads.links.fill(0);surface.paint(roads);const noRoad=sample();
   if(JSON.stringify(covered)===JSON.stringify(noRoad))throw Error("Missing road in front of building");
   if(JSON.stringify(original)===JSON.stringify(covered))throw Error('Foundation did not alter surface');
   street();surface.setSites([]);surface.paint(roads);
   if(JSON.stringify(original)!==JSON.stringify(sample()))throw Error('Demolition failed to restore road');
   checks.push({age,rotation,opaque:true,restored:true});
 }
 scene.dispose();engine.dispose();return checks;
};`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "iife",
  write: false,
});

const browser = await chromium.launch({
    executablePath: browserExecutable,
    headless: true,
  }),
  results = [];
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 960 } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "gpu", { value: undefined }),
      );
    await p.route("**/sim.worker.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          "const interval=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>interval(()=>{for(let i=0;i<4;i++)cb()},ms);\n" +
          (await response.text()),
      });
    });
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:4173/?raids=off", {
      waitUntil: "networkidle",
    });
    await p.waitForFunction(
      () => window.__rts?.ready && window.__rts.resources.length > 0,
    );
    const pan = async (x, z) => {
      await clickMinimap(p, x, z);
      await p.waitForTimeout(500);
    };
    await pan(-13, -1);
    await p.mouse.move(600, 450);
    await p.mouse.down({ button: "middle" });
    await p.mouse.move(1180, 450, { steps: 20 });
    await p.mouse.up({ button: "middle" });
    await p.mouse.wheel(0, -400);
    const styles = ["Packed earth", "Compacted clay", "Gravel and stone"];
    for (let age = 0; age < 3; age++) {
      if (age) await p.locator("#dev-advance").click();
      await p.waitForFunction(
        (style) => window.__rts.inspectRoads().foundationStyle === style,
        styles[age],
      );
      assert.equal(
        await p.evaluate(() => window.__rts.inspectRoads().foundationSites),
        2,
      );
      await p.mouse.move(20, 500);
      await p.waitForTimeout(500);
      await p.screenshot({
        path: `test-results/screenshots/foundation-age-${age}-${fallback ? "webgl" : "webgpu"}.png`,
      });
    }
    await useTool(p, "#dev-wood");
    await useTool(p, "#dev-stone");
    await pan(5, 27);
    await p.locator("#battlefield").focus();
    await p.keyboard.press("F1");
    await p.locator("#placement-free").click();
    await p.locator("#build-hut").click();
    const target = await p.evaluate(() => window.__rts.project(5, 27));
    await p.mouse.move(target.x, target.y);
    await p.keyboard.down("e");
    await p.waitForTimeout(250);
    await p.keyboard.up("e");
    await p.waitForTimeout(150);
    assert.ok(
      await p.evaluate(() => window.__rts.placement.valid),
      "rotated foundation valid",
    );
    await p.mouse.click(target.x, target.y);
    await p.waitForFunction(
      () =>
        window.__rts.buildings.length === 4 &&
        window.__rts.inspectRoads().foundationSites === 3,
    );
    await p.locator("#battlefield").focus();
    await p.keyboard.press("p");
    await p.keyboard.press("Escape");
    assert.ok(
      await p.evaluate(() => window.__rts.buildings[3].progress < 1),
      "foundation appears during construction",
    );
    const rotation = await p.evaluate(() => window.__rts.buildings[3].rotation);
    assert.ok(Math.abs(rotation) > 0.05);
    await p.screenshot({
      path: `test-results/screenshots/foundation-construction-${fallback ? "webgl" : "webgpu"}.png`,
    });
    await p.keyboard.press("p");
    await p.waitForFunction(
      () => window.__rts.buildings[3]?.progress >= 1,
      null,
      { timeout: 25000 },
    );
    const select = await p.evaluate(() => window.__rts.project(5, 27));
    await p.mouse.click(select.x, select.y);
    await p.locator("#demolish-building").click();
    await p.waitForFunction(
      () => window.__rts.inspectRoads().foundationSites === 2,
    );
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    const layers = await p.evaluate(() => window.checkFoundationLayers());
    assert.equal(layers.length, 21);
    assert.deepEqual(errors, []);
    results.push({
      renderer: await p.evaluate(() => window.__rts.renderer),
      passed: true,
      checks: [
        "three foundation ages",
        "rotated construction footprint",
        "demolition clears foundation",
        "streets above foundations at 21 age and rotation combinations",
        "demolition restores covered roads",
      ],
      layers,
    });
    await p.close();
  }
  await fs.writeFile(
    reportPath("foundation-materials-validation.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
