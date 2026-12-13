import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { ClayRig } from "../art/clay-units";

import { DroneBursts } from "./drone-bursts";
type Ground = (x: number, z: number) => number;
function impactHeight(ground: Ground, x: number, z: number, building: boolean) {
  return ground(x, z) + (building ? 5.4 : 0.9);
}
export function droneHeight(
  x: number,
  z: number,
  locations: Float32Array,
  id: number,
  stride: number,
  offset: number,
  ground: Ground,
  building: boolean,
) {
  const pos = id * stride + offset;
  if (id < 0 || pos + 1 >= locations.length) return 10;
  const d = Math.hypot(locations[pos] - x, locations[pos + 1] - z);
  if (d >= 11) return 10;
  const p = d / 11;
  const h = impactHeight(ground, x, z, building);
  return h + (10 - h) * p * p * (3 - 2 * p);
}
type Fall = {
  root: TransformNode;
  start: number;
  end: number;
  style: "foot" | "mounted" | "vehicle" | "air";
  side: number;
  age: number;
};

// Keep just the last rendered pose. Simulation slots can be reused during a fall.
// Cloned instances share the meshes and materials of the original clay model.
export class Casualties {
  readonly bursts = new DroneBursts();
  private falls: Fall[] = [];
  get count() {
    return this.falls.length;
  }
  clear() {
    this.bursts.clear();
    for (const f of this.falls) f.root.dispose();
    this.falls.length = 0;
  }
  add(
    rig: ClayRig | undefined,
    id: number,
    ground: Ground,
    impact = false,
    building = false,
  ) {
    if (!rig?.root.isEnabled()) return;
    if (rig.rotors) {
      // The simulation moves dead units off the board. Anchor the burst to
      // the last rendered pose and let only intercepted wreckage fall.
      const { x, y, z } = rig.root.position;
      this.bursts.add(
        rig.root.getScene(),
        x,
        impact ? impactHeight(ground, x, z, building) : y,
        z,
        !impact,
      );
      if (impact) return;
    }
    const root = rig.root.clone("Fallen unit", null);
    if (!root) return;
    // Babylon clones the transforms but clears the plain instancedBuffers
    // object. Every part of a cloaked rig needs its color for the next draw.
    // Snapshot it once so reusing the living unit's slot can't change the fall.
    const cloak = rig.cloak?.clone();
    for (const mesh of root.getChildMeshes()) {
      if (cloak) mesh.instancedBuffers = { instanceColor: cloak };
      mesh.isPickable = false;
      mesh.metadata = null;
    }
    const start = root.position.y;
    const style = rig.rotors
      ? "air"
      : rig.horse
        ? "mounted"
        : rig.wheels.length || (!rig.legs.length && !rig.arms.length)
          ? "vehicle"
          : "foot";
    this.falls.push({
      root,
      start,
      end: style === "air" ? ground(root.position.x, root.position.z) : start,
      style,
      side: id % 2 ? -1 : 1,
      age: 0,
    });
  }
  update(dt: number) {
    this.bursts.update(dt);
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i],
        n = f.root;
      f.age += dt;
      if (f.age >= 1.55) {
        n.dispose();
        this.falls.splice(i, 1);
        continue;
      }
      const t = Math.floor(f.age * 30) / 30;
      const p = Math.min(1, t / (f.style === "air" ? 0.81 : 0.57));
      const fall = p * p * (2 - p),
        bounce =
          Math.max(0, Math.sin((t - 0.57) * 15)) *
          Math.max(0, 1 - (t - 0.57) * 4);
      if (f.style === "air") {
        n.position.y = f.start + (f.end + 0.25 - f.start) * p * p;
        n.rotation.z = f.side * p * 3.1;
        n.rotation.y += f.side * dt * 6 * (1 - p);
        n.rotation.x = 0.55 * Math.sin(p * Math.PI);
      } else if (f.style === "vehicle") {
        n.rotation.z = f.side * (0.29 * fall + 0.14 * Math.sin(10 * p));
        n.rotation.x = 0.21 * Math.sin(p * Math.PI);
        n.position.y = f.start - 0.3 * fall;
      } else {
        const mounted = f.style === "mounted";
        n.rotation.z =
          f.side * ((mounted ? 1.39 : 1.55) * fall - 0.09 * bounce);
        n.rotation.x = 0.34 * Math.sin(p * Math.PI);
        n.position.y =
          f.start + (mounted ? 0.57 : 0.35) * fall + 0.081 * bounce;
      }
      const fade = Math.max(0, (t - 0.94) / 0.61);
      n.scaling.setAll(Math.max(0.001, 1 - fade * fade));
      n.position.y -= fade * 0.31;
    }
  }
}
