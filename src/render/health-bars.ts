import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";

export class HealthBar extends TransformNode {
  readonly fill: ReturnType<Mesh["createInstance"]>;
  fraction = 1;
  setEmphasis(selected: boolean) {
    const scale = selected ? 1.3 : 1;
    if (this.scaling.y !== scale) this.scaling.y = scale;
  }
  constructor(name: string, scene: Scene, fill: Mesh, background: Mesh) {
    super(name, scene);
    // Billboard the parent, so the fill and its fixed frame rotate together.
    this.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const back = background.createInstance(name + " background");
    back.parent = this;
    back.isPickable = false;
    this.fill = fill.createInstance(name + " fill");
    this.fill.parent = this;
    this.fill.position.z = -0.015;
    this.fill.isPickable = false;
    // Both planes follow an already culled unit and never take part in
    // picking. Avoid transforming two bounding boxes per billboard.
    for (const plane of [back, this.fill]) {
      plane.doNotSyncBoundingInfo = true;
      plane.alwaysSelectAsActiveMesh = true;
    }
    this.setEnabled(false);
  }
  setFraction(value: number) {
    if (this.fraction === value) return;
    this.fraction = Math.max(
      0,
      Math.min(1, Number.isFinite(value) ? value : 0),
    );
    this.fill.scaling.x = this.fraction;
    this.fill.position.x = (this.fraction - 1) * 0.65;
  }
}
export class HealthBars {
  private fill: Mesh;
  private background: Mesh;
  constructor(
    private scene: Scene,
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
      mesh.setEnabled(false);
      return mesh;
    };
    this.fill = make("health fill", 1.3, 0.055, color);
    this.background = make("health frame", 1.4, 0.105, "#16231f");
  }
  create(name: string) {
    return new HealthBar(name, this.scene, this.fill, this.background);
  }
}
export function inspectHealthBar(bar: HealthBar) {
  const corners = (node: TransformNode, w: number, h: number) => {
    const matrix = node.computeWorldMatrix(true);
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
    aspect: (1.4 * bar.scaling.x) / (0.105 * bar.scaling.y),
    corners: corners(bar, 1.4, 0.105),
    fillCorners: corners(bar.fill, 1.3, 0.055),
  };
}
