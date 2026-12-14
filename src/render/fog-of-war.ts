import { Scene } from "@babylonjs/core/scene";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";

import { GRID_SIZE as N, MAP_SIZE, cellIndex } from "../world/map-size";

// Sample in world space after lighting. Peaks, forests and street overlays
// share the terrain's visibility regardless of camera angle or elevation.
class VisibilityPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly mask: DynamicTexture,
  ) {
    super(material, "BattlefieldVisibility", 200, {}, true, true);
    this.doNotSerialize = true;
  }
  isCompatible() {
    return true;
  }
  getSamplers(names: string[]) {
    names.push("sightMap");
  }
  bindForSubMesh(buffer: UniformBuffer) {
    buffer.setTexture("sightMap", this.mask);
  }
  getCustomCode(stage: string, language?: ShaderLanguage) {
    if (stage !== "fragment") return null;
    const gpu = language === ShaderLanguage.WGSL;
    const width = MAP_SIZE.toFixed(1);
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: gpu
        ? "var sightMapSampler: sampler; var sightMap: texture_2d<f32>;"
        : "uniform sampler2D sightMap;",
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: gpu
        ? `let mist = textureSample(sightMap,sightMapSampler,fragmentInputs.vPositionW.xz / ${width} + vec2f(0.5));
          color = vec4f(mix(color.rgb,mist.rgb,mist.a),color.a);`
        : `vec4 mist=texture2D(sightMap,vPositionW.xz / ${width}+vec2(0.5));
          color.rgb=mix(color.rgb,mist.rgb,mist.a);`,
    };
  }
}

// One small mask for both views. The texture's first row faces negative Z,
// so the minimap flips this canvas vertically before applying its rotation.
export class FogOfWar {
  private cells = new Uint8Array(N * N);
  private texture: DynamicTexture;
  cover(material: StandardMaterial) {
    new VisibilityPlugin(material, this.texture);
  }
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
    texture.gammaSpace = false;
    texture.update(false);
    // Uniform color hides even the silhouette of an unexplored summit.
    for (let i = 0; i < N * N; i++) this.pixels.data.set([22, 39, 44], 4 * i);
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
    if (changed && !enabled) {
      this.canvas.getContext("2d")!.clearRect(0, 0, N, N);
      this.texture.update(false);
    }
    if (!enabled) return;
    if (!changed) {
      let i = 0;
      while (i < cells.length && cells[i] === this.cells[i]) i++;
      if (i === cells.length) return;
    }
    this.cells.set(cells);
    // Separable 1-2-1 feather, clamped independently at each map edge.
    const a = [255, 128, 0],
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
