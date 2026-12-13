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
const TILE_STEPS = 52;
const SIDE = 2048;
const spacing = MAP_SIZE / GROUND_STEPS;
const span = TILE_STEPS * spacing;
type SurfaceData = ArrayLike<number>;

// A single high-resolution window on the same triangles as the terrain.
// Redraw only on a surface change or after the camera leaves the inner square.
export class TerrainDetail {
  private mesh;
  private tile;
  private positions = new Float32Array(3 * (TILE_STEPS + 1) ** 2);
  private normals = new Float32Array(this.positions.length);
  private left = -1;
  private top = -1;
  private revision = -1;
  constructor(scene: Scene) {
    this.tile = new DynamicTexture(
      "Close-up street atlas",
      SIDE,
      scene,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
    );
    this.tile.wrapU = this.tile.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.tile.anisotropicFilteringLevel = 8;
    this.tile.hasAlpha = true;
    const material = new StandardMaterial("Close-up terrain", scene);
    material.diffuseTexture = this.tile;
    material.useAlphaFromDiffuseTexture = true;
    material.specularColor = Color3.Black();
    material.zOffset = -1;
    this.mesh = MeshBuilder.CreateGround(
      "Street detail",
      { width: span, height: span, subdivisions: TILE_STEPS, updatable: true },
      scene,
    );
    this.mesh.isPickable = false;
    this.mesh.material = material;
    this.mesh.receiveShadows = true;
    this.mesh.setEnabled(false);
  }
  hide() {
    this.mesh.setEnabled(false);
  }
  get scale() {
    return this.mesh.isEnabled() ? MAP_SIZE / span : 1;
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
    const center = (v: number) =>
      Math.round((v + HALF_MAP) / spacing - TILE_STEPS / 2);
    const left = center(camera.target.x),
      top = center(-camera.target.z);
    const clamp = (v: number) =>
      Math.min(GROUND_STEPS - TILE_STEPS, Math.max(0, v));
    this.mesh.setEnabled(true);
    if (
      this.revision === revision &&
      Math.abs(clamp(left) - this.left) < 8 &&
      Math.abs(clamp(top) - this.top) < 8
    )
      return;
    this.left = clamp(left);
    this.top = clamp(top);
    this.revision = revision;
    const row = (TILE_STEPS + 1) * 3;
    for (let i = 0; i <= TILE_STEPS; i++) {
      const src = 3 * ((this.top + i) * (GROUND_STEPS + 1) + this.left);
      for (let j = 0; j < row; j++) {
        this.positions[i * row + j] = positions[src + j];
        this.normals[i * row + j] = normals[src + j];
      }
    }
    this.mesh.updateVerticesData(
      VertexBuffer.PositionKind,
      this.positions,
      true,
    );
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals);
    const c = this.tile.getContext() as CanvasRenderingContext2D;
    c.save();
    draw(
      c,
      this.positions[0],
      this.positions[this.positions.length - 1],
      SIDE / span,
    );
    c.restore();
    // Fade down to the normal map at the outer edge of the window.
    c.save();
    c.globalCompositeOperation = "destination-in";
    for (const axis of [0, 1]) {
      const fade = c.createLinearGradient(0, 0, SIDE * axis, SIDE * (1 - axis));
      fade.addColorStop(0, "transparent");
      fade.addColorStop(0.1, "black");
      fade.addColorStop(0.9, "black");
      fade.addColorStop(1, "transparent");
      c.fillStyle = fade;
      c.fillRect(0, 0, SIDE, SIDE);
    }
    c.restore();
    this.tile.update(false);
  }
}
