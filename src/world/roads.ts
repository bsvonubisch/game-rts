import { HALF_MAP, EDGE } from "./map-size";
import { BUILDINGS, decoration } from "../game/buildings";
import {
  SIZE,
  COUNT,
  point,
  roadNeighbors,
  planStreets,
  streetPreview,
  planTrails,
  type Entrance,
  type RoadGraph,
} from "./road-network";
const cell = (x: number, z: number) =>
  Math.max(0, Math.min(SIZE - 1, Math.floor((z + HALF_MAP) / 2))) * SIZE +
  Math.max(0, Math.min(SIZE - 1, Math.floor((x + HALF_MAP) / 2)));

export class Roads {
  readonly plan =
    streetPreview(
      new URLSearchParams(globalThis.location?.search).get("roads"),
    ) ?? "blocks";
  private rawNavigation = new Uint8Array(COUNT);
  readonly tracks: { x: number; z: number }[] = [];
  navigation = new Uint8Array(COUNT);
  links = new Float32Array(COUNT);
  wear = new Float32Array(COUNT);
  streets: RoadGraph = new Map();
  trails: RoadGraph = new Map();
  entrances: Entrance[] = [];
  private grid = roadNeighbors(this.navigation);
  private last = new Map<number, number>();
  private key = "";
  private dirty = true;
  private lastUsed = new Float32Array(COUNT);
  private clock = 0;
  private lastDecay = 0;
  private routingDirty = true;
  update(data: Float32Array, rotations: Float32Array, blocked: Uint8Array) {
    const key =
      Array.from(data, (v, i) => (i % 4 === 3 ? Number(v >= 1) : v)).join(",") +
      "|" +
      Array.from(rotations).join(",");
    if (key === this.key) {
      let i = 0;
      while (i < blocked.length && blocked[i] === this.rawNavigation[i]) i++;
      if (i === blocked.length) return;
    }
    // Reserve rail tiles for the railway, including while under construction.
    // The simulation's navigation stays unchanged, so people can still cross.
    this.rawNavigation.set(blocked);
    this.navigation.set(blocked);
    this.tracks.length = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] !== 29 || data[i + 3] < 0) continue;
      const x = data[i + 1],
        z = data[i + 2];
      this.tracks.push({ x, z });
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) this.navigation[cell(x + dx, z + dz)] = 1;
    }
    this.grid = roadNeighbors(this.navigation);
    this.key = key;
    this.links.fill(0);
    this.entrances = [];
    for (let i = 0; i < data.length; i += 4) {
      const kind = data[i];
      if (
        decoration(kind) ||
        kind === 5 ||
        kind === 29 ||
        kind === 3 ||
        kind === 10 ||
        data[i + 3] < 1
      )
        continue;
      // Aim two units beyond the door. When two lanes are equidistant,
      // favor every other grid line so facing buildings share one street.
      const a = rotations[i / 4] || 0,
        h = BUILDINGS[kind].half,
        sn = Math.sin(a),
        cs = Math.cos(a),
        x = data[i + 1] + sn * h,
        z = data[i + 2] + cs * h;
      let best = -1,
        distance = Infinity;
      for (let j = 0; j < COUNT; j++) {
        if (this.navigation[j]) continue;
        const p = point(j),
          lane = Math.abs(cs) >= Math.abs(sn) ? p.z : p.x,
          d =
            (p.x - x - sn * 2) ** 2 +
            (p.z - z - cs * 2) ** 2 +
            ((lane - 1) % 4 === 0 ? 0 : 0.01);
        if (d < distance) {
          distance = d;
          best = j;
        }
      }
      if (best < 0) continue;
      const horizontal = Math.abs(cs) >= Math.abs(sn);
      const entrance: Entrance = {
        id: best,
        x,
        z,
        frontage: horizontal ? 1 : SIZE,
      };
      // Square off the short driveway where it meets a straight facade.
      if (Math.min(Math.abs(cs), Math.abs(sn)) < 0.01) {
        const p = point(best);
        if (horizontal && Math.abs(p.x - x) < h) entrance.x = p.x;
        if (!horizontal && Math.abs(p.z - z) < h) entrance.z = p.z;
      }
      if (kind === 1) this.entrances.unshift(entrance);
      else this.entrances.push(entrance);
    }
    this.streets = planStreets(this.grid, this.entrances, this.plan);
    for (const i of this.streets.keys()) this.links[i] = 0.75;
    this.dirty = true;
    this.routingDirty = true;
  }
  refreshTrails() {
    this.trails = planTrails(this.grid, this.streets, this.wear);
    this.routingDirty = true;
  }
  track(units: Float32Array, details?: Float32Array) {
    for (let i = 0; i < units.length; i += 4) {
      if (!units[i + 3] || details?.[(i / 4) * 5] === 18) continue;
      const at = cell(units[i], units[i + 1]);
      if (this.last.get(i) === at) continue;
      this.lastUsed[at] = this.clock;
      this.last.set(i, at);
      if (this.wear[at] >= 1) continue;
      this.wear[at] = Math.min(1, this.wear[at] + 0.055);
      // The first two footsteps have no visible trail. Permanent streets
      // are already paved and never need to be repainted for foot traffic.
      if (this.wear[at] >= 0.14 && !this.streets.has(at)) this.dirty = true;
    }
  }
  reset() {
    this.links.fill(0);
    this.wear.fill(0);
    this.tracks.length = 0;
    this.streets.clear();
    this.trails.clear();
    this.entrances = [];
    this.lastUsed.fill(0);
    this.last.clear();
    this.key = "";
    this.dirty = true;
    this.routingDirty = true;
  }
  advance(time: number) {
    this.clock = time;
    const dt = time - this.lastDecay;
    if (dt < 1) return;
    this.lastDecay = time;
    for (let i = 0; i < COUNT; i++) {
      if (!this.wear[i] || time - this.lastUsed[i] <= 30) continue;
      const before = this.wear[i];
      // Thirty seconds without traffic, then up to ninety seconds to regrow.
      this.wear[i] = Math.max(
        0,
        before - Math.min(dt, time - this.lastUsed[i] - 30) / 90,
      );
      if (
        before >= 0.14 &&
        !this.streets.has(i) &&
        (this.wear[i] < 0.14 ||
          Math.floor(before * 30) !== Math.floor(this.wear[i] * 30))
      ) {
        this.dirty = true;
        this.routingDirty = true;
      }
    }
  }
  routingPreferences() {
    if (!this.routingDirty) return null;
    this.routingDirty = false;
    return Uint8Array.from(this.links, (v, i) =>
      Math.round(Math.max(v, this.trails.has(i) ? this.wear[i] : 0) * 255),
    );
  }
  consumeDirty() {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }
  strength(x: number, z: number) {
    const gx = (x + EDGE) / 2,
      gz = (z + EDGE) / 2,
      ix = Math.floor(gx),
      iz = Math.floor(gz);
    let value = 0;
    for (let dz = 0; dz < 2; dz++)
      for (let dx = 0; dx < 2; dx++) {
        const xx = ix + dx,
          zz = iz + dz;
        if (xx < 0 || xx >= SIZE || zz < 0 || zz >= SIZE) continue;
        const w = (1 - Math.abs(gx - xx)) * (1 - Math.abs(gz - zz)),
          i = zz * SIZE + xx;
        value +=
          Math.max(this.links[i], this.trails.has(i) ? this.wear[i] : 0) * w;
      }
    return value;
  }
  stats() {
    return {
      plan: this.plan,
      linkedCells: this.links.filter((x) => x > 0).length,
      wornCells: this.wear.filter((x) => x > 0.1).length,
      trailCells: this.trails.size,
    };
  }
}
