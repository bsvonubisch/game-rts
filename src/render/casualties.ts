import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { ClayRig } from "../art/clay-units";

import { cruiseHeight } from "./altitude";
import { Explosions } from "./explosions";
import type { Scene } from "@babylonjs/core/scene";
import { Aftermath } from "./aftermath";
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
  const cruise = cruiseHeight(x, z, 10);
  if (id < 0 || pos + 1 >= locations.length) return cruise;
  const d = Math.hypot(locations[pos] - x, locations[pos + 1] - z);
  if (d >= 11) return cruise;
  const p = d / 11;
  const h = impactHeight(ground, x, z, building);
  return h + (cruise - h) * p * p * (3 - 2 * p);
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
  readonly bursts = new Explosions();
  readonly aftermath: Aftermath;
  constructor(scene: Scene) {
    this.aftermath = new Aftermath(scene);
  }
  private falls: Fall[] = [];
  get count() {
    return this.falls.length;
  }
  clear() {
    this.bursts.clear();
    this.aftermath.clear();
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
    for (const mesh of root.getChildMeshes()) {
      if (
        mesh.material?.name === "Stealth pulse" ||
        mesh.name.includes("Repair sparks")
      )
        mesh.setEnabled(false);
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
    const { x, z } = root.position;
    if (style === "vehicle")
      this.bursts.add(root.getScene(), x, start + 0.65, z, false, true);
    else if (
      (style === "foot" || style === "mounted") &&
      Math.abs(start - ground(x, z)) < 1
    )
      this.aftermath.mark(x, start, z, root.rotation.y, id % 2 ? -1 : 1);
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
    this.aftermath.update(dt);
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
