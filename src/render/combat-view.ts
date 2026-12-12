import { Scene } from "@babylonjs/core/scene";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ClayUnits, type ClayRig } from "../art/clay-units";
import { Sculpt, C } from "../art/clay";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
export class CombatView {
  private template: ClayUnits;
  private enemies: ClayRig[] = [];
  private friendlyBars: HealthBar[] = [];
  private enemyBars: HealthBar[] = [];
  private bars: HealthBars[];
  private arrow: Mesh;
  private arrows: {
    mesh: ReturnType<Mesh["createInstance"]>;
    from: Vector3;
    to: Vector3;
    time: number;
  }[] = [];
  private shots: number[] = [];
  private enemyShots: number[] = [];
  constructor(scene: Scene, shadows: ShadowGenerator) {
    this.template = new ClayUnits(scene, shadows, 0, true);
    this.bars = ["#6f9681", "#ae7562"].map(
      (color) => new HealthBars(scene, color),
    );
    const arrow = new Sculpt(scene);
    arrow.log(C.woodLight, [0, 0, -0.45], [0, 0, 0.4], 0.028);
    arrow.rock("#eee0ba", 0, 0, 0.45, 0.12, 0.08, 0.25);
    this.arrow = arrow.finish("flying arrow or bolt");
    this.arrow.setEnabled(false);
  }
  update(
    enemies: Float32Array,
    enemyInfo: Float32Array,
    buildings: Float32Array,
    combat: Float32Array,
    units: ClayRig[],
    time: number,
    dt: number,
    paused: boolean,
    ground: (x: number, z: number) => number,
    selected: Set<number>,
    garrison: Float32Array,
  ) {
    while (this.enemies.length < enemies.length / 8) {
      const id = this.enemies.length,
        r = this.template.create(id, enemyInfo[id * 3] || 0);
      for (const mesh of r.root.getChildMeshes())
        mesh.metadata = { enemyId: id };
      this.enemies.push(r);
      const b = this.bars[1].create("raider health");
      this.enemyBars.push(b);
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const kind = enemyInfo[i * 3] || 0;
      if (this.enemies[i].kind !== kind) {
        this.enemies[i].root.dispose();
        this.enemies[i] = this.template.create(i, kind);
        for (const mesh of this.enemies[i].root.getChildMeshes())
          mesh.metadata = { enemyId: i };
        this.enemyShots[i] = 0;
      }
      const r = this.enemies[i],
        at = i * 8,
        alive = at < enemies.length && enemies[at + 3] > 0;
      r.root.setEnabled(alive);
      this.enemyBars[i].setEnabled(alive);
      if (!alive) {
        this.enemyShots[i] = 0;
        continue;
      }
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
      bar.position.y += kind === 8 ? 4.9 : kind === 2 ? 3.5 : 2.6;
      bar.setFraction(enemies[at + 3] / enemies[at + 4]);
      if (
        kind === 3 &&
        enemies[at + 6] > 0 &&
        enemies[at + 6] !== this.enemyShots[i]
      ) {
        const unit = enemyInfo[i * 3 + 1],
          building = enemyInfo[i * 3 + 2];
        const to =
          unit >= 0
            ? units[unit]?.root.position.add(new Vector3(0, 1.3, 0))
            : building >= 0
              ? new Vector3(
                  buildings[building * 4 + 1],
                  ground(
                    buildings[building * 4 + 1],
                    buildings[building * 4 + 2],
                  ) + 2,
                  buildings[building * 4 + 2],
                )
              : null;
        if (to) this.fire(r.root.position.add(new Vector3(0, 1.5, 0)), to);
      }
      this.enemyShots[i] = enemies[at + 6];
    }
    while (this.friendlyBars.length < units.length) {
      const b = this.bars[0].create("unit health");
      this.friendlyBars.push(b);
    }
    for (let i = 0; i < this.friendlyBars.length; i++) {
      const at = i * 4,
        bar = this.friendlyBars[i],
        alive = i < units.length && combat[at] > 0;
      bar.setEnabled(
        alive &&
          garrison[i * 2 + 1] !== 1 &&
          (units[i].kind !== 1 || combat[at] < combat[at + 1]),
      );
      if (alive) {
        bar.position.copyFrom(units[i].root.position);
        bar.position.y += [2, 4, 6].includes(units[i].kind) ? 3.5 : 2.6;
        bar.setFraction(combat[at] / combat[at + 1]);
        bar.setEmphasis(selected.has(i));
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
      friendlyHealthBars: this.friendlyBars.map((bar) => bar.isEnabled()),
      friendlyBarGeometry: this.friendlyBars.map(inspectHealthBar),
      enemyBarGeometry: this.enemyBars.map(inspectHealthBar),
    };
  }
  fire(from: Vector3, to: Vector3) {
    if (this.arrows.length >= 64) return;
    const mesh = this.arrow.createInstance("tower arrow or bolt");
    mesh.isPickable = false;
    this.arrows.push({ mesh, from, to, time: 0 });
  }
}
