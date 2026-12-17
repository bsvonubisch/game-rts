import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";

const frameWidth = 1.4,
  frameHeight = 0.105,
  fillWidth = 1.3,
  fillHeight = 0.055;

export class HealthBar {
  readonly position = new Vector3();
  readonly scaling = Vector3.One();
  fraction = 1;
  private enabled = false;

  constructor(private batch: HealthBars) {}

  dispose() {
    this.setEnabled(false);
  }
  isEnabled() {
    return this.enabled;
  }
  setEnabled(show: boolean) {
    if (show === this.enabled) return;
    this.enabled = show;
    if (show) this.batch.active.add(this);
    else this.batch.active.delete(this);
  }
  setEmphasis(selected: boolean) {
    this.scaling.y = selected ? 1.3 : 1;
  }
  setFraction(value: number) {
    this.fraction = Math.max(
      0,
      Math.min(1, Number.isFinite(value) ? value : 0),
    );
  }
  // The view matrix columns are the camera's right, up and forward axes.
  // Align the fill to the left edge, slightly in front of the fixed frame.
  write(out: Float32Array, index: number, fill: boolean) {
    const v = this.batch.scene.getViewMatrix().m;
    const sx = this.scaling.x * (fill ? this.fraction : 1);
    const sy = this.scaling.y;
    const dx = fill
      ? (this.fraction - 1) * (fillWidth / 2) * this.scaling.x
      : 0;
    const dz = fill ? -0.015 : 0;
    for (let j = 0; j < 3; j++) {
      const row = j * 4;
      out[index + j] = v[row] * sx;
      out[index + j + 4] = v[row + 1] * sy;
      out[index + j + 8] = v[row + 2];
      out[index + j + 12] = v[row] * dx + v[row + 2] * dz;
    }
    out[index + 12] += this.position.x;
    out[index + 13] += this.position.y;
    out[index + 14] += this.position.z;
    out[index + 15] = 1;
  }
}

// Two shared planes per palette, even with hundreds of units. Only enabled
// bars enter the buffers. Hidden and full-health worker bars cost no meshes.
export class HealthBars {
  readonly active = new Set<HealthBar>();
  private layers: { mesh: Mesh; fill: boolean; matrices: Float32Array }[];
  constructor(
    readonly scene: Scene,
    color: string,
  ) {
    const make = (
      name: string,
      width: number,
      height: number,
      color: string,
    ) => {
      const mesh = MeshBuilder.CreatePlane(name, { width, height }, scene);
      const material = new StandardMaterial(name, scene);
      material.diffuseColor = Color3.FromHexString(color);
      material.emissiveColor = material.diffuseColor;
      material.disableLighting = true;
      material.backFaceCulling = false;
      mesh.material = material;
      mesh.isPickable = false;
      mesh.doNotSyncBoundingInfo = true;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.setEnabled(false);
      return mesh;
    };
    this.layers = [
      {
        mesh: make("health frame", frameWidth, frameHeight, "#16231f"),
        fill: false,
        matrices: new Float32Array(0),
      },
      {
        mesh: make("health fill", fillWidth, fillHeight, color),
        fill: true,
        matrices: new Float32Array(0),
      },
    ];
    scene.onBeforeCameraRenderObservable.add(() => this.draw());
  }
  create() {
    return new HealthBar(this);
  }
  private draw() {
    const count = this.active.size;
    for (const layer of this.layers) {
      const { mesh, fill } = layer;
      mesh.setEnabled(count > 0);
      if (!count) continue;
      if (layer.matrices.length < count * 16) {
        layer.matrices = new Float32Array(
          16 * Math.max(32, 2 ** Math.ceil(Math.log2(count))),
        );
        mesh.thinInstanceSetBuffer("matrix", layer.matrices, 16, false);
      }
      let at = 0;
      for (const bar of this.active) {
        bar.write(layer.matrices, at, fill);
        at += 16;
      }
      mesh.thinInstanceCount = count;
      mesh.thinInstanceBufferUpdated("matrix");
    }
  }
}

export function inspectHealthBar(bar: HealthBar) {
  const corners = (fill: boolean, w: number, h: number) => {
    const data = new Float32Array(16);
    bar.write(data, 0, fill);
    const matrix = Matrix.FromArray(data);
    return [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ].map(([x, y]) =>
      Vector3.TransformCoordinates(new Vector3(x, y, 0), matrix).asArray(),
    );
  };
  return {
    visible: bar.isEnabled(),
    position: bar.position.asArray(),
    fraction: bar.fraction,
    aspect: (frameWidth * bar.scaling.x) / (frameHeight * bar.scaling.y),
    corners: corners(false, frameWidth, frameHeight),
    fillCorners: corners(true, fillWidth, fillHeight),
  };
}
