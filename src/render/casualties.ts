import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { ClayRig } from "../art/clay-units";

import { Sculpt } from "../art/clay";
type Ground = (x: number, z: number) => number;
export function droneHeight(
  x: number,
  z: number,
  locations: Float32Array,
  id: number,
  stride: number,
  offset: number,
  ground: Ground,
) {
  const pos = id * stride + offset;
  if (id < 0 || pos + 1 >= locations.length) return 10;
  const d = Math.hypot(locations[pos] - x, locations[pos + 1] - z);
  if (d >= 11) return 10;
  const p = d / 11;
  const h = ground(x, z) + 0.9;
  return h + (10 - h) * p * p * (3 - 2 * p);
}
type Fall = {
  root: TransformNode;
  start: number;
  end: number;
  style: "foot" | "mounted" | "vehicle" | "air" | "impact";
  side: number;
  age: number;
};

// Keep just the last rendered pose. Simulation slots can be reused during a fall.
// Cloned instances share the meshes and materials of the original clay model.
export class Casualties {
  private falls: Fall[] = [];
  get count() {
    return this.falls.length;
  }
  clear() {
    for (const f of this.falls) f.root.dispose();
    this.falls.length = 0;
  }
  add(rig: ClayRig | undefined, id: number, ground: Ground, impact = false) {
    if (!rig?.root.isEnabled()) return;
    if (impact && rig.rotors) {
      const fx = new Sculpt(rig.root.getScene());
      fx.ball("#fff4c2", 0, 0.41, 0, 2.1, 2.24, 2.1, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        fx.ball(
          i % 2 ? "#ffb441" : "#e96a39",
          Math.sin(a),
          i % 2 ? 0.35 : 0.1,
          Math.cos(a),
          1.35,
          1.55,
          1.41,
          6,
        );
      }
      const root = fx.finish("Drone impact");
      root.isPickable = false;
      const { x, z } = rig.root.position;
      root.position.set(x, ground(x, z) + 0.48, z);
      this.falls.push({
        root,
        style: "impact",
        age: 0,
        start: root.position.y,
        end: 0,
        side: 1,
      });
      return;
    }
    const root = rig.root.clone("Fallen unit", null);
    if (!root) return;
    for (const mesh of root.getChildMeshes()) {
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
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i],
        n = f.root;
      f.age += dt;
      if (f.age >= (f.style === "impact" ? 0.56 : 1.55)) {
        n.dispose();
        this.falls.splice(i, 1);
        continue;
      }
      if (f.style === "impact") {
        const p = f.age / 0.56;
        n.scaling.setAll(Math.sin(Math.PI * Math.sqrt(p)));
        n.position.y = f.start + p * 1.25;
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
