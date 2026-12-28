import { aircraftMix, flightMix, type AircraftMix } from "./aircraft";
import type { Cue, Clip, Channel } from "./mixer";
import { WORKPLACE_SIZE } from "../game/buildings";
import { airborne } from "../game/roster";
import { rivalUnit, enemySite, taskAt } from "../game/rival";
import { field } from "../world/river";
import { resources } from "../world/world";

type Snapshot = {
  navy?: Float32Array;
  tick: number;
  age: number;
  state: Float32Array;
  details: Float32Array;
  combat: Float32Array;
  enemies: Float32Array;
  enemyInfo: Float32Array;
  sides: Uint8Array;
  rival: Float32Array;
  healing: Uint8Array;
  buildings: Float32Array;
  health: Float32Array;
  battle: Float32Array;
  rivalStrikeTarget: number;
  remaining: Float32Array;
  rotations: Float32Array;
  workplaces: Float32Array;
  rail: Float32Array;
  research: number[];
};
type Camera = {
  target: { x: number; z: number };
  alpha: number;
  radius: number;
};
type Roads = { strength: (x: number, z: number) => number };
type Output = {
  play: (cue: Cue) => void;
  flight: (side: number, left: number, volume: number, pan: number) => void;
  engine: (volume: number, pan: number, rate: number) => void;
  aircraft: (mixes: AircraftMix[]) => void;
  water: (near: number, pan: number) => void;
  pause: (paused: boolean) => void;
};
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
export function spatial(camera: Camera, x: number, z: number, range = 1) {
  const dx = x - camera.target.x,
    dz = z - camera.target.z;
  const reach = Math.min(43, 15 + camera.radius * 0.4) * range;
  const distance = Math.hypot(dx, dz);
  const volume =
    Math.max(0, 1 - distance / reach) ** 1.55 * Math.min(1, 60 / camera.radius);
  const pan =
    clamp(
      (-Math.sin(camera.alpha) * dx + Math.cos(camera.alpha) * dz) /
        (reach * 0.72),
    ) * 0.8;
  return { volume, pan };
}
function vehicle(kind: number, age: number) {
  return (
    kind === 14 ||
    kind === 15 ||
    kind === 13 ||
    kind === 16 ||
    kind === 7 ||
    kind === 9 ||
    kind === 11 ||
    (age >= 6 && (kind === 17 || kind === 2 || kind === 8))
  );
}
function mounted(kind: number, age: number) {
  return age < 6 && (kind === 2 || kind === 8 || kind === 17);
}
function crossing(s: Snapshot, x: number, z: number) {
  if (field.kind !== "river") return false;
  for (let i = 0; i < s.buildings.length; i += 4) {
    if (s.buildings[i] !== 3 || s.buildings[i + 3] < 1) continue;
    const span = s.workplaces[(i / 4) * WORKPLACE_SIZE + 9] || 12,
      a = s.rotations[i / 4],
      dx = x - s.buildings[i + 1],
      dz = z - s.buildings[i + 2];
    if (
      Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < span / 2 + 0.2 &&
      Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 2.75
    )
      return true;
  }
  return false;
}
type Result = {
  type: string;
  accepted?: number;
  task?: number;
  node?: number;
  result?: number;
  id?: number;
  cancel?: boolean;
};
// Compare successive snapshots locally. No sound decisions or timers run in
// the authoritative simulation, and an entire crowd shares one audible rhythm.
export class GameSounds {
  private previous?: Snapshot;
  private next = new Map<string, number>();
  private selection = "";
  private variant = 0;
  private motors = { weight: 0, volume: 0, pan: 0, rate: 0 };
  private aircraft: AircraftMix[] = [];
  private nearby = new Map<string, { cue: Cue; ms: number }>();
  private camera!: Camera;
  private roads!: Roads;
  constructor(private output: Output) {}
  private emit(cue: Cue, key: string, ms: number) {
    const now = performance.now();
    if (now < (this.next.get(key) ?? 0)) return;
    this.next.set(key, now + ms);
    this.output.play(cue);
  }
  command(clip: Clip, volume = 0.72, rate = 1) {
    this.emit({ clip, channel: "commands", volume, rate }, "cmd:" + clip, 85);
  }
  select(ids: ReadonlySet<number>, kind: number, building: string | null) {
    const key = building || Array.from(ids).join(",");
    if (key === this.selection) return;
    this.selection = key;
    if (!key) return;
    if (building) this.command("knock", 0.9, 0.8);
    else if ((this.previous?.age ?? 0) >= 6 && kind !== 1)
      this.command("click", 0.67, 0.84);
    else if (mounted(kind, this.previous?.age ?? 0))
      this.command("neigh", 0.63);
    else if (kind === 1 || kind === 6) this.command("bag", 0.66, 1.3);
    else if (kind === 3)
      this.command((this.previous?.age ?? 0) >= 4 ? "metal" : "bow", 0.45);
    else if (kind === 5) this.command("glass", 0.57);
    else this.command("metal", 0.56, 1.16);
  }
  result(m: Result) {
    switch (m.type) {
      case "orders":
        this.command(
          m.accepted ? "grass" : "knock",
          0.85,
          m.accepted ? 1.32 : 0.55,
        );
        break;
      case "rallyResult":
        this.command(m.accepted ? "paper" : "knock");
        break;
      case "devResult":
        if (m.task === undefined) break;
        this.command(
          !m.accepted
            ? "knock"
            : m.task === 0 || m.task === 4
              ? "hammer"
              : m.task === 1
                ? "bush"
                : "chip",
        );
        break;
      case "builders":
        this.command(m.accepted ? "hammer" : "knock");
        break;
      case "gathered":
        this.command(
          !m.accepted
            ? "knock"
            : resources[m.node ?? -1]?.kind === "tree"
              ? "bush"
              : "chip",
        );
        break;
      case "trainingResult":
        this.command(
          (m.result ?? 0) > 0 ? "coin" : "knock",
          0.82,
          m.cancel ? 0.72 : 1.04,
        );
        break;
      case "built":
        this.command((m.id ?? -1) >= 0 ? "hammer" : "knock", 0.9, 0.78);
        break;
      case "relocated":
        this.command(m.result === 1 ? "gravel" : "knock");
        break;
      case "ageResult":
        this.command((m.result ?? 0) > 0 ? "paper" : "knock");
        break;
      case "demolished":
        if (m.result !== 1) this.command("knock", 0.72, 0.6);
        break;
    }
  }
  private local(
    clip: Clip,
    x: number,
    z: number,
    key: string,
    ms: number,
    volume = 1,
    channel: Channel = "village",
  ) {
    if (performance.now() < (this.next.get(key) ?? 0)) return;
    const space = spatial(this.camera, x, z);
    if (space.volume * volume < 0.035) return;
    // Let the nearest source win instead of always hearing the oldest unit.
    const level = volume * space.volume;
    if (level <= (this.nearby.get(key)?.cue.volume ?? 0)) return;
    this.nearby.set(key, {
      cue: { clip, channel, pan: space.pan, volume: level },
      ms,
    });
  }
  // Match the visible burst on either side. Use the same nearest-source
  // mixer as ground combat so a cluster of towers shares one sound.
  readonly watchFire = (x: number, z: number) => {
    this.local("musket", x, z, "watch", 82, 0.96, "combat");
    this.local("metal", x, z, "watchRattle", 260, 0.54, "combat");
  };
  readonly skyBurst = (x: number, z: number) => {
    this.local("cannon", x, z, "skyBurst", 180, 0.95, "combat");
  };
  private droneBurst(x: number, z: number) {
    this.local("cannon", x, z, "airImpact", 150, 0.82, "combat");
  }
  private work(x: number, z: number, phase: number, cargo: number) {
    if (phase === 3) {
      const wood = cargo === 0;
      const clip = wood
        ? this.variant % 2
          ? "chop"
          : "chop2"
        : cargo === 1
          ? "chip"
          : "metal";
      this.local(clip, x, z, wood ? "wood" : "mining", wood ? 530 : 470, 0.72);
    } else if (phase === 6 || phase === 9)
      this.local("hammer", x, z, "hammer", 390, 0.79);
  }
  private workplace(
    s: Snapshot,
    prev: Snapshot,
    id: number,
    site: number,
    x: number,
    z: number,
  ) {
    const kind = s.buildings[site * 4];
    // Idle refiners and traders have the same unit phase as active ones.
    // The individual worker's progress tells us when a batch is running.
    if (kind === 16 || kind === 17 || kind === 18) {
      for (let slot = 0; slot < 3; slot++) {
        const at = site * WORKPLACE_SIZE + 1 + 2 * slot;
        if (s.workplaces[at] !== id) continue;
        const now = s.workplaces[at + 1],
          before = prev.workplaces[at + 1];
        if (kind === 16) {
          if (now < before && prev.workplaces[at] === id)
            this.local("coin", x, z, "trade", 700, 0.64);
        } else if (now > before) {
          if (kind === 18) this.local("metal", x, z, "smelter", 1020, 0.52);
          else this.local("gravel", x, z, "mill", 1250, 0.62);
        }
        break;
      }
    } else if (kind === 14) this.local("boards", x, z, "sawmill", 910, 0.54);
    else if (kind === 8 || kind === 23)
      this.local("chip", x, z, "mining", 510, 0.68);
    else if (kind === 7) this.work(x, z, 3, 0);
    // Depots play their cues on the actual train.
  }
  private railway(s: Snapshot, prev: Snapshot) {
    // Engine pose, load count and wagon pose. Paused and waiting trains are quiet.
    if (s.rail.length !== prev.rail.length) return;
    for (let i = 0; i < s.rail.length; i += 7) {
      const x = s.rail[i],
        z = s.rail[i + 1];
      if (prev.rail[i + 3] > 0 && s.rail[i + 3] === 0)
        this.local("bell", x, z, "arrival", 2200, 0.48);
      else if (x !== prev.rail[i] || z !== prev.rail[i + 1])
        this.local("metal", x, z, "wheels", 420, 0.32);
    }
  }
  private footfall(
    s: Snapshot,
    x: number,
    z: number,
    kind: number,
    age = s.age,
  ) {
    if (
      (age >= 6 &&
        (kind === 17 ||
          kind === 11 ||
          kind === 16 ||
          kind === 13 ||
          kind === 2 ||
          kind === 8)) ||
      kind === 14 ||
      kind === 15
    ) {
      const { volume, pan } = spatial(this.camera, x, z);
      if (volume < 0.035) return;
      const weight = volume * volume;
      const rate =
        kind === 17 || kind === 2 || kind === 8
          ? 1.32
          : kind === 16
            ? 0.69
            : kind === 13
              ? 0.94
              : 0.83;
      const m = this.motors;
      m.weight += weight;
      m.volume = Math.max(m.volume, volume);
      m.pan += pan * weight;
      m.rate += rate * weight;
      return;
    }
    // Suppress legacy hoofbeats and cart rattles from a lower-age rival.
    if (
      s.age >= 6 &&
      (mounted(kind, age) || [6, 7, 9, 11, 13, 16].includes(kind))
    )
      return;
    if (mounted(kind, age)) this.local("gallop", x, z, "mount", 860, 0.74);
    else if (
      kind === 6 ||
      kind === 7 ||
      kind === 9 ||
      kind === 11 ||
      (kind >= 13 && kind <= 17)
    )
      this.local("cart", x, z, "cart", 1050, 0.61);
    else {
      if (performance.now() < (this.next.get("step") ?? 0)) return;
      const clip =
        s.age >= 1 && s.age < 6 && crossing(s, x, z)
          ? "boards"
          : s.age >= 2 && s.age < 6 && this.roads.strength(x, z) > 0.12
            ? "pave"
            : "step";
      this.local(clip, x, z, "step", clip === "boards" ? 570 : 220, 0.57);
    }
  }
  private strike(kind: number, x: number, z: number, age = 0) {
    // Each class gets one nearby voice per volley. They can sound together.
    if (kind === 20)
      this.local("cannon", x, z, "strike-plane", 250, 0.84, "combat");
    else if (kind === 19) this.local("cannon", x, z, "rpg", 360, 0.7, "combat");
    else if (kind === 4 && age >= 6)
      this.local("musket", x, z, "sniper", 270, 0.79, "combat");
    else if (kind === 3 && age >= 6)
      this.local("musket", x, z, "burst", 58, 0.82, "combat");
    else if (kind === 11 && age >= 6) {
      this.local("flight", x, z, "rocket", 360, 1, "combat");
      this.local("cannon", x, z, "rocket-fire", 350, 0.63, "combat");
    } else if (kind === 11 || kind === 16)
      this.local("cannon", x, z, "cannon", 360, 1, "combat");
    else if ((kind === 3 && age >= 4) || kind === 15)
      this.local("musket", x, z, "musket", 110, 0.94, "combat");
    else if (kind === 3) {
      this.local("bow", x, z, "bow", 155, 0.94, "combat");
      this.local("flight", x, z, "flight", 380, 0.5, "combat");
    } else if (kind === 7 || kind === 9)
      this.local("crack", x, z, "siege", 450, 1, "combat");
    else
      this.local(
        kind === 1 ? "chip" : this.variant % 2 ? "guard" : "clash",
        x,
        z,
        "melee",
        175,
        0.95,
        "combat",
      );
  }
  update(s: Snapshot, camera: Camera, roads: Roads, paused: boolean) {
    const prev = this.previous;
    this.previous = s;
    this.camera = camera;
    this.roads = roads;
    this.output.pause(paused);
    const motors = this.motors;
    motors.volume = motors.pan = motors.weight = motors.rate = 0;
    const { x, z } = camera.target;
    const source =
      field.channelDistance(x, z) < field.coastDistance(x, z)
        ? { x: field.center(z), z }
        : field.shore(Math.atan2(z, x) / (2 * Math.PI) + 1);
    this.output.water(
      Math.max(0, 1 - Math.max(0, field.distance(x, z) + 3.6) / 20) ** 1.5,
      spatial(camera, source.x, source.z).pan,
    );
    const reset = !prev || s.tick < prev.tick || s.tick === 0;
    for (const side of [0, 1]) {
      if (side && s.rivalStrikeTarget) continue;
      const row = 5 + side * 8,
        left = s.battle[row + 1] || 0;
      if (reset || paused || !left) {
        if (reset || prev?.battle[row + 1]) this.output.flight(side, 0, 0, 0);
        if (
          !reset &&
          !paused &&
          prev.battle[row + 1] > 0 &&
          s.battle[row + 6]
        ) {
          const blocked = s.battle[row + 6] < 0;
          this.output.play({
            clip: blocked ? "crack" : "cannon",
            channel: "combat",
            volume: 1,
            rate: blocked ? 1.12 : 0.73,
          });
        }
      } else {
        const rise = Math.max(0, (1 - left / 6 - 0.09) / 0.91);
        const p = rise * rise * (3 - 2 * rise);
        const at = spatial(
          camera,
          s.battle[row + 2] * (1 - p) + s.battle[row + 4] * p,
          s.battle[row + 3] * (1 - p) + s.battle[row + 5] * p,
        );
        this.output.flight(side, left, at.volume, at.pan);
      }
    }
    this.aircraft.length = 0;
    if (reset || paused) this.output.aircraft(this.aircraft);
    if (reset) {
      this.output.engine(0, 0, 1);
      this.next.clear();
      this.nearby.clear();
      this.selection = "";
      return;
    }
    if (paused) {
      this.nearby.clear();
      return;
    }
    if (s.age > prev.age) this.command("bell", 1, 0.9);
    else if (s.research[0] > (prev.research[0] ?? 0))
      this.command("glass", 0.86, 1.08);
    this.railway(s, prev);
    const fleet = s.navy,
      before = prev.navy;
    if (fleet && before)
      for (let k = 0; k < fleet.length; k += 20) {
        if (fleet[k] < 8 || !fleet[k + 4]) continue;
        for (let j = 0; j < before.length; j += 20)
          if (before[j] === fleet[k] && fleet[k + 4] > before[j + 4]) {
            const gun = fleet[k + 1] >= 4;
            this.local(
              gun ? "cannon" : "bow",
              fleet[k + 6],
              fleet[k + 7],
              "naval",
              160,
              gun ? 0.86 : 0.76,
              "combat",
            );
            break;
          }
      }
    if (s.battle[0] > 0 && prev.battle[0] <= 0)
      this.emit(
        { clip: "horn", channel: "combat", volume: 0.92 },
        "alarm",
        9500,
      );
    if (prev.rival[0] > 0 && s.rival[0] === -1) this.command("bell", 0.9, 1.13);
    for (let i = 0; i < s.state.length; i += 4) {
      const id = i / 4,
        d = id * 5,
        x = s.state[i],
        z = s.state[i + 1],
        kind = s.details[d],
        phase = s.details[d + 1];
      if (s.combat[i] <= 0) {
        if (prev.combat[i] > 0 && airborne(kind))
          this.droneBurst(prev.state[i], prev.state[i + 1]);
        else if (prev.combat[i] > 0 && vehicle(kind, s.age))
          this.local(
            "cannon",
            prev.state[i],
            prev.state[i + 1],
            "vehicleLoss",
            180,
            0.93,
            "combat",
          );
        else if (prev.combat[i] > 0)
          this.emit(
            { clip: "guard", channel: "combat", volume: 0.67, rate: 0.66 },
            "loss",
            900,
          );
        continue;
      }
      if (!(prev.combat[i] > 0))
        this.command(mounted(kind, s.age) ? "neigh" : "coin", 0.83, 1.23);
      if (s.combat[i + 3] > 0 && prev.combat[i + 3] !== s.combat[i + 3])
        this.strike(kind, x, z, s.age);
      if (s.healing[id] && !prev.healing[id])
        this.local("glass", x, z, "heal", 1400, 0.65);
      if (phase === 10 && prev.details[d + 1] !== 10)
        this.local(s.age >= 6 ? "step" : "boards", x, z, "tower", 400);
      if (prev.details[d + 2] > 0 && !s.details[d + 2])
        this.local("bag", x, z, "drop", 450, 0.84);
      if (kind === 20 || kind === 21) {
        const { volume, pan } = spatial(camera, x, z, 1.65);
        const mix = aircraftMix(id, s.details, prev.details, volume, pan);
        if (mix) this.aircraft.push(mix);
      } else if (s.state[i + 3] && !airborne(kind))
        this.footfall(s, x, z, kind);
      else if (phase === 3 && s.details[d + 4] <= -2)
        this.workplace(s, prev, id, -2 - s.details[d + 4], x, z);
      else this.work(x, z, phase, s.details[d + 3]);
    }
    for (let i = 0; i < s.enemies.length; i += 8) {
      const x = s.enemies[i],
        z = s.enemies[i + 1],
        kind = s.enemyInfo[(3 * i) / 8],
        task = taskAt(i / 8);
      if (s.enemies[i + 3] < 0 || prev.enemies[i + 3] < 0) continue;
      // Rivals can be in different ages in the same battle.
      const age = s.sides[i / 8] >> 2;
      const role = rivalUnit(kind, age);
      if (s.enemies[i + 3] <= 0) {
        if (prev.enemies[i + 3] > 0 && kind === 28)
          this.droneBurst(prev.enemies[i], prev.enemies[i + 1]);
        else if (
          prev.enemies[i + 3] > 0 &&
          !enemySite(kind) &&
          vehicle(role, age)
        )
          this.local(
            "cannon",
            prev.enemies[i],
            prev.enemies[i + 1],
            "vehicleLoss",
            180,
            0.93,
            "combat",
          );
        else if (prev.enemies[i + 3] > 0)
          this.local(
            enemySite(kind) ? "rubble" : "gravel",
            x,
            z,
            "enemyLoss",
            360,
            0.95,
            "combat",
          );
        continue;
      }
      if (kind === 84 || kind === 85) {
        const { volume, pan } = spatial(camera, x, z, 1.65);
        // Keep the two fleets on separate engine channels even for equal IDs.
        const mix = flightMix(
          -1 - i / 8,
          kind - 64,
          s.rival[task],
          s.rival[task + 2],
          prev.rival[task],
          prev.rival[task + 2],
          volume,
          pan,
        );
        if (mix) this.aircraft.push(mix);
      }
      if (enemySite(kind)) {
        if (s.rival[task] !== 6 && prev.rival[task] === 6)
          this.local("knock", x, z, "rivalBuild", 400);
        continue;
      }
      if (s.enemies[i + 6] > 0 && prev.enemies[i + 6] !== s.enemies[i + 6])
        this.strike(role, x, z, age);
      if (s.enemies[i + 5]) {
        if (!airborne(role)) this.footfall(s, x, z, role, age);
      } else if (kind === 1) this.work(x, z, s.rival[task], s.rival[task + 2]);
      if (kind === 1 && prev.rival[task + 1] > 0 && !s.rival[task + 1])
        this.local("bag", x, z, "drop", 450, 0.84);
    }
    for (let i = 0; i < s.buildings.length; i += 4) {
      const progress = s.buildings[i + 3],
        before = prev.buildings[i + 3],
        x = s.buildings[i + 1],
        z = s.buildings[i + 2];
      if (progress < 0 && before >= 0)
        this.command(s.buildings[i] === 3 ? "splash" : "rubble", 0.86);
      else if (progress >= 1 && !(before >= 1))
        this.command(s.buildings[i] === 3 ? "splash" : "bell", 0.55, 1.44);
      else if (progress >= 1 && s.health[i / 2] < prev.health[i / 2])
        this.local("crack", x, z, "damage", 500, 0.64, "combat");
    }
    for (let i = 0; i < s.remaining.length; i++) {
      if (s.remaining[i] <= 0.001 && prev.remaining[i] > 0.001) {
        const r = resources[i];
        this.local(
          r.kind === "tree" ? "timber" : "gravel",
          r.x,
          r.z,
          "exhausted",
          600,
        );
      }
    }
    this.output.aircraft(this.aircraft);
    this.output.engine(
      motors.volume,
      motors.pan / (motors.weight || 1),
      motors.weight ? motors.rate / motors.weight : 1,
    );
    for (const [key, { cue, ms }] of this.nearby) {
      cue.rate = 0.92 + (this.variant++ % 7) * 0.026;
      if (key === "watch" || key === "watchRattle") {
        cue.short = true;
        cue.rate *= key === "watch" ? 1.94 : 1.38;
      } else if (key === "skyBurst") cue.rate *= 1.26;
      else if (key === "wheels") {
        cue.short = true;
        cue.rate *= 0.76;
      } else if (key === "burst") {
        cue.short = true;
        cue.rate *= 1.53;
      }
      this.emit(cue, key, ms);
    }
    this.nearby.clear();
  }
}
