import type { Scene } from "@babylonjs/core/scene";
import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MAP_SIZE, HALF_MAP } from "./map-size";

export const GROUND_STEPS = Math.ceil(MAP_SIZE / 0.7);
// Select a larger patch as the camera pulls back. Keep the same GPU
// texture through every zoom level, including the widest tactical view.
const levels = [
  { radius: 25, steps: 52 },
  { radius: 44, steps: 96 },
  { radius: 68, steps: 144 },
  { radius: 91, steps: 196 },
  { radius: Infinity, steps: 248 },
];
const SIDE = 2048;
const spacing = MAP_SIZE / GROUND_STEPS;
type SurfaceData = ArrayLike<number>;

// A single high-resolution window on the same triangles as the terrain.
// Redraw only on a surface change or after the camera leaves the inner square.
export class TerrainDetail {
  private tile;
  readonly material;
  private patch?: ReturnType<TerrainDetail["createPatch"]>;
  private level = 0;
  private left = -1;
  private top = -1;
  private revision = -1;
  constructor(private scene: Scene) {
    this.tile = new DynamicTexture(
      "Street atlas",
      SIDE,
      scene,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
    );
    this.tile.wrapU = this.tile.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.tile.anisotropicFilteringLevel = 8;
    this.tile.hasAlpha = true;
    const material = (this.material = new StandardMaterial(
      "Street detail",
      scene,
    ));
    material.diffuseTexture = this.tile;
    material.useAlphaFromDiffuseTexture = true;
    material.specularColor = Color3.Black();
    material.zOffset = -1;
  }
  private createPatch(steps: number) {
    const span = steps * spacing;
    const mesh = MeshBuilder.CreateGround(
      "Street detail",
      {
        width: span,
        height: span,
        subdivisions: steps,
        updatable: true,
      },
      this.scene,
    );
    mesh.isPickable = false;
    // The feathered edge puts this ground patch in the transparent queue.
    // Draw it before overlays regardless of camera distance, or its opaque
    // center paints over previews and footprints behind the camera target.
    mesh.alphaIndex = -1;
    mesh.material = this.material;
    mesh.receiveShadows = true;
    const positions = new Float32Array(3 * (steps + 1) ** 2);
    return {
      mesh,
      steps,
      span,
      positions,
      normals: new Float32Array(positions.length),
    };
  }
  hide() {
    this.patch?.mesh.setEnabled(false);
  }
  get scale() {
    return this.patch?.mesh.isEnabled() ? MAP_SIZE / this.patch.span : 1;
  }
  update(
    camera: ArcRotateCamera,
    revision: number,
    positions: SurfaceData,
    normals: SurfaceData,
    draw: (
      c: CanvasRenderingContext2D,
      x: number,
      z: number,
      scale: number,
    ) => void,
  ) {
    // The overlap prevents tiny wheel motions from swapping patches every frame.
    while (camera.radius > levels[this.level].radius + 2) this.level++;
    while (this.level > 0 && camera.radius < levels[this.level - 1].radius - 2)
      this.level--;
    const steps = levels[this.level].steps;
    if (this.patch?.steps !== steps) {
      this.patch?.mesh.dispose();
      this.patch = this.createPatch(steps);
      this.revision = -1;
    }
    const { mesh, span, positions: vertices, normals: lighting } = this.patch;
    const margin = Math.ceil(steps * 0.11);
    const center = (v: number) =>
      Math.round((v + HALF_MAP) / spacing - steps / 2);
    const left = center(camera.target.x),
      top = center(-camera.target.z);
    const clamp = (v: number) => Math.min(GROUND_STEPS - steps, Math.max(0, v));
    mesh.setEnabled(true);
    if (
      this.revision === revision &&
      Math.abs(clamp(left) - this.left) < margin &&
      Math.abs(clamp(top) - this.top) < margin
    )
      return;
    this.left = clamp(left);
    this.top = clamp(top);
    this.revision = revision;
    const row = (steps + 1) * 3;
    for (let i = 0; i <= steps; i++) {
      const src = 3 * ((this.top + i) * (GROUND_STEPS + 1) + this.left);
      for (let j = 0; j < row; j++) {
        vertices[i * row + j] = positions[src + j];
        lighting[i * row + j] = normals[src + j];
      }
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, vertices, true);
    mesh.updateVerticesData(VertexBuffer.NormalKind, lighting);
    const c = this.tile.getContext() as CanvasRenderingContext2D;
    c.save();
    draw(c, vertices[0], vertices[vertices.length - 1], SIDE / span);
    c.restore();
    // Fade down to the normal map at the outer edge of the window.
    c.save();
    c.globalCompositeOperation = "destination-in";
    for (const axis of [0, 1]) {
      const fade = c.createLinearGradient(0, 0, SIDE * axis, SIDE * (1 - axis));
      fade.addColorStop(0, "transparent");
      fade.addColorStop(0.05, "black");
      fade.addColorStop(0.95, "black");
      fade.addColorStop(1, "transparent");
      c.fillStyle = fade;
      c.fillRect(0, 0, SIDE, SIDE);
    }
    c.restore();
    this.tile.update(false);
  }
}
