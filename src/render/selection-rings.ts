import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { airborne } from "../game/roster";

const mounted = new Set([2, 6, 7, 8, 9, 11, 13, 14, 15, 16, 17]);

// The parent rig already determines visibility. Draw all visible markers
// together and keep only their transforms, including for large selections.
export class SelectionRings {
  private readonly mesh;
  private matrices = new Float32Array(0);
  private count = 0;
  constructor(scene: Scene, material: Material) {
    // Preserve the circumference and width. A six-sided section is enough
    // for the narrow gold rim even at the nearest camera setting.
    const shape = Array.from({ length: 7 }, (_, i) => {
      const t = ((i - 3) * Math.PI) / 3;
      return new Vector3(0.775 + 0.026 * Math.cos(t), 0.026 * Math.sin(t), 0);
    });
    this.mesh = MeshBuilder.CreateLathe(
      "Selection rings",
      { shape, tessellation: 24 },
      scene,
    );
    this.mesh.material = material;
    this.mesh.isPickable = false;
    this.mesh.doNotSyncBoundingInfo = true;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.setEnabled(false);
  }

  begin(selected: number) {
    this.count = 0;
    if (selected * 16 <= this.matrices.length) return;
    this.matrices = new Float32Array(
      16 * Math.max(16, 2 ** Math.ceil(Math.log2(selected))),
    );
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
  }

  add(kind: number, position: Vector3) {
    const at = this.count++ * 16,
      out = this.matrices;
    const flying = airborne(kind),
      large = mounted.has(kind);
    out[at] = flying ? 2.8 : large ? 1.5 : 1;
    out[at + 5] = flying ? 1.4 : 1;
    out[at + 10] = flying ? 2.8 : large ? 1.9 : 1;
    out[at + 12] = position.x;
    out[at + 13] = position.y + (flying ? -0.76 : 0.06);
    out[at + 14] = position.z;
    out[at + 15] = 1;
  }

  draw() {
    this.mesh.setEnabled(this.count > 0);
    if (this.count) {
      this.mesh.thinInstanceCount = this.count;
      this.mesh.thinInstanceBufferUpdated("matrix");
    }
    return this.count;
  }
}
