import type { Scene } from "@babylonjs/core/scene";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { Sculpt, C } from "../art/clay";
import { clayPuff } from "./puffs";

const duration = {
  arrow: 0.35,
  lob: 0.84,
  ball: 0.35,
  shell: 0.32,
  bomb: 0.42,
  shot: 0.23,
  tracer: 0.21,
  rocket: 0.69,
  rpg: 0.53,
  tank: 0.225,
};
type Style = keyof typeof duration;
type Flight = {
  style: Style;
  mesh: InstancedMesh;
  from: Vector3;
  to: Vector3;
  time: number;
  smoke?: InstancedMesh[];
  flash?: InstancedMesh;
};
function models(scene: Scene) {
  const s = new Sculpt(scene);
  s.log(C.woodLight, [0, 0, -0.45], [0, 0, 0.4], 0.028);
  s.rock("#eee0ba", 0, 0, 0.45, 0.12, 0.08, 0.25);
  const arrow = s.finish("Flying arrow or bolt");
  s.rock("#716960", 0, 0, 0, 0.68, 0.71, 0.65, 4);
  const lob = s.finish("Trebuchet stone");
  s.ball("#3a3631", 0, 0, 0, 0.5, 0.5, 0.5, 6);
  s.ball("#d18a48", 0, 0, -0.26, 0.22, 0.22, 0.42, 4);
  const ball = s.finish("Iron round shot");
  s.ball("#4f5849", 0, 0, 0.06, 0.57, 0.57, 1.34, 6);
  s.log("#e6bc53", [0, 0, 0.29], [0, 0, 0.32], 0.281);
  s.ball("#3f4843", 0, 0, 0.47, 0.43, 0.43, 0.58, 6);
  s.box("#303b3d", 0, 0, -0.51, 0.83, 0.09, 0.47);
  s.box("#303b3d", 0, 0, -0.51, 0.09, 0.83, 0.47);
  const bomb = s.finish("Air strike");
  s.log("#f4e3ba", [0, 0, -0.51], [0, 0, 0.45], 0.14);
  s.ball("#ef6439", 0, 0, 0.46, 0.3, 0.3, 0.45);
  s.ball("#ffbc3d", 0, 0, -0.9, 0.29, 0.29, 1.17);
  s.ball("#fff4d5", 0, 0, -0.65, 0.36, 0.36, 0.55);
  const rocket = s.finish("Rocket volley");

  // Bright clay streaks keep their color in shade. Only these small moving
  // accents are unlit, so no additional lights or post-processing are needed.
  const glow = new StandardMaterial("Flight glow", scene);
  glow.disableLighting = true;
  glow.emissiveColor.setAll(1);
  s.ball("#d9985c", 0, 0, -0.31, 0.12, 0.12, 0.95, 4);
  s.ball("#ffedbd", 0, 0, 0.17, 0.19, 0.19, 0.52, 5);
  const shot = s.finish("Musket and rifle shot");
  shot.material = glow;
  s.ball("#d86a29", 0, 0, -0.58, 0.18, 0.18, 1.58, 5);
  s.ball("#ffd77c", 0, 0, -0.25, 0.24, 0.24, 0.86, 5);
  s.ball("#51483f", 0, 0, 0.29, 0.36, 0.36, 0.86, 6);
  const shell = s.finish("Field artillery shell");
  shell.material = glow;
  s.log("#ff801b", [0, 0, -1.23], [0, 0, 0.35], 0.071);
  s.log("#ffda4b", [0, 0, -0.48], [0, 0, 0.73], 0.096);
  s.ball("#fff9cb", 0, 0, 0.79, 0.23, 0.23, 0.53, 5);
  const tracer = s.finish("Bright tracer");
  tracer.material = glow;
  s.log("#544b47", [0, 0, -0.43], [0, 0, 0.55], 0.18);
  s.ball("#ff6542", 0, 0, 0.5, 0.41, 0.41, 0.69, 6);
  s.ball("#ffe481", 0, 0, 0.08, 0.39, 0.39, 0.22, 5);
  s.ball("#ff721e", 0, 0, -1.12, 0.38, 0.38, 1.69, 6);
  s.ball("#fff5a8", 0, 0, -0.81, 0.48, 0.48, 0.98, 6);
  const rpg = s.finish("RPG streak");
  rpg.material = glow;
  s.ball("#f78931", 0, 0, -0.86, 0.19, 0.19, 2.38, 6);
  s.ball("#ffdb70", 0, 0, -0.29, 0.24, 0.24, 1.67, 6);
  s.ball("#fffbe1", 0, 0, 0.26, 0.31, 0.31, 0.97, 6);
  const tank = s.finish("Tank flash trail");
  tank.material = glow;
  for (let i = 0; i < 4; i++) {
    const ray = s.ball(
      i % 2 ? "#ff9b27" : "#ffdc62",
      0,
      0,
      0,
      0.12,
      0.12,
      1.35 - i * 0.11,
      5,
    );
    ray.rotation.y = (i * Math.PI) / 4;
    ray.rotation.x = i % 2 ? 0.42 : -0.42;
  }
  s.ball("#fff6bf", 0, 0, 0, 0.62, 0.75, 0.7, 6);
  const flare = s.finish("Tank burst");
  flare.material = glow;
  const flash = clayPuff(scene, "#fff18a", "bright"),
    smoke = clayPuff(scene, "#dabf94");
  const templates = {
    arrow,
    ball,
    shell,
    bomb,
    lob,
    shot,
    tracer,
    tank,
    flare,
    rocket,
    rpg,
    flash,
    smoke,
  };
  for (const m of Object.values(templates)) {
    m.setEnabled(false);
    m.receiveShadows = false;
  }
  return templates;
}
function piece(source: Mesh) {
  const mesh = source.createInstance(source.name);
  mesh.isPickable = false;
  mesh.setEnabled(false);
  return mesh;
}
function dispose(f: Flight) {
  f.mesh.dispose();
  f.flash?.dispose();
  f.smoke?.forEach((m) => m.dispose());
}
function pose(p: Vector3, f: Flight, t: number, arc: number) {
  Vector3.LerpToRef(f.from, f.to, t, p);
  p.y += t * (1 - t) * arc;
}

