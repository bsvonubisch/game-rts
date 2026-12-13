import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { circle, RANGE_HEIGHT } from "./range-style";
import { RANGE, unitHasZone, CONSTRUCTION_BOOST } from "../game/influence";
import { SNIPER_RANGE, SCOUT_REVEAL } from "../game/roster";

type Ring = { id: number; x: number; z: number; radius: number };

// Batch the selected units. Keep the vertex buffers while the group moves,
// and leave stationary rings untouched between simulation updates.
export class UnitRanges {
  private mesh?: LinesMesh;
  private rings: Ring[] = [];
  private positions = new Float32Array(0);
  private samples: { x: number; z: number }[] = [];
  private stride = 0;
  private loaded = new Set<number>();
  constructor(private scene: Scene) {}
  inspect() {
    return this.mesh?.isEnabled() ? this.rings : [];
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
    // A selected range is pinned. Other selections still allow previews.
    if (!selected || age < 5 || (!selected.size && !hovered.size)) {
      this.mesh?.setEnabled(false);
      return null;
    }
    this.loaded.clear();
    if (age >= 6) {
      for (let i = 0; i < transport.length; i += 2)
        if (
          transport[i + 1] === 1 &&
          details[transport[i] * 5] === 15 &&
          details[(i / 2) * 5] === 4
        )
          this.loaded.add(transport[i]);
    }
    const hasRange = (id: number) =>
      nodes[id] && (unitHasZone(details[id * 5], age) || this.loaded.has(id));
    let source = selected;
    if (hovered.size) {
      source = hovered;
      for (const id of selected)
        if (hasRange(id)) {
          source = selected;
          break;
        }
    }
    // At 64 segments even the largest radius deviates less than 0.04
    // world units from a circle. Keep full detail for small selections.
    const stride = source.size > 20 ? 2 : 1;
    const points = 128 / stride + 1;
    let count = 0,
      changed = false,
      recolor = this.stride !== stride;
    for (const id of source) {
      if (!hasRange(id)) continue;
      const kind = details[id * 5];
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
        last.x !== x ||
        last.z !== z ||
        last.id !== id ||
        last.radius !== radius
      ) {
        this.rings[count] = { id, x, z, radius };
        changed = true;
      }
      count++;
    }
    this.mesh?.setEnabled(count > 0);
    if (!count) return null;
    const rebuild = recolor || count !== this.rings.length || !this.mesh;
    if (!changed && !rebuild) return source;
    if (rebuild) {
      this.rings.length = count;
      this.stride = stride;
      this.samples.length = 0;
      this.positions = new Float32Array(count * points * 3);
    }
    const p = this.positions;
    for (let i = 0; i < count; i++) {
      const { x, z, radius } = this.rings[i];
      const base = i * points * 3;
      if (
        !rebuild &&
        p[base] === Math.fround(x + radius) &&
        p[base + 2] === Math.fround(z)
      )
        continue;
      const sample = this.samples[i];
      // The centre always follows the interpolated unit. Resample height
      // less often for a mass move, where many circles cover the same hill.
      const heights =
        !sample ||
        stride === 1 ||
        Math.hypot(x - sample.x, z - sample.z) >= 0.45;
      if (heights) this.samples[i] = { x, z };
      for (let j = 0; j < points; j++) {
        const at = base + j * 3,
          axis = circle[j * stride];
        const px = x + axis[0] * radius,
          pz = z + axis[1] * radius;
        p[at] = px;
        if (heights) p[at + 1] = Math.max(0.1, ground(px, pz)) + RANGE_HEIGHT;
        p[at + 2] = pz;
      }
    }
    if (rebuild) {
      this.mesh?.dispose();
      const colors = this.rings.map(({ radius }) => {
        const color = Color4.FromHexString(
          (radius === SNIPER_RANGE ? RANGE.green : RANGE.blue) + "ff",
        );
        return Array(points).fill(color);
      });
      const lines = this.rings.map((_, i) =>
        Array.from({ length: points }, (_, j) =>
          Vector3.FromArray(p, (i * points + j) * 3),
        ),
      );
      this.mesh = MeshBuilder.CreateLineSystem(
        "Unit ranges",
        { lines, colors, updatable: true },
        this.scene,
      );
      this.mesh.isPickable = false;
      this.mesh.alwaysSelectAsActiveMesh = true;
    } else {
      this.mesh?.updateVerticesData(VertexBuffer.PositionKind, p, false);
    }
    return source;
  }
}
