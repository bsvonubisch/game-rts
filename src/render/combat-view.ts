import type { AirEffects } from "./air-effects";
import type { VisibleAircraft } from "../art/workplaces";
import { Casualties, droneHeight } from "./casualties";
import { nearView } from "./visibility";
import { COAL_LOAD, MINE_CARGO, WORKPLACE_SIZE } from "../game/buildings";
import { bastionDeck } from "../art/gunpowder-buildings";
import { taskAt, enemySite, rivalRole } from "../game/rival";
import { Scene } from "@babylonjs/core/scene";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ClayUnits, type ClayRig } from "../art/clay-units";
import { Sculpt, C } from "../art/clay";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
const shoots = new Set([3, 9, 11, 15, 16, 19]);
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
  readonly enemyAir: VisibleAircraft[] = [];
  private friendlyAir: VisibleAircraft[] = [];
  private friendlyBars: HealthBar[] = [];
  private enemyBars: HealthBar[] = [];
  private bars: HealthBars[];
  private arrow: Mesh;
  private stone: Mesh;
  private rocket: Mesh;
  private tracer: Mesh;
  private swings = new Map<ClayRig, number>();
  private arrows: {
    mesh: ReturnType<Mesh["createInstance"]>;
    from: Vector3;
    to: Vector3;
    time: number;
    lob?: boolean;
    burst?: boolean;
    rocket?: boolean;
  }[] = [];
  readonly casualties: Casualties;
  enemyLoss(
    id: number,
    ground: (x: number, z: number) => number,
    impact = false,
  ) {
    const rig = this.enemies[id];
    if (!rig?.root.isEnabled()) return;
    if (enemySite(rig.kind)) {
      const { x, y, z } = rig.root.position;
      this.casualties.aftermath.collapse(
        rivalRole(rig.kind),
        x,
        y,
        z,
        rig.root.rotation.y,
      );
    } else this.casualties.add(rig, id, ground, impact, true);
  }
  private shots: number[] = [];
  private enemyShots: number[] = [];
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    private onWatchFire: (x: number, z: number) => void,
  ) {
    this.casualties = new Casualties(scene);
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
    const bolt = new Sculpt(scene);
    bolt.log("#f4e3ba", [0, 0, -0.51], [0, 0, 0.45], 0.14);
    bolt.ball("#ef6439", 0, 0, 0.46, 0.3, 0.3, 0.45);
    bolt.ball("#ffbc3d", 0, 0, -0.9, 0.29, 0.29, 1.17);
    bolt.ball("#fff4d5", 0, 0, -0.65, 0.36, 0.36, 0.55);
    this.rocket = bolt.finish("Rocket volley");
    this.rocket.setEnabled(false);
    const streak = new Sculpt(scene);
    streak.box("#ffe3a1", 0, 0, 0, 0.083, 0.083, 0.86);
    this.tracer = streak.finish("Infantry burst");
    this.tracer.setEnabled(false);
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
    transport: Int32Array,
    age: number,
    wideView: boolean,
    flights: AirEffects,
  ) {
    if (!paused) this.casualties.update(dt);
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
    this.enemyAir.length = this.friendlyAir.length = 0;
    flights.appendInterceptions(this.friendlyAir, this.enemyAir);
    for (const [i, unit] of units.entries()) {
      if (unit.rotors && combat[4 * i] > 0)
        this.friendlyAir.push({ root: unit.root, hp: combat[4 * i] });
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
      const row = taskAt(i),
        phase = rival[row],
        stationed = kind === 3 && phase === 14 && rival[row + 2] === 4;
      const x = enemies[at],
        z = enemies[at + 1];
      let y = r.rotors
        ? droneHeight(x, z, buildings, enemyInfo[i * 3 + 2], 4, 1, ground, true)
        : ground(x, z);
      if (stationed) {
        const base = rival[row + 3] * 8;
        if (enemies[base + 3] > 0) y = ground(enemies[base], enemies[base + 1]);
        y += theirAge >= 4 ? bastionDeck(false) : 4.035;
      }
      if (!r.root.position.equalsToFloats(x, y, z))
        r.root.position.set(x, y, z);
      if (r.rotors) this.enemyAir.push({ root: r.root, hp: enemies[at + 3] });
      // Include a full projectile range so shots entering view are preserved.
      const visible = nearView(this.scene, r.root.position, 32);
      r.root.setEnabled(visible);
      if (!visible) {
        this.enemyBars[i].setEnabled(false);
        this.enemyShots[i] = enemies[at + 6];
        continue;
      }
      this.enemyBars[i].setEnabled(
        !stationed &&
          (!(enemySite(kind) || kind === 1 || kind === 5) ||
            enemies[at + 3] < enemies[at + 4]),
      );

      if (r.root.rotation.y !== enemies[at + 2])
        r.root.rotation.y = enemies[at + 2];
      if (enemySite(kind)) {
        const scale = phase === 6 ? 0.12 + 0.88 * rival[row + 3] : 1;
        if (r.root.scaling.y !== scale) r.root.scaling.y = scale;
      }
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
        if (!paused && phase !== 6) {
          r.workplace.animate?.(time);
          if (r.workplace.track?.(time, r.root, this.friendlyAir))
            this.onWatchFire(r.root.position.x, r.root.position.z);
        }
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
        wideView,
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
        (kind === 3 ||
          kind === 9 ||
          (kind === 7 && theirAge >= 3) ||
          (kind === 0 && theirAge >= 6)) &&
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
            (kind === 3 || kind === 0) && theirAge >= 6,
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
        (shoots.has(units[i].kind) || (age >= 6 && units[i].kind === 4)) &&
        combat[at + 3] > 0 &&
        combat[at + 3] !== this.shots[i]
      ) {
        const lob = units[i].kind === 9;
        const cannon =
          units[i].kind === 11 || units[i].kind === 16 || units[i].kind === 19;
        const volley = units[i].kind === 11 && age >= 6;
        if (!volley && (lob || cannon)) this.swings.set(units[i], 0);
        const target = combat[at + 2],
          to = this.enemies[target]?.root.isEnabled()
            ? this.enemies[target].root.position
            : volley && enemies[target * 8 + 3] === 0 && this.enemies[target]
              ? this.enemies[target].root.position
              : null;
        if (to && volley) {
          // This short visual volley represents one simulation hit.
          for (let j = 0; j < 3 && this.arrows.length < 64; j++) {
            const offset = new Vector3((j - 1) * 0.63, 2.6, 0);
            const mesh = this.rocket.createInstance("Rocket");
            mesh.isPickable = false;
            mesh.setEnabled(false);
            this.arrows.push({
              mesh,
              from: units[i].root.position.add(offset),
              to: to.add(new Vector3(0, 1.5, 0)),
              time: -0.105 * j,
              rocket: true,
            });
          }
        } else if (to) {
          const burst =
            age >= 6 && (units[i].kind === 3 || units[i].kind === 4);
          const mesh =
            this.arrows.length < 64
              ? (burst
                  ? this.tracer
                  : lob || age >= 4
                    ? this.stone
                    : this.arrow
                ).createInstance("projectile")
              : null;
          if (mesh) {
            mesh.isPickable = false;
            if (!lob && !burst && age >= 4)
              mesh.scaling.setAll(cannon ? 0.79 : 0.3);
            this.arrows.push({
              mesh,
              lob,
              burst,
              from: (transport[i * 2 + 1] === 1
                ? units[transport[i * 2]].root.position
                : units[i].root.position
              ).add(
                new Vector3(
                  0,
                  transport[i * 2 + 1] === 1 ? 2.15 : lob ? 4.85 : 1.5,
                  0,
                ),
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
        if (a.time < 0) continue;
        if (a.rocket) a.mesh.setEnabled(true);
        const t = Math.min(
          1,
          a.time / (a.rocket ? 0.69 : a.burst ? 0.14 : a.lob ? 0.84 : 0.35),
        );
        a.mesh.position.copyFrom(Vector3.Lerp(a.from, a.to, t));
        if (a.rocket) {
          a.mesh.position.y += t * (1 - t) * 23;
          const tangent = a.to.subtract(a.from);
          tangent.y += 23 * (1 - 2 * t);
          a.mesh.lookAt(a.mesh.position.add(tangent));
        } else {
          if (!a.burst)
            a.mesh.position.y += Math.sin(t * Math.PI) * (a.lob ? 4 : 0.5);
          a.mesh.lookAt(a.to);
        }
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
      rockets: this.arrows.filter((a) => a.rocket).length,
      falling: this.casualties.count,
      droneBursts: this.casualties.bursts.inspect(),
      vehicleBursts: this.casualties.bursts.inspect(true),
      aftermath: this.casualties.aftermath.inspect(),
      friendlyHealthBars: this.friendlyBars.map((bar) => bar.isEnabled()),
      friendlyBarGeometry: this.friendlyBars.map(inspectHealthBar),
      enemyBarGeometry: this.enemyBars.map(inspectHealthBar),
    };
  }
  private fire(
    from: Vector3,
    to: Vector3,
    age: number,
    siege: boolean,
    burst: boolean,
  ) {
    if (this.arrows.length >= 64) return;
    const mesh = (
      burst ? this.tracer : age >= 4 || siege ? this.stone : this.arrow
    ).createInstance("rival projectile");
    if (!burst && age >= 4) mesh.scaling.setAll(siege ? 0.79 : 0.3);
    mesh.isPickable = false;
    this.arrows.push({
      mesh,
      from,
      to,
      time: 0,
      burst,
      lob: siege && age === 3,
    });
  }
}
