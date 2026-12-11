import { build } from "esbuild";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
const b = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "ts",
    contents: `
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';import {NullEngine} from '@babylonjs/core/Engines/nullEngine';import {Scene} from '@babylonjs/core/scene';import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';import {Vector3} from '@babylonjs/core/Maths/math.vector';import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator';import {createResourceModels} from './src/world/resource-models';import {ResourceView} from './src/render/resource-view';import {resources,RESOURCE_CAPACITY} from './src/world/world';
window.checkLifecycle=()=>{const engine=new NullEngine();engine.getCaps().maxTextureSize=4096;const scene=new Scene(engine),light=new DirectionalLight('sun',new Vector3(1,-1,1),scene),shadows=new ShadowGenerator(256,light);createResourceModels(scene,shadows);const view=new ResourceView(scene,shadows),amount=Float32Array.from(resources.map(r=>RESOURCE_CAPACITY[r.kind])),growth=new Float32Array(resources.length).fill(1);view.update(amount,growth);const results=[];
for(const species of ['oak','alder','pine']){const id=scene.meshes.find(m=>m.metadata?.species===species).metadata.resourceId,parts=scene.meshes.filter(m=>m.metadata?.resourceId===id&&m.metadata?.species===species),scale=parts[0].scaling.x;if(parts.length!==3)throw Error('Missing tree parts');amount[id]=180;view.update(amount,growth);if(parts.filter(m=>m.isEnabled()).length!==1||!parts[1].isEnabled())throw Error('Partial tree stage missing');amount[id]=60;view.update(amount,growth);if(parts.filter(m=>m.isEnabled()).length!==1||!parts[2].isEnabled())throw Error('Low tree stage missing');amount[id]=0;growth[id]=0;view.update(amount,growth);if(parts.some(m=>m.isEnabled()))throw Error('Depleted crown visible');if(scene.meshes.filter(m=>m.metadata?.resourceId===id&&m.isEnabled()).length!==2)throw Error('Stump missing');growth[id]=.6;view.update(amount,growth);if(parts.filter(m=>m.isEnabled()&&m.scaling.x<scale).length!==1)throw Error('Regrowth missing');amount[id]=300;growth[id]=1;view.update(amount,growth);if(parts.filter(m=>m.isEnabled()).length!==1||Math.abs(parts[0].scaling.x-scale)>.0001)throw Error('Tree failed to recover');growth[id]=-1;view.update(amount,growth);if(scene.meshes.some(m=>m.metadata?.resourceId===id&&m.isEnabled()))throw Error('Cleared tree still visible');results.push(species);}
for(const kind of ['rock','bronze','iron']){const id=resources.findIndex(r=>r.kind===kind);amount[id]=0;view.update(amount,growth);if(scene.meshes.some(m=>m.metadata?.resourceId===id&&m.isEnabled()))throw Error('Depleted ore still visible');results.push(kind);}
scene.dispose();engine.dispose();return results;};`,
  },
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  const p = await browser.newPage();
  await p.goto("about:blank");
  await p.addScriptTag({ content: b.outputFiles[0].text });
  assert.deepEqual(await p.evaluate(() => window.checkLifecycle()), [
    "oak",
    "alder",
    "pine",
    "rock",
    "bronze",
    "iron",
  ]);
  console.log(
    "All tree variants deplete, show stumps, regrow and clear; all minerals disappear when depleted.",
  );
} finally {
  await browser.close();
}
