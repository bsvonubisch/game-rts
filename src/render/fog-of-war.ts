import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { GRID_SIZE as N, MAP_SIZE, cellIndex } from "../world/map-size";

// One small mask for both views. The texture's first row faces negative Z,
// so the minimap flips this canvas vertically before applying its rotation.
export class FogOfWar {
  private cells = new Uint8Array(N * N);
  private texture: DynamicTexture;
  private sheet;
  private pixels = new ImageData(N, N);
  private opacity = new Uint8Array(N * N);
  private enabled = false;
  readonly canvas = document.createElement("canvas");
  constructor(scene: Scene) {
    this.canvas.width = this.canvas.height = N;
    const texture = (this.texture = new DynamicTexture(
      "valley visibility",
      this.canvas,
      scene,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    ));
    texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    texture.hasAlpha = true;
    const material = new StandardMaterial("valley mist", scene);
    material.diffuseTexture = texture;
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.useAlphaFromDiffuseTexture = true;
    material.specularColor = Color3.Black();
    material.fogEnabled = false;
    const sheet = (this.sheet = MeshBuilder.CreateGround(
      "fog of war",
      { width: MAP_SIZE, height: MAP_SIZE },
      scene,
    ));
    sheet.position.y = 1.35;
    sheet.material = material;
    sheet.isPickable = false;
    sheet.setEnabled(false);
    // Subtle variations keep the unexplored valley legible against the HUD.
    for (let i = 0; i < N * N; i++) {
      const x = i % N,
        z = Math.floor(i / N);
      const n =
        3 * Math.sin(x * 0.12 + Math.sin(z * 0.26)) +
        2 * Math.cos(z * 0.17 + Math.sin(x * 0.24));
      this.pixels.data.set([22 + n, 39 + n, 44 + n], 4 * i);
    }
  }

  get mask() {
    return this.enabled ? this.canvas : null;
  }
  sight(x: number, z: number) {
    return this.enabled ? (this.cells[cellIndex(x, z)] ?? 0) : 2;
  }

  update(enabled: boolean, cells: Uint8Array) {
    const changed = enabled !== this.enabled;
    this.enabled = enabled;
    if (changed) this.sheet.setEnabled(enabled);
    if (!enabled) return;
    if (!changed) {
      let i = 0;
      while (i < cells.length && cells[i] === this.cells[i]) i++;
      if (i === cells.length) return;
    }
    this.cells.set(cells);
    // Separable 1-2-1 feather, clamped independently at each map edge.
    const a = [255, 141, 0],
      row = this.opacity;
    for (let i = 0; i < cells.length; i++) {
      const left = i % N ? i - 1 : i,
        right = (i + 1) % N ? i + 1 : i;
      row[i] = (a[cells[left]] + 2 * a[cells[i]] + a[cells[right]] + 2) >> 2;
    }
    for (let i = 0; i < cells.length; i++) {
      this.pixels.data[4 * i + 3] =
        (row[i < N ? i : i - N] +
          2 * row[i] +
          row[i >= cells.length - N ? i : i + N] +
          2) >>
        2;
    }
    this.canvas.getContext("2d")!.putImageData(this.pixels, 0, 0);
    this.texture.update(false);
  }
}
