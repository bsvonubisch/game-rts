import { nearView } from "./visibility";
import { COAL_LOAD, MINE_CARGO, WORKPLACE_SIZE } from "../game/buildings";
import { bastionDeck } from "../art/gunpowder-buildings";
import { taskAt, enemySite } from "../game/rival";
import { Scene } from "@babylonjs/core/scene";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ClayUnits, type ClayRig } from "../art/clay-units";
import { Sculpt, C } from "../art/clay";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
const shoots = new Set([3, 9, 11, 15, 16]);
function healthBarHeight(kind: number) {
  return kind === 9
    ? 5.5
    : kind === 8
      ? 4.25
      : [2, 4, 6, 13, 14, 15, 16, 17].includes(kind)
        ? 3.5
        : 2.6;
}
export class CombatView {
  private template: ClayUnits;
  private work = new Float32Array(WORKPLACE_SIZE);
  private rivalModels = new Map<number, ClayUnits>();
  private enemies: ClayRig[] = [];
  private friendlyBars: HealthBar[] = [];
  private enemyBars: HealthBar[] = [];
  private bars: HealthBars[];
  private arrow: Mesh;
  private stone: Mesh;
  private swings = new Map<ClayRig, number>();
  private arrows: {
    mesh: ReturnType<Mesh["createInstance"]>;
    from: Vector3;
    to: Vector3;
    time: number;
    lob?: boolean;
  }[] = [];
  private shots: number[] = [];
  private enemyShots: number[] = [];
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    this.template = new ClayUnits(scene, shadows, 0, true);
    this.rivalModels.set(0, this.template);
    this.bars = ["#6f9681", "#ae7562"].map(
      (color) => new HealthBars(scene, color),
    );
    const arrow = new Sculpt(scene);
    arrow.log(C.woodLight, [0, 0, -0.45], [0, 0, 0.4], 0.028);
    arrow.rock("#eee0ba", 0, 0, 0.45, 0.12, 0.08, 0.25);
    this.arrow = arrow.finish("flying arrow or bolt");
    this.arrow.setEnabled(false);
    const shot = new Sculpt(scene);
    shot.rock("#716960", 0, 0, 0, 0.68, 0.71, 0.65, 4);
    this.stone = shot.finish("Stone in flight");
    this.stone.setEnabled(false);
  }
  update(
    enemies: Float32Array,
    enemyInfo: Float32Array,
    rival: Float32Array,
    buildings: Float32Array,
    combat: Float32Array,
    units: ClayRig[],
    time: number,
    dt: number,
    paused: boolean,
    ground: (x: number, z: number) => number,
    selected: Set<number>,
    garrison: Float32Array,
    age: number,
  ) {
    const theirAge = rival[rival.length - 1] || 0;
    if (theirAge !== this.template.age) {
      this.template =
        this.rivalModels.get(theirAge) ??
        new ClayUnits(this.scene, this.shadows, theirAge, true);
      this.rivalModels.set(theirAge, this.template);
      for (const rig of this.enemies) rig?.root.dispose();
      this.enemies.length = 0;
      for (const b of this.enemyBars) b?.setEnabled(false);
    }
    // Do not create models or health bars for an entire unseen city.
    // Leave sparse slots so a rediscovered unit keeps its simulation ID.
    for (
      let i = 0, n = Math.max(this.enemies.length, enemies.length / 8);
      i < n;
      i++
    ) {
      const at = i * 8;
      if (at >= enemies.length || enemies[at + 3] <= 0) {
        this.enemies[i]?.root.setEnabled(false);
        this.enemyBars[i]?.setEnabled(false);
        this.enemyShots[i] = -1;
        continue;
      }
      const kind = enemyInfo[i * 3] || 0;
      if (this.enemies[i]?.kind !== kind) {
        this.enemies[i]?.root.dispose();
        this.enemies[i] = this.template.create(i, kind);
        for (const mesh of this.enemies[i].root.getChildMeshes())
          mesh.metadata = { enemyId: i };
        this.enemyBars[i] ??= this.bars[1].create("raider health");
      }
      if (this.enemyShots[i] === -1) this.enemyShots[i] = enemies[at + 6];
      const r = this.enemies[i];
      r.root.position.set(
        enemies[at],
        ground(enemies[at], enemies[at + 1]),
        enemies[at + 1],
      );
      // Include a full projectile range so shots entering view are preserved.
      const visible = nearView(this.scene, r.root.position, 32);
      r.root.setEnabled(visible);
      if (!visible) {
        this.enemyBars[i].setEnabled(false);
        this.enemyShots[i] = enemies[at + 6];
        continue;
      }
      const row = taskAt(i),
        phase = rival[row],
        stationed = kind === 3 && phase === 14 && rival[row + 2] === 4;
      this.enemyBars[i].setEnabled(
        !stationed &&
          (!(enemySite(kind) || kind === 1 || kind === 5) ||
            enemies[at + 3] < enemies[at + 4]),
      );

      if (stationed) {
        const base = rival[row + 3] * 8;
        r.root.position.y =
          (enemies[base + 3] > 0
            ? ground(enemies[base], enemies[base + 1])
            : ground(enemies[at], enemies[at + 1])) +
          (theirAge >= 4 ? bastionDeck(false) : 4.035);
      }
      r.root.rotation.y = enemies[at + 2];
      if (enemySite(kind))
        r.root.scaling.y = phase === 6 ? 0.12 + 0.88 * rival[row + 3] : 1;
      if (r.workplace) {
        // The rival shares one activity row per site. Use the leading
        // worker's progress to drive the hoist or active nursery beds.
        for (let slot = 0; slot < 4; slot++) {
          const active = phase === 27 && slot < rival[row + 1];
          this.work[1 + 2 * slot] = active ? slot : -1;
          this.work[2 + 2 * slot] = active ? rival[row + 3] : 0;
        }
        this.work[9] = rival[row + 2];
        r.workplace.update(this.work, 0);
      }
      const cargo = rival[row + 2];
      this.template.animate(
        r,
        time,
        i,
        enemies[at + 5] > 0,
        enemies[at + 7] ? 7 : phase === 22 ? 3 : phase,
        rival[row + 1],
        cargo >= 6 ? MINE_CARGO + cargo - 6 : cargo === 5 ? COAL_LOAD : cargo,
        paused,
      );
      const bar = this.enemyBars[i];
      bar.position.copyFrom(r.root.position);
      bar.position.y += enemySite(kind)
        ? (kind === 12 || kind === 15 ? (theirAge === 4 ? 11 : 8) : 6.6) *
          r.root.scaling.y
        : kind === 2
          ? 3.5
          : 2.6;
      bar.setFraction(enemies[at + 3] / enemies[at + 4]);
      if (
        (kind === 3 || kind === 9 || (kind === 7 && theirAge >= 3)) &&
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
        if (to) {
          if (kind === 7) this.swings.set(r, 0);
          this.fire(
            r.root.position.add(new Vector3(0, 1.5, 0)),
            to,
            theirAge,
            kind === 7,
          );
        }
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
          units[i].root.isEnabled() &&
          garrison[i * 2 + 1] !== 1 &&
          (units[i].kind !== 1 || combat[at] < combat[at + 1]),
      );
      if (alive) {
        const p = units[i].root.position;
        bar.position.set(p.x, p.y + healthBarHeight(units[i].kind), p.z);
        bar.setFraction(combat[at] / combat[at + 1]);
        bar.setEmphasis(selected.has(i));
      }
      if (
        i < units.length &&
        shoots.has(units[i].kind) &&
        combat[at + 3] > 0 &&
        combat[at + 3] !== this.shots[i]
      ) {
        const lob = units[i].kind === 9;
        const cannon = units[i].kind === 11 || units[i].kind === 16;
        if (lob || cannon) this.swings.set(units[i], 0);
        const target = combat[at + 2],
          to = this.enemies[target]?.root.isEnabled()
            ? this.enemies[target].root.position
            : null;
        if (to) {
          const mesh =
            this.arrows.length < 64
              ? (lob || age >= 4 ? this.stone : this.arrow).createInstance(
                  "projectile",
                )
              : null;
          if (mesh) {
            mesh.isPickable = false;
            if (!lob && age >= 4) mesh.scaling.setAll(cannon ? 0.79 : 0.3);
            this.arrows.push({
              mesh,
              lob,
              from: units[i].root.position.add(
                new Vector3(0, lob ? 4.85 : 1.5, 0),
              ),
              to: to.add(new Vector3(0, 1.3, 0)),
              time: 0,
            });
          }
        }
      }
      this.shots[i] = combat[at + 3] || 0;
    }
    if (!paused)
      for (const [rig, elapsed] of this.swings) {
        const t = Math.min(1, elapsed + dt);
        if (rig.operator) {
          rig.operator.reaction = Math.sin(Math.PI * Math.sqrt(t));
          rig.torso.position.z = -0.31 * rig.operator.reaction;
        } else rig.torso.rotation.x = 1.48 * Math.sin(Math.PI * Math.sqrt(t));
        if (t >= 1) this.swings.delete(rig);
        else this.swings.set(rig, t);
      }
    if (!paused)
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const a = this.arrows[i];
        a.time += dt;
        const t = Math.min(1, a.time / (a.lob ? 0.84 : 0.35));
        a.mesh.position.copyFrom(Vector3.Lerp(a.from, a.to, t));
        a.mesh.position.y += Math.sin(t * Math.PI) * (a.lob ? 4 : 0.5);
        a.mesh.lookAt(a.to);
        if (t === 1) {
          a.mesh.dispose();
          this.arrows.splice(i, 1);
        }
      }
  }
  // The bar keeps this vector and updates it with the unit every render.
  // Badges can follow it even between throttled UI updates.
  healthAnchor(id: number) {
    return this.friendlyBars[id].position;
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
  private fire(from: Vector3, to: Vector3, age: number, siege: boolean) {
    if (this.arrows.length >= 64) return;
    const mesh = (age >= 4 || siege ? this.stone : this.arrow).createInstance(
      "rival projectile",
    );
    if (age >= 4) mesh.scaling.setAll(siege ? 0.79 : 0.3);
    mesh.isPickable = false;
    this.arrows.push({ mesh, from, to, time: 0, lob: siege && age === 3 });
  }
}
