import type { VisibleAircraft } from "../art/workplaces";
import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Flight } from "./flight";
import type { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

// The outcome is only known at the end of the simulation countdown.
// Reserve the last part of the animation for a continuous descent or sky burst.
const DESCENT = 0.81;
const BURST = 0.87;
const BLOCK_TIME = 0.72;
const LAND_TIME = 0.24;
type Ground = (x: number, z: number) => number;
function marker(scene: Scene, hex: string) {
  const ring = MeshBuilder.CreateTorus(
    "Map effect",
    { diameter: 30, thickness: 0.36, tessellation: 80 },
    scene,
  );
  const light = MeshBuilder.CreateSphere(
    "Signal",
    { diameter: 1.75, segments: 8 },
    scene,
  );
  const material = new StandardMaterial("Signal light", scene);
  material.disableLighting = true;
  const color = Color3.FromHexString(hex);
  material.emissiveColor = color;
  for (const node of [ring, light]) {
    node.isPickable = false;
    node.material = material;
    node.setEnabled(false);
  }
  return {
    ring,
    light,
    material,
    color,
    serial: 0,
    outcome: 0,
    age: 3,
    fx: null as Flight | null,
    time: 0,
    localTarget: false,
    intercept: { root: light, hp: 1, intercept: true },
  };
}
function show(m: ReturnType<typeof marker>, visible: boolean) {
  if (m.ring.isEnabled() === visible) return;
  m.ring.setEnabled(visible);
  m.light.setEnabled(visible);
}

// Use the simulation clock during flight. The short aftermath is visual only.
export class AirEffects {
  private preview;
  private flights;
  private savedRadius = 0;
  inspect() {
    return {
      following: !!this.savedRadius,
      active: this.flights.some((f) => f.ring.isEnabled()),
      blocks: this.flights
        .filter((f) => f.outcome < 0 && f.ring.isEnabled())
        .map((f) => ({
          firing: f.age < BLOCK_TIME,
          height: f.light.position.y,
          ringHeight: f.ring.position.y,
        })),
    };
  }
  appendInterceptions(friendly: VisibleAircraft[], enemy: VisibleAircraft[]) {
    for (const [side, f] of this.flights.entries()) {
      if (f.outcome < 0 && f.age < BLOCK_TIME)
        (side && f.localTarget ? enemy : friendly).push(f.intercept);
    }
  }
  get following() {
    return !!this.savedRadius;
  }
  stopFollowing() {
    if (!this.savedRadius) return;
    this.camera.target.y = 0;
    this.camera.radius = this.savedRadius;
    this.savedRadius = 0;
  }
  opening(data: Float32Array) {
    const left = data[6] || 0;
    return Math.max(0, Math.min(1, (6 - left) * 2.1, (left - 3.1) * 1.8));
  }
  constructor(
    private scene: Scene,
    private camera: ArcRotateCamera,
    private signal: (message: string) => void,
    private onSkyBurst: (x: number, z: number) => void,
  ) {
    this.preview = marker(scene, "#ffc967");
    this.flights = [marker(scene, "#ffb441"), marker(scene, "#ff6048")];
  }
  reset() {
    this.stopFollowing();
    for (const f of this.flights) {
      f.serial = f.outcome = 0;
      f.age = 3;
      show(f, false);
      f.fx?.hide();
    }
  }
  render(
    point: { x: number; z: number } | null,
    data: Float32Array,
    dt: number,
    ground: Ground,
    rivalStrikeTarget: number,
  ) {
    show(this.preview, !!point);
    if (point) {
      const { x, z } = point,
        h = ground(x, z);
      this.preview.ring.position.set(x, h + 0.38, z);
      this.preview.light.position.set(x, h + 1, z);
    }
    for (const [side, f] of this.flights.entries()) {
      const at = 5 + side * 8;
      const serial = data[at + 7];
      if (!serial) continue;
      const remaining = data[at + 1],
        x = data[at + 4],
        z = data[at + 5],
        result = data[at + 6];
      if (f.serial !== serial) {
        f.serial = serial;
        f.outcome = 0;
        f.time = 0;
        if (
          !side &&
          (document.getElementById("follow-flight") as HTMLInputElement)
            .checked &&
          remaining > 0
        ) {
          this.savedRadius = this.camera.radius;
          this.camera.radius = 46;
        }
        f.material.emissiveColor = f.color;
        f.localTarget = side === 1 && rivalStrikeTarget === 0;
        if (f.localTarget && remaining > 0)
          this.signal("Incoming ICBM · 6 seconds");
      }
      if (result !== f.outcome) {
        f.outcome = result;
        f.age = 0;
        if (result < 0)
          f.material.emissiveColor = Color3.FromHexString("#73ebfa");
        if (!side || f.localTarget)
          this.signal(
            result < 0
              ? side
                ? "Incoming ICBM blocked"
                : "Rival blocked the ICBM"
              : side
                ? "Your city was hit"
                : "ICBM impact",
          );
      }
      if (result) f.age += dt;
      const blocked = result < 0;
      const duration = blocked ? BLOCK_TIME : LAND_TIME;
      const aftermath = f.age - duration;
      const visible = remaining > 0 || aftermath < 2.4;
      show(f, visible);
      if (!visible) {
        if (f.fx && aftermath - dt < 2.5) f.fx.hide();
        continue;
      }
      f.fx ??= new Flight(this.scene);
      const h = ground(x, z);
      f.ring.position.set(x, h + 0.42, z);
      const startX = data[at + 2],
        startZ = data[at + 3];
      const fly = (t: number) =>
        f.fx!.fly(t, startX, startZ, x, z, ground(startX, startZ), h);
      if (remaining > 0) {
        f.time = Math.max(
          6 - remaining,
          Math.min(6 - remaining + 0.03, f.time + dt),
        );
        fly((DESCENT * f.time) / 6);
        f.light.position.set(x, h + 0.5, z);
        f.light.scaling.setAll(0.7);
        f.ring.scaling.setAll(1);
        f.material.alpha = 0.82 + 0.18 * Math.cos(remaining * 8);
      } else if (aftermath < 0) {
        fly(DESCENT + (((blocked ? BURST : 1) - DESCENT) * f.age) / duration);
        f.light.position.copyFrom(f.fx.position);
        f.light.scaling.setAll(0.001);
        f.ring.scaling.setAll(0.001);
        f.material.alpha = 0;
      } else {
        const t = Math.min(1, aftermath / 1.3);
        // Sample the exact last pose even on a slow frame or when resuming.
        if (blocked && f.age - dt < duration) {
          fly(BURST);
          if (!side || f.localTarget) this.onSkyBurst(x, z);
        }
        const y = blocked ? f.fx.position.y : h;
        f.fx.impact(x, y, z, aftermath, blocked);
        f.light.position.set(x, y + (blocked ? 0 : 1 + t * 3), z);
        f.light.scaling.setAll(
          (blocked ? 2 : 9) * Math.sin(Math.PI * Math.sqrt(t)),
        );
        if (blocked) f.ring.position.y = y;
        f.ring.scaling.setAll(Math.sqrt(t));
        f.material.alpha = blocked ? 1 - t : (1 - t) * (1 - t);
      }
      if (!side && this.savedRadius) {
        this.camera.target.copyFrom(f.fx.focus);
        if (result && aftermath > 1.3) {
          const p = Math.min(1, (aftermath - 1.3) / 0.88);
          this.camera.radius =
            46 + (this.savedRadius - 46) * p * p * (3 - 2 * p);
          if (p >= 1) this.stopFollowing();
        }
      }
    }
  }
}
