import type { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { clayPuff } from "./puffs";

const lifetime = 1.65;
const progress = (age: number, delay: number, duration: number) =>
  Math.min(1, Math.max(0, (age - delay) / duration));

// All simultaneous bursts instance the same six meshes. Allocate them only
// once a vehicle or drone has been lost, and release the individual pieces after use.
function templates(scene: Scene) {
  const sources = {
    flash: clayPuff(scene, "#fff4c4", "bright"),
    core: clayPuff(scene, "#ff9f19", "glowing"),
    flame: clayPuff(scene, "#d44111", "glowing"),
    sparks: clayPuff(scene, "#ffdc67", "bright"),
    smoke: clayPuff(scene, "#655551"),
    dust: clayPuff(scene, "#927e68"),
  };
  for (const mesh of Object.values(sources)) mesh.setEnabled(false);
  return sources;
}
function createBurst(
  scene: Scene,
  sources: ReturnType<typeof templates>,
  airborne: boolean,
  vehicle: boolean,
) {
  const root = new TransformNode(
    vehicle ? "Vehicle explosion" : "Drone explosion",
    scene,
  );
  const batch = (kind: keyof typeof sources, count: number) =>
    Array.from({ length: count }, () => {
      const piece = sources[kind].createInstance("Burst " + kind);
      piece.isPickable = false;
      piece.parent = root;
      return piece;
    });
  return {
    root,
    airborne,
    vehicle,
    age: 0,
    flash: batch("flash", 1)[0],
    fire: [...batch("flame", 6), ...batch("core", 4)],
    sparks: batch("sparks", 14),
    smoke: batch("smoke", 9),
    dust: batch("dust", airborne ? 0 : 10),
  };
}
type Burst = ReturnType<typeof createBurst>;

// Sample each piece from its age so a slow frame cannot change its trajectory.
function pose(b: Burst) {
  const t = b.age;
  b.flash.scaling.setAll(0.001 + 4.6 * (1 - progress(t, 0.04, 0.3)) ** 2);
  b.flash.position.y = 0.35 + t * 8;
  b.fire.forEach((v, i) => {
    const hot = i >= 6;
    const p = progress(
      t,
      (i % 3) * 0.024,
      (hot ? 0.36 : 0.54) + (i % 3) * 0.07,
    );
    const a = 2.4 * i + p * 0.45,
      r = (hot ? 1.35 : 2.45 + 0.35 * (i % 3)) * Math.sqrt(p);
    v.position.set(
      Math.sin(a) * r,
      hot ? 0.5 + p * (2.6 + (i % 3)) : p * (1 + (i % 3)),
      Math.cos(a) * r,
    );
    const size =
      0.001 + (2.43 + (i % 3) * 0.49) * Math.sin(Math.PI * Math.sqrt(p));
    v.scaling.set(size, size * 1.12, size);
  });
  b.sparks.forEach((v, i) => {
    const p = progress(t, 0, 0.55 + (i % 5) * 0.085),
      a = 2.4 * i;
    const distance = 5.2 + (i % 4) * 1.02,
      r = distance * p * (1.55 - 0.55 * p);
    const rise = (b.airborne ? 1 : 3) + (i % 5) * 1.6;
    v.position.set(Math.sin(a) * r, rise * p - 6 * p * p, Math.cos(a) * r);
    const size = 0.001 + 0.36 * (1 - p);
    v.scaling.set(size, size, size * (5.4 - 4 * p));
    v.rotation.set(
      -Math.atan2(rise - 12 * p, distance * (1.55 - 1.1 * p)),
      a,
      0,
    );
  });
  b.dust.forEach((v, i) => {
    const p = progress(t, 0.035 + (i % 3) * 0.024, 0.56 + 0.08 * (i % 4)),
      a = 2.4 * i,
      r = 1.2 + (3.2 + (i % 4) * 0.66) * Math.sqrt(p);
    const size = 0.001 + (0.97 + (i % 3) * 0.32) * Math.sin(Math.PI * p);
    v.position.set(Math.sin(a) * r, p * 0.8 - 0.38, Math.cos(a) * r);
    v.rotation.y = a;
    v.scaling.set(size * 1.85, size * 0.46, size);
  });
  b.smoke.forEach((v, i) => {
    const p = progress(t, 0.16 + (i % 3) * 0.065, 1.04 + (i % 4) * 0.1);
    const a = 2.4 * i,
      r = (0.6 + (i % 4) * 0.75) * Math.sqrt(p);
    v.position.set(
      Math.sin(a) * r + p * p,
      0.4 + p * (3.3 + (i % 4)),
      Math.cos(a) * r,
    );
    v.scaling.setAll(
      0.001 + (2.6 + (i % 3) * 0.45) * Math.sin(Math.PI * p) ** 0.7,
    );
  });
}

export class Explosions {
  private sources?: ReturnType<typeof templates>;
  private active: Burst[] = [];
  add(
    scene: Scene,
    x: number,
    y: number,
    z: number,
    airborne: boolean,
    vehicle = false,
  ) {
    if (this.active.length >= 20) this.active.shift()!.root.dispose();
    const b = createBurst(
      scene,
      (this.sources ??= templates(scene)),
      airborne,
      vehicle,
    );
    b.root.position.set(x, y, z);
    b.root.rotation.y = x * 0.37 + z * 0.53;
    if (airborne || vehicle) b.root.scaling.setAll(vehicle ? 0.73 : 0.78);
    pose(b);
    this.active.push(b);
  }
  update(dt: number) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const b = this.active[i];
      b.age += dt;
      if (b.age >= lifetime) {
        b.root.dispose();
        this.active.splice(i, 1);
      } else pose(b);
    }
  }
  clear() {
    for (const b of this.active) b.root.dispose();
    this.active.length = 0;
  }
  inspect(vehicle = false) {
    return this.active
      .filter((b) => b.vehicle === vehicle)
      .map(({ root, age, airborne }) => ({
        age,
        airborne,
        x: root.position.x,
        y: root.position.y,
        z: root.position.z,
      }));
  }
}
