import type { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";
import { clayRocket } from "../art/silo";

const up = Vector3.Up();
const clamp = (t: number) => Math.max(0, Math.min(1, t));
function puffs(
  scene: Scene,
  parent: TransformNode,
  hex: string,
  count: number,
  bright = false,
) {
  const m = new StandardMaterial("Plume", scene);
  m.specularColor = Color3.Black();
  if (bright) {
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(hex);
  } else m.diffuseColor = Color3.FromHexString(hex);
  const first = MeshBuilder.CreateSphere(
    "Clay puff",
    { segments: 5, diameter: 1 },
    scene,
  );
  first.material = m;
  return Array.from({ length: count }, (_, i) => {
    const mesh = i ? first.createInstance("Puff") : first;
    mesh.isPickable = false;
    mesh.parent = parent;
    return mesh;
  });
}

// One reusable set of instances per side. All poses are sampled from the
// current game time, including the trail, so frame rate never changes its length.
export class Flight {
  private rocket;
  private flame;
  private smoke;
  private clouds;
  private sparks;
  private fire;
  private core;
  private root;
  private debris;
  readonly focus = Vector3.Zero();
  private direction = Vector3.Up();
  constructor(scene: Scene) {
    this.root = new TransformNode("Map effect", scene);
    this.rocket = clayRocket(scene);
    this.rocket.parent = this.root;
    this.rocket.rotationQuaternion = Quaternion.Identity();
    this.flame = puffs(scene, this.rocket, "#ffcf53", 1, true)[0];
    this.flame.position.y = -3.52;
    this.smoke = puffs(scene, this.root, "#d4cfc1", 29);
    this.debris = new TransformNode("Impact", scene);
    this.debris.parent = this.root;
    this.clouds = puffs(scene, this.debris, "#726660", 17);
    this.sparks = puffs(scene, this.debris, "#ffb541", 18, true);
    this.fire = puffs(scene, this.debris, "#ce4519", 12);
    this.core = puffs(scene, this.debris, "#ffb126", 8);
    for (const batch of [this.fire, this.core]) {
      const m = batch[0].material as StandardMaterial;
      m.emissiveColor = m.diffuseColor.scale(0.52);
    }
    this.hide();
  }
  hide() {
    this.root.setEnabled(false);
  }
  private pose(
    out: Vector3,
    t: number,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    h0: number,
    h1: number,
  ) {
    const rise = clamp((t - 0.09) / 0.91);
    const p = rise * rise * (3 - 2 * rise);
    const lift = clamp((t - 0.09) * 9);
    out.set(
      x0 + (x1 - x0) * p,
      h0 + (h1 - h0) * p + Math.sin(rise * Math.PI) * 29 - 3.1 + 3.1 * lift,
      z0 + (z1 - z0) * p,
    );
  }
  fly(
    t: number,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    h0: number,
    h1: number,
  ) {
    this.root.setEnabled(true);
    this.rocket.setEnabled(t > 0.09);
    this.debris.setEnabled(false);
    const pos = this.rocket.position;
    this.pose(pos, t, x0, z0, x1, z1, h0, h1);
    this.pose(this.direction, t + 0.001, x0, z0, x1, z1, h0, h1);
    this.direction.subtractInPlace(pos).normalize();
    if (t > 0.09)
      Quaternion.FromUnitVectorsToRef(
        up,
        this.direction,
        this.rocket.rotationQuaternion!,
      );
    this.flame.scaling.set(0.99, 3.8 + Math.sin(t * 221) * 0.63, 0.99);
    this.smoke.forEach((v, i) => {
      const r = i / this.smoke.length;
      const past = t - 0.014 - r * 0.15;
      v.setEnabled(past > 0.11);
      if (past <= 0.11) return;
      this.pose(v.position, past, x0, z0, x1, z1, h0, h1);
      const drift = r * 0.62;
      v.position.x += Math.cos(i * 2.7) * drift;
      v.position.z += Math.sin(i * 2.7) * drift;
      v.scaling.setAll((0.93 + 2.1 * Math.sin(r * Math.PI)) * (1 - r * r));
    });
    this.focus.set(pos.x, Math.max(0, pos.y) * 0.72, pos.z);
  }
  impact(x: number, y: number, z: number, age: number, blocked: boolean) {
    this.root.setEnabled(true);
    this.rocket.setEnabled(false);
    for (const v of this.smoke) v.setEnabled(false);
    this.debris.setEnabled(true);
    this.debris.position.set(x, y + (blocked ? 8 : 0), z);
    this.debris.scaling.setAll(blocked ? 0.34 : 1);
    this.focus.set(x, 0, z);
    this.sparks.forEach((v, i) => {
      const p = clamp(age / (0.82 + (i % 3) * 0.17)),
        a = i * 2.4,
        r = p * (7 + 3 * (i % 3));
      v.position.set(
        Math.cos(a) * r,
        0.9 + Math.sin(p * Math.PI) * (3 + (i % 5)),
        Math.sin(a) * r,
      );
      v.scaling.setAll(0.78 * (1 - p) + 0.001);
    });
    this.fire.forEach((v, i) => {
      const p = clamp((age - (i % 3) * 0.04) / 1.21),
        r = 5 * Math.sqrt(p),
        a = i * 2.4;
      v.position.set(Math.cos(a) * r, 1 + p * (5 + (i % 4)), Math.sin(a) * r);
      v.scaling.setAll(
        blocked
          ? 0.001
          : 0.01 + Math.sin(Math.PI * Math.sqrt(p)) * (6 + (i % 4)),
      );
    });
    this.core.forEach((v, i) => {
      const p = clamp((age - (i % 3) * 0.045) / 0.88),
        r = 2 + 5 * Math.sqrt(p),
        a = i * 2.4;
      v.position.set(Math.cos(a) * r, 1 + p * (7 + (i % 5)), Math.sin(a) * r);
      v.scaling.setAll(
        blocked ? 0.001 : 0.01 + Math.sin(Math.PI * p) * (3 + (i % 3)),
      );
    });
    this.clouds.forEach((v, i) => {
      const p = clamp((age - 0.14 - (i % 4) * 0.066) / 2.0),
        a = i * 2.4;
      const r = i % 2 ? Math.sqrt(p) * 13 : Math.sqrt(p) * 4;
      v.position.set(
        Math.cos(a) * r,
        0.4 + p * (i % 2 ? 4 : 14 + (i % 3)),
        Math.sin(a) * r,
      );
      v.scaling.setAll(0.01 + Math.sin(Math.PI * p) * (5 + (i % 4)));
    });
  }
}
