import type { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { BUILDINGS } from "../game/buildings";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { clayPuff } from "./puffs";

// The mark and debris are temporary scenery. No colliders or gameplay slots.
function templates(scene: Scene) {
  const brick = (color: string) => {
    const box = MeshBuilder.CreateBox("Broken masonry", { size: 1 }, scene);
    const mat = new StandardMaterial("Masonry", scene);
    mat.diffuseColor = Color3.FromHexString(color);
    mat.specularColor.setAll(0);
    box.material = mat;
    return box;
  };

  const shapes = {
    stain: clayPuff(scene, "#91262b"),
    dust: clayPuff(scene, "#c6af8a"),
    soot: clayPuff(scene, "#8d8270"),
    brick: brick("#a65d3e"),
    stone: brick("#827665"),
    beam: brick("#684328"),
  };
  for (const m of Object.values(shapes)) m.setEnabled(false);
  return shapes;
}
type Effect = {
  root: TransformNode;
  age: number;
  size: number;
  debris: boolean;
  pieces: TransformNode[];
};
const clamp = (p: number) => Math.max(0, Math.min(p, 1));

export class Aftermath {
  private shapes?: ReturnType<typeof templates>;
  private active: Effect[] = [];
  constructor(private scene: Scene) {}
  inspect() {
    const buildings = this.active.filter((f) => f.debris).length;
    return { buildings, marks: this.active.length - buildings };
  }
  clear() {
    for (const f of this.active) f.root.dispose();
    this.active.length = 0;
  }
  mark(x: number, y: number, z: number, yaw: number, side: number) {
    // Put the small clay stain beneath the upper body as it falls.
    this.place(
      x - side * 0.68 * Math.cos(yaw),
      y + 0.065,
      z + side * 0.68 * Math.sin(yaw),
      yaw,
      0,
    );
  }
  collapse(kind: number, x: number, y: number, z: number, yaw: number) {
    const b = BUILDINGS[kind];
    if (!b) return;
    this.place(x, y, z, yaw, Math.max(1.6, Math.min(7, b.half)));
  }
  private place(x: number, y: number, z: number, yaw: number, size: number) {
    const shapes = (this.shapes ??= templates(this.scene));
    const debris = size > 0;
    // Limit simultaneous effects in a crowded district.
    if (this.active.length >= 48) this.active.shift()!.root.dispose();
    const root = new TransformNode(
      debris ? "Collapse" : "Blood mark",
      this.scene,
    );
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    const pieces = Array.from({ length: debris ? 24 : 4 }, (_, i) => {
      const shape = !debris
        ? shapes.stain
        : i === 1 || i === 5 || i === 10
          ? shapes.beam
          : i < 14
            ? i % 3
              ? shapes.stone
              : shapes.brick
            : i % 3
              ? shapes.dust
              : shapes.soot;
      const m = shape.createInstance(root.name);
      m.isPickable = false;
      m.parent = root;
      m.scaling.setAll(0.001);
      return m;
    });
    this.active.push({ root, age: 0, debris, size, pieces });
  }
  update(dt: number) {
    for (let j = this.active.length - 1; j >= 0; j--) {
      const f = this.active[j];
      f.age += dt;
      const t = f.age;
      if (t >= 3) {
        f.root.dispose();
        this.active.splice(j, 1);
        continue;
      }
      const fade = 1 - clamp((t - 1.9) / 1.1) ** 2;
      f.pieces.forEach((v, i) => {
        const angle = i * 2.4,
          dx = Math.sin(angle),
          dz = Math.cos(angle);
        if (!f.debris) {
          const s = clamp((t - 0.18) / 0.42) * fade;
          const r = i === 0 ? 0 : 0.48 + i * 0.08;
          const scale = (i === 0 ? 1 : 0.09 + 0.05 * i) * s;
          v.position.set(dx * r, 0, dz * r);
          v.scaling.set(scale * 1.14, 0.055 * s, scale * 0.84);
          return;
        }
        if (i < 14) {
          const duration = 0.55 + (i % 5) * 0.07;
          const p = clamp(t / duration);
          const r = f.size * (0.12 + 0.08 * (i % 11)) * (0.42 + 0.58 * p);
          const s = (0.23 + 0.06 * (i % 4)) * f.size * fade;
          const lift = (1 - p * p) * (0.5 + (i % 4) * 0.22) * f.size;
          const bounce = 0.3 * Math.sin(Math.PI * clamp((t - duration) / 0.21));
          v.position.set(dx * r, lift + bounce + s * 0.19, dz * r);
          v.rotation.set((1 - p) * angle, angle, dx * (1.9 - 1.55 * p));
          if (i === 1 || i === 5 || i === 10)
            v.scaling.set(s * 2.7, s * 0.39, s * 0.34);
          else v.scaling.set(s, s * 0.52, s * 0.73);
        } else {
          const p = clamp((t - 0.02 * (i % 5)) / (1.15 + 0.16 * (i % 4)));
          const r = f.size * (0.17 + (0.85 + 0.12 * (i % 4)) * Math.sqrt(p));
          const s =
            (0.53 + 0.18 * (i % 4)) * f.size * Math.sin(Math.PI * Math.sqrt(p));
          v.position.set(
            dx * r,
            f.size * (0.16 + p * (0.44 + 0.21 * (i % 4))),
            dz * r,
          );
          v.scaling.set(s * 1.36, s * 0.64, s);
        }
      });
    }
  }
}
