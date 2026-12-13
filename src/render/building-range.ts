import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { BUILDINGS, halfWidth } from "../game/buildings";
import { coverage, type Zone } from "../game/influence";

// One non-pickable draw call for every ring and highlighted footprint.
export class BuildingRange {
  private line: LinesMesh | null = null;
  private key = "";
  private snapshot?: Float32Array;
  private source = "";
  private state = {
    visible: false,
    radius: 0,
    x: 0,
    z: 0,
    affected: [] as number[],
    radii: [] as number[],
  };
  constructor(private scene: Scene) {}
  show(
    site: { x: number; z: number } | null,
    zones: Zone[],
    buildings: Float32Array,
    rotations: Float32Array,
    ground: (x: number, z: number) => number,
  ) {
    if (!site || !zones.length) {
      this.state.visible = false;
      this.line?.setEnabled(false);
      return;
    }
    const { x, z } = site;
    this.state.visible = true;
    this.line?.setEnabled(true);
    // Snapshots are immutable. Recheck membership on a new snapshot,
    // a new selection, or a moving preview, independent of frame rate.
    const source =
      x +
      "," +
      z +
      ":" +
      zones.map((zone) => zone.label + zone.radius).join(",");
    if (this.snapshot === buildings && this.source === source) return;
    this.snapshot = buildings;
    this.source = source;
    const groups = zones.map((zone) => ({
      zone,
      ids: coverage(zone, buildings, x, z).ids,
    }));
    let key = source;
    for (const { ids } of groups) {
      for (const id of ids)
        key +=
          "/" +
          id +
          "," +
          buildings[id * 4 + 1] +
          "," +
          buildings[id * 4 + 2] +
          "," +
          rotations[id];
    }
    if (this.key === key) return;
    this.key = key;
    const radii = zones.map((zone) => zone.radius);
    this.state = {
      visible: true,
      radius: Math.max(...radii),
      x,
      z,
      radii,
      affected: groups.flatMap((g) => g.ids),
    };
    this.line?.dispose();
    const lines: Vector3[][] = [],
      colors: Color4[][] = [];
    const point = (px: number, pz: number, lift: number) =>
      new Vector3(px, Math.max(0.1, ground(px, pz)) + lift, pz);
    const stroke = (points: Vector3[], color: Color4) => {
      lines.push(points);
      colors.push(points.map(() => color));
    };
    for (const { zone, ids } of groups) {
      const tint = Color4.FromHexString(zone.color + "ff");
      // A contrasting edge keeps the service rings readable over grass,
      // concrete and busy roads, even at the far camera limit.
      if (zone.beyond !== undefined) {
        for (const offset of [-0.16, -0.07, 0.07, 0.16]) {
          stroke(
            Array.from({ length: 129 }, (_, i) => {
              const a = (i * Math.PI) / 64;
              return point(
                x + Math.sin(a) * (zone.radius + offset),
                z + Math.cos(a) * (zone.radius + offset),
                0.15,
              );
            }),
            Math.abs(offset) > 0.1 ? new Color4(0.06, 0.16, 0.15, 0.8) : tint,
          );
        }
      }
      stroke(
        Array.from({ length: 129 }, (_, i) => {
          const a = (i * Math.PI) / 64;
          return point(
            x + Math.sin(a) * zone.radius,
            z + Math.cos(a) * zone.radius,
            0.15,
          );
        }),
        tint,
      );
      for (const id of ids) {
        const i = 4 * id,
          kind = buildings[i],
          cx = buildings[i + 1],
          cz = buildings[i + 2];
        const angle = rotations[id] || 0,
          c = Math.cos(angle),
          s = Math.sin(angle);
        const corner = (dx: number, dz: number) =>
          point(cx + c * dx + s * dz, cz + c * dz - s * dx, 0.23);
        const pad = kind === 29 ? 0 : 0.38,
          h = BUILDINGS[kind].half + pad,
          w = halfWidth(kind) + pad;
        stroke(
          [
            corner(-w, -h),
            corner(-w, h),
            corner(w, h),
            corner(w, -h),
            corner(-w, -h),
          ],
          tint,
        );
        // Inset corner accents make buildings stand out from the fine range rings.
        if (kind !== 29) {
          for (const dx of [-1, 1])
            for (const dz of [-1, 1]) {
              const a = h - 0.18,
                b = h - 1.6;
              stroke(
                [
                  corner(dx * (w - 1.6), dz * a),
                  corner(dx * (w - 0.18), dz * a),
                  corner(dx * (w - 0.18), dz * b),
                ],
                tint,
              );
            }
        }
      }
    }
    this.line = MeshBuilder.CreateLineSystem(
      "Building influence",
      { lines, colors },
      this.scene,
    );
    this.line.isPickable = false;
  }
  inspect() {
    return this.state.visible
      ? this.state
      : { ...this.state, affected: [], radii: [], radius: 0 };
  }
}
