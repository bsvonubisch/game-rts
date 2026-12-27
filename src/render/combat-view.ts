import type { Observation, Scouting } from "../game/scouting";
import { mapColors } from "../game/colors";
import type { AirEffects } from "./air-effects";
import type { VisibleAircraft } from "../art/workplaces";
import { aircraftHeight } from "./altitude";
import { Casualties, droneHeight } from "./casualties";
import { airborne } from "../game/roster";
import { nearView } from "./visibility";
import { COAL_LOAD, MINE_CARGO, WORKPLACE_SIZE } from "../game/buildings";
import { bastionDeck } from "../art/gunpowder-buildings";
import { taskAt, enemySite, rivalRole, rivalUnit } from "../game/rival";
import { Scene } from "@babylonjs/core/scene";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ClayUnits, type ClayRig } from "../art/clay-units";
import { Projectiles } from "./projectiles";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
const ranged = new Set([3, 9, 11, 15, 16, 19, 20, 22]);
function shoots(role: number, age: number) {
  return ranged.has(role) || (role === 4 && age >= 6);
}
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
  private rigTeams: number[] = [];
  private work = new Float32Array(WORKPLACE_SIZE);
  private rivalModels = new Map<number, ClayUnits>();
  private enemies: ClayRig[] = [];
  readonly enemyAir: VisibleAircraft[] = [];
  private friendlyAir: VisibleAircraft[] = [];
  private friendlyBars: HealthBar[] = [];
  private enemyBars: HealthBar[] = [];
  private bars: HealthBars[];
  readonly projectiles: Projectiles;
  private readonly pendingShots: number[] = [];
  private swings = new Map<ClayRig, number>();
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
    this.bars = (window.firstDawnPeer ? mapColors : ["#6f9681", "#ae7562"]).map(
      (color) => new HealthBars(scene, color),
    );
    this.projectiles = new Projectiles(scene);
  }
  private readonly probe = new Vector3();
  // Both armies fire by their current unit role. Enemy IDs may encode a
  // compact AI type or a copy of the other player's full roster.
  private fire(
    rig: ClayRig,
    role: number,
    age: number,
    to: Vector3 | null | undefined,
    carrier?: ClayRig,
  ) {
    if (role === 16 && age >= 6) {
      if (to) this.projectiles.tank(rig.root.position, to);
      return;
    }
    if (role === 11 && age >= 6) {
      if (to)
        for (let j = 0; j < 3; j++)
          this.projectiles.add(
            "rocket",
            rig.root.position.add(new Vector3((j - 1) * 0.63, 2.6, 0)),
            to,
            j * 0.105,
          );
      return;
    }
    if (role === 9 || role === 11 || role === 16) this.swings.set(rig, 0);
    if (!to) return;
    if (role === 20) {
      this.projectiles.add(
        "bomb",
        rig.root.position.add(new Vector3(0, -0.45, 0)),
        to,
      );
      return;
    }
    const height = carrier ? 2.45 : role === 9 ? 4.85 : role === 19 ? 1.9 : 1.5;
    const from = (carrier ?? rig).root.position.add(new Vector3(0, height, 0));
    const style =
      role === 11 || role === 16
        ? age >= 5
          ? "shell"
          : "ball"
        : role === 19 || role === 22
          ? "rpg"
          : role === 9
            ? "lob"
            : age >= 6
              ? "tracer"
              : age >= 4
                ? "shot"
                : "arrow";
    this.projectiles.add(style, from, to);
  }
  private enemyImpact(target: number, enemies: Float32Array) {
    const hit = this.enemies[target];
    // A finishing hit can arrive with a dead target in the same snapshot.
    // Keep its last visible position. Hidden rivals have negative health.
    if (!hit || (!hit.root.isEnabled() && enemies[target * 8 + 3] !== 0))
      return null;
    return hit.root.position.add(
      new Vector3(0, enemySite(hit.kind) ? 2.4 : 1.3, 0),
    );
  }
  private ghosts = new Map<Observation, ClayRig>();
  private models(key: number) {
    let template = this.rivalModels.get(key);
    if (!template) {
      template = new ClayUnits(
        this.scene,
        this.shadows,
        key >> 2,
        true,
        key & 3,
      );
      this.rivalModels.set(key, template);
    }
    return template;
  }
  // Last sightings are inert scenery. Never put them in the target list
  // or give them a health bar, live work animations or picking metadata.
  private showMemory(
    scouting: Scouting,
    ground: (x: number, z: number) => number,
  ) {
    const memory = scouting.remembered;
    for (const [site, rig] of this.ghosts) {
      if (memory.has(site)) continue;
      rig.root.dispose();
      this.ghosts.delete(site);
    }
    for (const site of memory) {
      let rig = this.ghosts.get(site);
      this.probe.set(site.x, ground(site.x, site.z), site.z);
      if (!nearView(this.scene, this.probe, 32)) {
        rig?.root.setEnabled(false);
        continue;
      }
      const wall =
        site.role === 10 || site.role === 29
          ? scouting.lineAt(site.x, site.z)
          : undefined;
      if (!rig || rig.wallKey !== wall?.key) {
        rig?.root.dispose();
        rig = this.models(site.sideAge).create(-1, site.kind, wall);
        this.ghosts.set(site, rig);
        for (const m of rig.root.getChildMeshes()) {
          m.isPickable = false;
          m.metadata = null;
        }
        rig.root.rotation.y = site.rotation;
        rig.root.scaling.y = 0.12 + 0.88 * site.progress;
      }
      rig.root.position.copyFrom(this.probe);
      rig.root.setEnabled(true);
    }
  }
  update(
    enemies: Float32Array,
    enemyInfo: Float32Array,
    sides: Uint8Array,
    rival: Float32Array,
    scouting: Scouting,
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
    this.showMemory(scouting, ground);
    if (!paused) this.casualties.update(dt);
    this.enemyAir.length = this.friendlyAir.length = 0;
    flights.appendInterceptions(this.friendlyAir, this.enemyAir);
    for (const [i, unit] of units.entries()) {
      if (unit.rotors && combat[4 * i] > 0)
        this.friendlyAir.push({ root: unit.root, hp: combat[4 * i] });
    }
    this.pendingShots.length = 0;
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
      const key = sides[i],
        theirAge = key >> 2;
      const x = enemies[at],
        z = enemies[at + 1];
      // Radar can uncover three entire towns. Defer distant models until
      // their shots or shadows could enter view. Aircraft still feed AA.
      this.probe.set(x, 0, z);
      if (
        !nearView(this.scene, this.probe, 48) &&
        (enemySite(kind) || !airborne(rivalUnit(kind, theirAge)))
      ) {
        this.enemies[i]?.root.setEnabled(false);
        this.enemyBars[i]?.setEnabled(false);
        this.enemyShots[i] = enemies[at + 6];
        continue;
      }
      const template = this.models(key);
      const structure = rivalRole(kind);
      const wall =
        structure === 10 || structure === 29
          ? scouting.lineAt(x, z)
          : undefined;
      if (
        this.enemies[i]?.kind !== kind ||
        this.rigTeams[i] !== key ||
        this.enemies[i].wallKey !== wall?.key
      ) {
        this.rigTeams[i] = key;
        this.enemies[i]?.root.dispose();
        this.enemies[i] = template.create(i, kind, wall);
        for (const mesh of this.enemies[i].root.getChildMeshes())
          mesh.metadata = { enemyId: i };
        this.enemyBars[i] ??= this.bars[1].create();
      }
      if (this.enemyShots[i] === -1) this.enemyShots[i] = enemies[at + 6];
      const r = this.enemies[i];
      const row = taskAt(i),
        phase = rival[row],
        stationed = phase === 14 && rival[row + 2] === 4;
      const lift = rival[row + 2];
      let y = r.aircraft
        ? aircraftHeight(x, z, kind === 84, lift, ground)
        : r.rotors
          ? droneHeight(
              x,
              z,
              buildings,
              enemyInfo[i * 3 + 2],
              4,
              1,
              ground,
              true,
            )
          : ground(x, z);
      if (stationed) {
        const base = rival[row + 3] * 8;
        if (enemies[base + 3] > 0) y = ground(enemies[base], enemies[base + 1]);
        y += theirAge >= 4 ? bastionDeck(false) : 4.035;
      }
      if (!r.root.position.equalsToFloats(x, y, z))
        r.root.position.set(x, y, z);
      if (r.aircraft ? lift > 0 : r.rotors)
        this.enemyAir.push({ root: r.root, hp: enemies[at + 3] });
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
      template.animate(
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
      const role = enemySite(kind) ? -1 : rivalUnit(kind, theirAge);
      const bar = this.enemyBars[i];
      bar.position.copyFrom(r.root.position);
      bar.position.y +=
        role < 0
          ? (kind === 12 || kind === 15 ? (theirAge === 4 ? 11 : 8) : 6.6) *
            r.root.scaling.y
          : healthBarHeight(role);
      bar.setFraction(enemies[at + 3] / enemies[at + 4]);
      if (
        shoots(role, theirAge) &&
        enemies[at + 6] > 0 &&
        enemies[at + 6] !== this.enemyShots[i]
      )
        this.pendingShots.push(i);
      this.enemyShots[i] = enemies[at + 6];
    }
    // A rival can shoot another rival whose ID comes later. Resolve shots
    // after all target positions and fog visibility are current.
    for (const i of this.pendingShots) {
      const r = this.enemies[i],
        theirAge = sides[i] >> 2;
      const unit = enemyInfo[i * 3 + 1],
        building = enemyInfo[i * 3 + 2];
      const to =
        unit <= -2
          ? this.enemyImpact(-unit - 2, enemies)
          : unit >= 0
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
      this.fire(r, rivalUnit(r.kind, theirAge), theirAge, to);
    }
    while (this.friendlyBars.length < units.length) {
      const b = this.bars[0].create();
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
        shoots(units[i].kind, age) &&
        combat[at + 3] > 0 &&
        combat[at + 3] !== this.shots[i]
      ) {
        const to = this.enemyImpact(combat[at + 2], enemies);
        const carrier =
          transport[i * 2 + 1] === 1 ? units[transport[i * 2]] : undefined;
        this.fire(units[i], units[i].kind, age, to, carrier);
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
    if (!paused) this.projectiles.update(dt, wideView);
  }
  // The bar keeps this vector and updates it with the unit every render.
  // Badges can follow it even between throttled UI updates.
  healthAnchor(id: number) {
    return this.friendlyBars[id].position;
  }
  inspect() {
    return {
      created: this.enemies.filter(Boolean).length,
      alive: this.enemies.filter((e) => e.root.isEnabled()).length,
      workerPoses: this.enemies.map((e) =>
        e.kind === 1 && e.root.isEnabled()
          ? {
              arm: e.arms[1]?.rotation.x,
              torso: e.torso.rotation.x,
              wood: e.wood?.isEnabled(),
              stone: e.stone?.isEnabled(),
            }
          : null,
      ),
      ...this.projectiles.inspect(),
      falling: this.casualties.count,
      droneBursts: this.casualties.bursts.inspect(),
      vehicleBursts: this.casualties.bursts.inspect(true),
      aftermath: this.casualties.aftermath.inspect(),
      friendlyHealthBars: this.friendlyBars.map((bar) => bar.isEnabled()),
      friendlyBarGeometry: this.friendlyBars.map(inspectHealthBar),
      enemyBarGeometry: this.enemyBars.map(inspectHealthBar),
    };
  }
}
