import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { circle, RANGE_HEIGHT } from "./range-style";
import { RANGE, unitHasZone, CONSTRUCTION_BOOST } from "../game/influence";
import { SNIPER_RANGE, SCOUT_REVEAL } from "../game/roster";

type Ring = { id: number; x: number; z: number; radius: number };

// Only a single selected or hovered unit previews its range. Reuse one
// stroke as it moves instead of sampling terrain for every group member.
export class UnitRanges {
  private mesh?: LinesMesh;
  private ring?: Ring;
  private positions = new Float32Array(circle.length * 3);
  constructor(private scene: Scene) {}
  inspect() {
    return this.mesh?.isEnabled() && this.ring ? [this.ring] : [];
  }
  show(
    selected: Set<number> | null,
    hovered: Set<number>,
    age: number,
    nodes: TransformNode[],
    details: Float32Array,
    transport: Int32Array,
    ground: (x: number, z: number) => number,
    repairPosts: Record<number, { x: number; z: number }>,
  ) {
    if (
      !selected ||
      selected.size > 1 ||
      age < 5 ||
      (!selected.size && !hovered.size)
    ) {
      this.mesh?.setEnabled(false);
      return null;
    }
    const eligible = (set: Set<number>) => {
      if (set.size !== 1) return;
      const id = set.values().next().value!;
      if (!nodes[id]) return;
      const kind = details[id * 5];
      if (unitHasZone(kind, age)) return id;
      if (age >= 6 && kind === 15) {
        for (let i = 0; i < transport.length; i += 2)
          if (
            transport[i] === id &&
            transport[i + 1] === 1 &&
            details[(i / 2) * 5] === 4
          )
            return id;
      }
    };
    const pinned = eligible(selected);
    const id = pinned ?? eligible(hovered);
    if (id === undefined) {
      this.mesh?.setEnabled(false);
      return null;
    }
    const source = pinned === undefined ? hovered : selected;
    const kind = details[id * 5];
    const radius =
      kind === 14
        ? CONSTRUCTION_BOOST
        : kind === 17
          ? SCOUT_REVEAL
          : SNIPER_RANGE;
    const { x, z } = repairPosts[id] ?? nodes[id].position;
    const old = this.ring;
    this.mesh?.setEnabled(true);
    if (
      old &&
      old.id === id &&
      old.x === x &&
      old.z === z &&
      old.radius === radius
    )
      return source;
    this.ring = { id, x, z, radius };
    const p = this.positions;
    for (let i = 0; i < circle.length; i++) {
      const px = x + circle[i][0] * radius,
        pz = z + circle[i][1] * radius;
      p[i * 3] = px;
      p[i * 3 + 1] = Math.max(0.1, ground(px, pz)) + RANGE_HEIGHT;
      p[i * 3 + 2] = pz;
    }
    if (!this.mesh) {
      const points = circle.map((_, i) => Vector3.FromArray(p, i * 3));
      this.mesh = MeshBuilder.CreateLines(
        "Unit range",
        { points, updatable: true },
        this.scene,
      );
      this.mesh.isPickable = false;
      this.mesh.alwaysSelectAsActiveMesh = true;
    } else {
      this.mesh.updateVerticesData(VertexBuffer.PositionKind, p, false);
    }
    if (old?.radius !== radius) {
      this.mesh.color = Color3.FromHexString(
        radius === SNIPER_RANGE ? RANGE.green : RANGE.blue,
      );
    }
    return source;
  }
}
