// Offline portraits of the actual game models. No extra scenes or render work
// are needed at runtime. Run again after changing a unit's artwork.
import { build } from "esbuild";
import { activeUnit, catalog } from "./support/roster.mjs";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const bundle = await build({
  stdin: {
    contents: `
import {Engine} from '@babylonjs/core/Engines/engine';
import {Scene} from '@babylonjs/core/scene';
import {ArcRotateCamera} from '@babylonjs/core/Cameras/arcRotateCamera';
import {Vector3} from '@babylonjs/core/Maths/math.vector';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight';
import {ClayUnits} from './src/art/clay-units';
const canvas=document.querySelector('canvas'), engine=new Engine(canvas,true,{preserveDrawingBuffer:true,alpha:true});
window.renderPortrait=async (age,kind)=>{
 const scene=new Scene(engine); scene.clearColor=new Color4(0,0,0,0);
 const fill=new HemisphericLight('fill',new Vector3(0,1,0),scene); fill.intensity=.85; fill.groundColor=new Color3(.4,.36,.28);
 const sun=new DirectionalLight('sun',new Vector3(-1,-2,-2),scene); sun.intensity=1.1;
 const units=new ClayUnits(scene,{addShadowCaster(){}},age);
 const rig=units.create(0,kind);
 // Hide template geometry; instances remain visible.
 for(const mesh of scene.meshes) if(!mesh.parent) mesh.setEnabled(false);
 rig.root.getChildMeshes().forEach(m=>m.computeWorldMatrix(true));
 const bounds=rig.root.getHierarchyBoundingVectors(true,m=>m.isEnabled()), center=bounds.min.add(bounds.max).scale(.5);
 const camera=new ArcRotateCamera('portrait',Math.PI*.28,Math.PI*.39,12,center,scene);
 camera.mode=1;
 // Fit the visible silhouette in camera space. World-space lengths crop
 // diagonal vehicles and include hidden freight on idle workers.
 let extent=1.36;
 const point=new Vector3(),view=camera.getViewMatrix(true);
 for(const mesh of rig.root.getChildMeshes()){
  if(!mesh.isEnabled())continue;
  const xyz=mesh.getVerticesData("position"), matrix=mesh.getWorldMatrix().multiply(view);
  for(let i=0;i<xyz.length;i+=3){
    Vector3.TransformCoordinatesFromFloatsToRef(xyz[i],xyz[i+1],xyz[i+2],matrix,point);
    extent=Math.max(extent,Math.abs(point.x)*.75*1.1,Math.abs(point.y)*1.1);
  }
 }
 camera.orthoTop=extent;camera.orthoBottom=-extent;camera.orthoLeft=-extent*4/3;camera.orthoRight=extent*4/3;
 await scene.whenReadyAsync();scene.render();scene.render();
 const png=canvas.toDataURL('image/png');scene.dispose();return png;
};`,
    resolveDir: process.cwd(),
    sourcefile: "portrait-renderer.ts",
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "iife",
  logLevel: "silent",
});
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_EXECUTABLE ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 256, height: 192 } });
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.setContent('<canvas width="256" height="192"></canvas>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await mkdir("public/portraits", { recursive: true });
  let rendered = 0;
  for (
    let age = Number(process.env.FIRST_AGE ?? 0);
    age <= Number(process.env.LAST_AGE ?? catalog.AGES.length - 1);
    age++
  )
    for (let kind = 0; kind < catalog.recruits.length; kind++) {
      if (!activeUnit(kind, age)) continue;
      if (
        process.env.ONLY_UNIT &&
        !process.env.ONLY_UNIT.split(",").map(Number).includes(kind)
      )
        continue;
      rendered++;
      const url = await page.evaluate(
        ([age, kind]) => window.renderPortrait(age, kind),
        [age, kind],
      );
      await writeFile(
        `public/portraits/age-${age}-unit-${kind}.png`,
        Buffer.from(url.split(",")[1], "base64"),
      );
    }
  console.log(`Rendered ${rendered} unit portraits from the game models.`);
} finally {
  await browser.close();
}
