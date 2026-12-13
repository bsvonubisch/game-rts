import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { BOOST_COLOR, CONSTRUCTION_BOOST } from "../game/influence";
import { SNIPER_RANGE, SCOUT_REVEAL } from "../game/roster";

type Ring = { id: number; x: number; z: number; radius: number };
const circle = Array.from({ length: 129 }, (_, i) => [
  Math.cos((i * Math.PI) / 64),
  Math.sin((i * Math.PI) / 64),
]);

// Batch the selected units. Keep the vertex buffers while the group moves,
// and leave stationary rings untouched between simulation updates.
export class UnitRanges {
  private mesh?: LinesMesh;
  private rings: Ring[] = [];
  private lines: Vector3[][] = [];
  private loaded = new Set<number>();
  constructor(private scene: Scene) {}
  inspect() {
    return this.mesh?.isEnabled() ? this.rings : [];
  }
  show(
    selected: Set<number>,
    age: number,
    nodes: TransformNode[],
    details: Float32Array,
    transport: Int32Array,
    ground: (x: number, z: number) => number,
    repairPosts: Record<number, { x: number; z: number }>,
  ) {
    let count = 0,
      changed = false,
      recolor = false;
    this.loaded.clear();
    if (age >= 5 && selected.size) {
      for (let i = 0; i < transport.length; i += 2)
        if (transport[i + 1] === 1 && details[(i / 2) * 5] === 4)
          this.loaded.add(transport[i]);
      for (const id of selected) {
        const kind = details[id * 5];
        if (
          !nodes[id] ||
          (kind !== 14 &&
            (age < 6 || (kind !== 4 && kind !== 17 && !this.loaded.has(id))))
        )
          continue;
        const radius =
          kind === 14
            ? CONSTRUCTION_BOOST
            : kind === 17
              ? SCOUT_REVEAL
              : SNIPER_RANGE;
        const { x, z } = repairPosts[id] ?? nodes[id].position;
        const last = this.rings[count];
        if (last?.radius !== radius || last?.id !== id) recolor = true;
        if (
          !last ||
          last.id !== id ||
          last.x !== x ||
          last.z !== z ||
          last.radius !== radius
        ) {
          this.rings[count] = { id, x, z, radius };
          const line = (this.lines[count] ??= circle.map(() => Vector3.Zero()));
          for (let j = 0; j < line.length; j++) {
            const px = x + circle[j][0] * radius,
              pz = z + circle[j][1] * radius;
            line[j].set(px, Math.max(0.1, ground(px, pz)) + 0.18, pz);
          }
          changed = true;
        }
        count++;
      }
    }
    this.mesh?.setEnabled(count > 0);
    if (!count) return;
    if (recolor || count !== this.lines.length || !this.mesh) {
      this.rings.length = this.lines.length = count;
      this.mesh?.dispose();
      const colors = this.rings.map(({ id, radius }) => {
        const color = Color4.FromHexString(
          details[id * 5] === 14
            ? BOOST_COLOR + "ff"
            : radius === SNIPER_RANGE
              ? "#92ffc7ff"
              : "#80ddffff",
        );
        return circle.map(() => color);
      });
      this.mesh = MeshBuilder.CreateLineSystem(
        "Unit ranges",
        { lines: this.lines, colors, updatable: true },
        this.scene,
      );
      this.mesh.isPickable = false;
    } else if (changed) {
      MeshBuilder.CreateLineSystem(
        "Unit ranges",
        { lines: this.lines, instance: this.mesh },
        this.scene,
      );
      this.mesh.refreshBoundingInfo();
    }
  }
}
