import { Scene } from "@babylonjs/core/scene";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ClayUnits, type ClayRig } from "./clay-units";
import { Sculpt, C } from "./clay";
export class CombatView {
  private template: ClayUnits;
  private enemies: ClayRig[] = [];
  private friendlyBars: ReturnType<Mesh["createInstance"]>[] = [];
  private enemyBars: ReturnType<Mesh["createInstance"]>[] = [];
  private bars: Mesh[] = [];
  private arrow: Mesh;
  private arrows: {
    mesh: ReturnType<Mesh["createInstance"]>;
    from: Vector3;
    to: Vector3;
    time: number;
  }[] = [];
  private shots: number[] = [];
  constructor(
    private scene: Scene,
    shadows: ShadowGenerator,
  ) {
    this.template = new ClayUnits(scene, shadows, 0, true);
    for (const color of ["#75b89a", "#d65d4b"]) {
      const m = MeshBuilder.CreatePlane(
          "health bar",
          { width: 1.3, height: 0.11 },
          scene,
        ),
        mat = new StandardMaterial("health", scene);
      mat.diffuseColor = Color3.FromHexString(color);
      mat.emissiveColor = mat.diffuseColor;
      mat.disableLighting = true;
      m.material = mat;
      m.billboardMode = Mesh.BILLBOARDMODE_ALL;
      m.isPickable = false;
      m.setEnabled(false);
      this.bars.push(m);
    }
    const arrow = new Sculpt(scene);
    arrow.log(C.woodLight, [0, 0, -0.45], [0, 0, 0.4], 0.028);
    arrow.rock("#eee0ba", 0, 0, 0.45, 0.12, 0.08, 0.25);
    this.arrow = arrow.finish("flying arrow or bolt");
    this.arrow.setEnabled(false);
  }
  update(
    enemies: Float32Array,
    combat: Float32Array,
    units: ClayRig[],
    time: number,
    dt: number,
    paused: boolean,
    ground: (x: number, z: number) => number,
  ) {
    while (this.enemies.length < enemies.length / 8) {
      const id = this.enemies.length,
        r = this.template.create(id, 0);
      for (const mesh of r.root.getChildMeshes())
        mesh.metadata = { enemyId: id };
      this.enemies.push(r);
      const b = this.bars[1].createInstance("raider health");
      b.isPickable = false;
      this.enemyBars.push(b);
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const r = this.enemies[i],
        at = i * 8,
        alive = at < enemies.length && enemies[at + 3] > 0;
      r.root.setEnabled(alive);
      this.enemyBars[i].setEnabled(alive);
      if (!alive) continue;
      r.root.position.set(
        enemies[at],
        ground(enemies[at], enemies[at + 1]),
        enemies[at + 1],
      );
      r.root.rotation.y = enemies[at + 2];
      this.template.animate(
        r,
        time,
        i,
        enemies[at + 5] > 0,
        enemies[at + 7] ? 7 : 0,
        0,
        0,
        paused,
      );
      const bar = this.enemyBars[i];
      bar.position.copyFrom(r.root.position);
      bar.position.y += 2.6;
      bar.scaling.x = enemies[at + 3] / 110;
    }
    while (this.friendlyBars.length < units.length) {
      const b = this.bars[0].createInstance("unit health");
      b.isPickable = false;
      this.friendlyBars.push(b);
    }
    for (let i = 0; i < this.friendlyBars.length; i++) {
      const at = i * 4,
        bar = this.friendlyBars[i],
        alive = i < units.length && combat[at] > 0;
      bar.setEnabled(alive && combat[at] < combat[at + 1]);
      if (alive) {
        bar.position.copyFrom(units[i].root.position);
        bar.position.y += units[i].kind === 2 ? 3.5 : 2.6;
        bar.scaling.x = combat[at] / combat[at + 1];
      }
      if (
        i < units.length &&
        units[i].kind === 3 &&
        combat[at + 3] > 0 &&
        combat[at + 3] !== this.shots[i]
      ) {
        const target = combat[at + 2],
          to = this.enemies[target]?.root.position;
        if (to) {
          const mesh =
            this.arrows.length < 64
              ? this.arrow.createInstance("projectile")
              : null;
          if (mesh) {
            mesh.isPickable = false;
            this.arrows.push({
              mesh,
              from: units[i].root.position.add(new Vector3(0, 1.5, 0)),
              to: to.add(new Vector3(0, 1.3, 0)),
              time: 0,
            });
          }
        }
      }
      this.shots[i] = combat[at + 3] || 0;
    }
    if (!paused)
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const a = this.arrows[i];
        a.time += dt;
        const t = Math.min(1, a.time / 0.35);
        a.mesh.position.copyFrom(Vector3.Lerp(a.from, a.to, t));
        a.mesh.position.y += Math.sin(t * Math.PI) * 0.5;
        a.mesh.lookAt(a.to);
        if (t === 1) {
          a.mesh.dispose();
          this.arrows.splice(i, 1);
        }
      }
  }
  inspect() {
    return {
      alive: this.enemies.filter((e) => e.root.isEnabled()).length,
      projectiles: this.arrows.length,
    };
  }
}
