import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
export class RallyView {
  private root: TransformNode;
  private line: LinesMesh | null = null;
  private key = "";
  constructor(private scene: Scene) {
    this.root = new TransformNode("selected building rally point", scene);
    const mat = new StandardMaterial("rally gold", scene);
    mat.diffuseColor = Color3.FromHexString("#e4ba70");
    mat.emissiveColor = mat.diffuseColor.scale(0.2);
    mat.backFaceCulling = false;
    const pole = MeshBuilder.CreateCylinder(
      "rally pole",
      { height: 2.1, diameter: 0.07, tessellation: 6 },
      scene,
    );
    pole.position.y = 1.05;
    const flag = MeshBuilder.CreatePlane(
      "rally flag",
      { width: 1, height: 0.65 },
      scene,
    );
    flag.position.set(0.5, 1.7, 0);
    const ring = MeshBuilder.CreateTorus(
      "rally destination",
      { diameter: 2.4, thickness: 0.07, tessellation: 32 },
      scene,
    );
    ring.position.y = 0.12;
    for (const mesh of [pole, flag, ring]) {
      mesh.parent = this.root;
      mesh.material = mat;
      mesh.isPickable = false;
    }
    this.root.setEnabled(false);
  }
  update(
    exit: { x: number; z: number } | null,
    target: { x: number; z: number } | null,
    ground: (x: number, z: number) => number,
  ) {
    const visible = !!exit && !!target;
    this.root.setEnabled(visible);
    this.line?.setEnabled(visible);
    if (!exit || !target) return;
    this.root.position.set(target.x, ground(target.x, target.z), target.z);
    const key = [exit.x, exit.z, target.x, target.z].join(",");
    if (key === this.key) return;
    this.key = key;
    this.line?.dispose();
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24,
        x = exit.x + (target.x - exit.x) * t,
        z = exit.z + (target.z - exit.z) * t;
      points.push(new Vector3(x, ground(x, z) + 0.16, z));
    }
    this.line = MeshBuilder.CreateDashedLines(
      "rally direction",
      { points, dashSize: 1, gapSize: 1, dashNb: 48 },
      this.scene,
    );
    this.line.color = Color3.FromHexString("#d8b676");
    this.line.isPickable = false;
  }
  visible() {
    return this.root.isEnabled();
  }
}
