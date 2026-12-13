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
import { ClayUnits } from "../../src/art/clay-units";
import { WORKER_APPEARANCES } from "../../src/art/worker-appearance";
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
window.renderUnit = async (
  age,
  kind,
  pose = "idle",
  back = false,
  enemy = false,
  unitId = 0,
) => {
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
    { width: 5, height: 5 },
    scene,
  );
  const mat = new StandardMaterial("ground", scene);
  mat.diffuseColor = new Color3(0.45, 0.49, 0.32);
  mat.specularColor = Color3.Black();
  ground.material = mat;
  ground.position.y = -0.02;
  ground.receiveShadows = true;
  const units = new ClayUnits(scene, shadows, age, enemy),
    rig = units.create(unitId, kind);
  const repeat = units.create(unitId + WORKER_APPEARANCES.length, kind);
  const sources = rig.root.getChildMeshes().map((m) => m.sourceMesh);
  const reusesGeometry = repeat.root
    .getChildMeshes()
    .every((m) => sources.includes(m.sourceMesh));
  repeat.root.dispose();
  const joints = () => [
    ...[...rig.arms, ...rig.legs, ...rig.wheels].map((j) => j.rotation.x),
    ...(rig.rotors ?? []).map((r) => r.rotation.y),
  ];
  units.animate(rig, 0.2, 0, true, 0, 0, 0, false);
  const before = joints();
  units.animate(rig, 0.4, 0, true, 0, 0, 0, false);
  const after = joints();
  units.animate(rig, 0.8, 0, true, 0, 0, 0, true);
  const paused = joints();
  const cargo = [];
  for (let resource = 0; resource < 4; resource++) {
    units.animate(rig, 0.2, 0, false, 4, 10, resource, false);
    cargo.push(
      [rig.wood, rig.stone, rig.bronze, rig.iron].map(
        (m) => m?.isEnabled() ?? false,
      ),
    );
  }
  units.animate(
    rig,
    0.2,
    0,
    pose === "walk" || pose === "carry",
    pose === "work" ? 3 : pose === "attack" ? 7 : 0,
    pose === "carry" ? 10 : 0,
    0,
    false,
  );
  const camera = new ArcRotateCamera(
    "review",
    Math.PI * (back ? 1.28 : 0.28),
    1.1,
    12,
    new Vector3(0, 1.45, kind === 2 ? -0.3 : 0),
    scene,
  );
  camera.mode = 1;
  const extent = [2, 6, 8, 17].includes(kind)
    ? 2.6
    : [7, 9, 11, 13, 14, 15, 16].includes(kind)
      ? 3.2
      : 1.8;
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
  const meshes = rig.root.getChildMeshes().filter((m) => m.isEnabled());
  const bounds = rig.root.getHierarchyBoundingVectors();
  const result = {
    png: canvas.toDataURL(),
    vertices: meshes.reduce((sum, m) => sum + m.getTotalVertices(), 0),
    meshes: meshes.length,
    appearance: rig.appearance,
    reusesGeometry,
    cartLoadsOnFrame: [rig.wood, rig.stone, rig.bronze, rig.iron].every(
      (load) => load?.parent === rig.root,
    ),
    min: bounds.min.asArray(),
    max: bounds.max.asArray(),
    animation: { before, after, paused, cargo },
  };
  scene.dispose();
  return result;
};
