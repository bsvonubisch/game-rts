import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { rangedReach } from "../game/roster";
export class DefenseRange {
  private line: LinesMesh | null = null;
  private key = "";
  private state = { visible: false, radius: 0, x: 0, z: 0 };
  constructor(private scene: Scene) {}
  show(
    site: { x: number; z: number } | null,
    age: number,
    ground: (x: number, z: number) => number,
    serviceRadius = 0,
  ) {
    this.state.visible = !!site;
    this.line?.setEnabled(!!site);
    if (!site) return;
    const radius = serviceRadius || rangedReach(age) + 4;
    this.state = { visible: true, radius, ...site };
    const key = [site.x, site.z, radius].join(",");
    if (key === this.key) return;
    this.key = key;
    this.line?.dispose();
    const points = Array.from({ length: 129 }, (_, i) => {
      const a = (i * Math.PI) / 64,
        x = site.x + Math.sin(a) * radius,
        z = site.z + Math.cos(a) * radius;
      return new Vector3(x, Math.max(0.1, ground(x, z)) + 0.13, z);
    });
    this.line = MeshBuilder.CreateLines(
      serviceRadius ? "Service area" : "tower firing range",
      { points },
      this.scene,
    );
    this.line.color = Color3.FromHexString(
      serviceRadius ? "#9ddfc2" : "#d8bd75",
    );
    this.line.alpha = 0.85;
    this.line.isPickable = false;
  }
  inspect() {
    return this.state;
  }
}
