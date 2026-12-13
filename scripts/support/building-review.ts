import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { createClayBuilding } from "../../src/art/clay-buildings";
const canvas = document.querySelector("canvas");
let engine;
window.initReview = async (fallback) => {
  if (!fallback && navigator.gpu) {
    engine = new WebGPUEngine(canvas, {
      antialias: true,
      preserveDrawingBuffer: true,
    });
    await engine.initAsync();
  } else engine = new Engine(canvas, true, { preserveDrawingBuffer: true });
  return engine instanceof WebGPUEngine ? "WebGPU" : "WebGL2";
};
window.renderBuilding = async (age, kind, back = false) => {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.89, 0.87, 0.8, 1);
  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.intensity = 0.8;
  fill.groundColor = new Color3(0.36, 0.33, 0.24);
  const sun = new DirectionalLight("sun", new Vector3(-1, -2, -1), scene);
  sun.position = new Vector3(10, 20, 10);
  sun.intensity = 0.85;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.usePercentageCloserFiltering = true;
  const ground = MeshBuilder.CreateGround(
      "ground",
      { width: 12, height: 12 },
      scene,
    ),
    mat = new StandardMaterial("ground", scene);
  mat.diffuseColor = new Color3(0.45, 0.49, 0.32);
  mat.specularColor = Color3.Black();
  ground.material = mat;
  ground.position.y = -0.015;
  ground.receiveShadows = true;
  const model = createClayBuilding(scene, shadows, kind, age);
  model.scaffold.setEnabled(false);
  const camera = new ArcRotateCamera(
    "review",
    Math.PI * (back ? 1.32 : 0.32),
    1.04,
    18,
    new Vector3(0, [4, 5, 13, 24, 25].includes(kind) ? 3.2 : 2.2, 0),
    scene,
  );
  camera.mode = 1;
  const extent = kind === 33 ? 14.3 : 6.4;
  camera.orthoTop = extent;
  camera.orthoBottom = -extent;
  camera.orthoLeft = -extent * 1.4;
  camera.orthoRight = extent * 1.4;
  await scene.whenReadyAsync();
  for (let frame = 0; frame < 3; frame++) {
    engine.beginFrame();
    scene.render();
    engine.endFrame();
    await new Promise((r) => requestAnimationFrame(r));
  }
  const meshes = model.shell.getChildMeshes();
  // Rotated sails can have a much larger bounding box than their geometry.
  const bounds = {
    min: new Vector3(Infinity, Infinity, Infinity),
    max: new Vector3(-Infinity, -Infinity, -Infinity),
  };
  const vertex = new Vector3();
  for (const mesh of meshes) {
    const positions = mesh.getVerticesData("position");
    if (!positions || !mesh.isEnabled()) continue;
    const world = mesh.computeWorldMatrix(true);
    for (let i = 0; i < positions.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(
        positions[i],
        positions[i + 1],
        positions[i + 2],
        world,
        vertex,
      );
      bounds.min.minimizeInPlace(vertex);
      bounds.max.maximizeInPlace(vertex);
    }
  }
  const result = {
    png: canvas.toDataURL(),
    vertices: meshes.reduce((sum, m) => sum + m.getTotalVertices(), 0),
    meshes: meshes.length,
    min: bounds.min.asArray(),
    max: bounds.max.asArray(),
  };
  scene.dispose();
  return result;
};
