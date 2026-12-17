import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "ts",
    contents: `
    export { NullEngine } from "@babylonjs/core/Engines/nullEngine";
    export { Scene } from "@babylonjs/core/scene";
    export { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
    export { Vector3 } from "@babylonjs/core/Maths/math.vector";
    export { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
    import "@babylonjs/core/Meshes/instancedMesh";
    export * from "./src/art/detail";
  `,
  },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
const {
  NullEngine,
  Scene,
  FreeCamera,
  Vector3,
  MeshBuilder,
  curved,
  mergeClay,
  addDistantModel,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
test("near and distant instances share one template and keep colors, UVs and model positions", () => {
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    const camera = new FreeCamera("camera", Vector3.Zero(), scene);
    const ball = MeshBuilder.CreateSphere("helmet", { segments: 8 }, scene);
    curved(ball, 10, 20);
    const log = MeshBuilder.CreateCapsule(
      "arm",
      {
        height: 2,
        radius: 0.2,
        tessellation: 8,
        subdivisions: 1,
        capSubdivisions: 2,
      },
      scene,
    );
    curved(log, 5, 8);
    const box = MeshBuilder.CreateBox("pack", {}, scene);
    box.position.x = 2;
    const parts = [log, box, ball];
    for (const part of parts)
      part.setVerticesData(
        "color",
        new Float32Array(part.getTotalVertices() * 4).fill(1),
      );
    const model = mergeClay(parts);
    const count = model.getTotalVertices();
    addDistantModel(model);
    addDistantModel(model);
    assert.equal(model.getLODLevels().length, 1);
    const far = model.getLODLevels()[0].mesh;
    assert.ok(far.getTotalVertices() < count * 0.6);
    assert.equal(far.getBoundingInfo().boundingBox.maximum.x, 2.5);
    for (const [kind, size] of [
      ["position", 3],
      ["normal", 3],
      ["uv", 2],
      ["color", 4],
    ]) {
      const data = far.getVerticesData(kind);
      assert.equal(data.length, far.getTotalVertices() * size);
      assert.ok(data.every(Number.isFinite));
    }
    assert.ok(far.getIndices().every((i) => i < far.getTotalVertices()));
    model.setEnabled(false);
    const unit = model.createInstance("unit");
    for (const distance of [12, 95, 12]) {
      unit.position.z = distance;
      unit.computeWorldMatrix(true);
      assert.equal(
        unit.getLOD(camera) === (distance === 95 ? far : model),
        true,
      );
    }
    model.dispose();
    assert.ok(far.isDisposed());
  } finally {
    engine.dispose();
  }
});