// These are presentation-only cues. A shot never changes the game state.
export class Projectiles {
  private readonly templates;
  private active: Flight[] = [];
  private tangent = Vector3.Zero();
  constructor(scene: Scene) {
    this.templates = models(scene);
  }
  clear() {
    for (const f of this.active) dispose(f);
    this.active.length = 0;
  }
  tank(from: Vector3, to: Vector3) {
    const dx = to.x - from.x,
      dz = to.z - from.z;
    const offset = Math.min(0.48, 2.74 / Math.max(0.01, Math.hypot(dx, dz)));
    this.add("tank", from.add(new Vector3(dx * offset, 2.03, dz * offset)), to);
  }
  add(style: Style, from: Vector3, to: Vector3, delay = 0) {
    if (this.active.length >= 64) return;
    const mesh = piece(this.templates[style]);
    const f: Flight = { style, mesh, from, to, time: -delay };
    if (
      style === "rpg" ||
      style === "tank" ||
      style === "bomb" ||
      style === "shell" ||
      style === "ball"
    ) {
      f.smoke = Array.from({ length: style === "rpg" ? 7 : 5 }, () =>
        piece(this.templates.smoke),
      );
      f.flash = piece(
        style === "rpg" ? this.templates.flash : this.templates.flare,
      );
    }
    this.active.push(f);
  }
  update(dt: number, wide: boolean) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const f = this.active[i];
      f.time += dt;
      if (f.time < 0) continue;
      const { mesh, style } = f,
        life = duration[style];
      const t = Math.min(1, f.time / life);
      if (f.time >= life + (f.smoke ? 0.31 : 0)) {
        dispose(f);
        this.active.splice(i, 1);
        continue;
      }
      const arc =
        style === "bomb"
          ? Math.max(0, f.from.y - f.to.y)
          : style === "shell"
            ? 9
            : style === "rocket"
              ? 23
              : style === "lob"
                ? 16
                : style === "tracer" || style === "tank"
                  ? 0
                  : style === "rpg"
                    ? 3.6
                    : 2;
      const scale = wide ? 1.32 : 1;
      mesh.setEnabled(t < 1);
      pose(mesh.position, f, t, arc);
      f.to.subtractToRef(f.from, this.tangent);
      this.tangent.y += arc * (1 - 2 * t);
      this.tangent.addInPlace(mesh.position);
      mesh.lookAt(this.tangent);
      if (style === "tracer" || style === "shot") {
        // Taper at both ends of a shot instead of drawing through the target.
        mesh.scaling.set(
          scale,
          scale,
          Math.min(1, 0.3 + Math.min(t, 1 - t) * 6) * scale,
        );
      }
      if (f.smoke && f.flash) {
        mesh.scaling.setAll(scale);
        if (style !== "rpg") {
          // Artillery flashes at the muzzle. Air strikes only burst on impact.
          const drop = style === "bomb";
          const impact = f.time - life,
            phase = impact < 0 ? f.time / 0.098 : impact / 0.16;
          const flash = phase < 1 && (!drop || impact >= 0);
          f.flash.setEnabled(flash);
          if (flash) {
            f.flash.position.copyFrom(impact < 0 ? f.from : f.to);
            f.flash.scaling.setAll(
              (impact < 0 ? 1.38 : 2.35) * scale * (1 - phase * phase),
            );
          }
          for (const [j, m] of f.smoke.entries()) {
            const muzzle = j === 0 && !drop;
            const age = muzzle ? f.time / 0.26 : impact / 0.31;
            m.setEnabled(age >= 0 && age < 1);
            if (age < 0 || age >= 1) continue;
            m.position.copyFrom(muzzle ? f.from : f.to);
            m.position.y += age * 0.62;
            if (j > 0) {
              const d = (0.25 + age) * scale;
              m.position.x += Math.cos(j * 1.57) * d;
              m.position.z += Math.sin(j * 1.57) * d;
              m.position.y -= 0.53;
            }
            m.scaling.setAll(
              scale *
                (j === 0 ? 0.73 : 1.04) *
                Math.sin(Math.PI * Math.sqrt(age)),
            );
          }
          continue;
        }
        for (const [j, m] of f.smoke.entries()) {
          const at = (j + 1) / 9,
            age = (f.time - at * life) / 0.38;
          m.setEnabled(age >= 0 && age < 1);
          if (age < 0 || age >= 1) continue;
          pose(m.position, f, at, arc);
          m.position.y += age * 0.52;
          const s =
            (0.24 + 0.12 * (j % 3)) *
            scale *
            Math.sin(Math.PI * Math.sqrt(age));
          m.scaling.set(s * 1.35, s, s * 1.18);
        }
        const age = (f.time - life) / 0.18;
        f.flash.setEnabled(age >= 0 && age < 1);
        if (age >= 0 && age < 1) {
          f.flash.position.copyFrom(f.to);
          f.flash.scaling.setAll(
            (0.3 + 1.36 * Math.sin(Math.PI * Math.sqrt(age))) * scale,
          );
        }
      }
    }
  }
  inspect() {
    const count = (style: Style) =>
      this.active.filter((f) => f.style === style).length;
    return {
      projectiles: this.active.length,
      bombs: count("bomb"),
      shells: count("shell"),
      roundShot: count("ball"),
      smallArms: count("shot"),
      rockets: count("rocket"),
      tankShots: count("tank"),
      rpg: count("rpg"),
      tracers: count("tracer"),
      smoke: this.active.reduce(
        (n, f) => n + (f.smoke?.filter((m) => m.isEnabled()).length ?? 0),
        0,
      ),
      origins: this.active
        .filter((f) => f.style === "rpg")
        .map((f) => f.from.asArray()),
    };
  }
}
