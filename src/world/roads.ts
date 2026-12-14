import { airborne } from "../game/roster";
import { EDGE } from "./map-size";
import {
  addDoor,
  approaches,
  reserveDeck,
  rivalNavigation,
  streets,
  cell,
  type RivalStreets,
  type Bridge,
} from "./street-access";
import {
  SIZE,
  point,
  COUNT,
  roadNeighbors,
  streetPreview,
  planTrails,
  type Entrance,
  type RoadGraph,
} from "./road-network";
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
  rivalStreets: RoadGraph = new Map();
  rivalEntrances: Entrance[] = [];
  rivalAge = 0;
  private combined: RoadGraph = new Map();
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
  update(
    data: Float32Array,
    rotations: Float32Array,
    blocked: Uint8Array,
    bridgeSpan: (id: number) => number = () => 12,
    rival: RivalStreets = { sites: [], age: 0 },
  ) {
    const key =
      Array.from(data, (v, i) => (i % 4 === 3 ? Number(v >= 1) : v)).join(",") +
      "|" +
      Array.from(rotations, (v, i) =>
        data[i * 4] === 3 ? v + "/" + bridgeSpan(i) : String(v),
      ).join(",") +
      "|" +
      rival.age +
      "|" +
      rival.sites
        .map((s) => [s.kind, s.x, s.z, s.rotation].join(","))
        .join(";");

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
    const bridges: Bridge[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 3 && data[i + 3] >= 1) {
        const b = {
          x: data[i + 1],
          z: data[i + 2],
          rotation: rotations[i / 4] || 0,
          span: bridgeSpan(i / 4),
        };
        bridges.push(b);
        reserveDeck(this.navigation, b);
      }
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
    this.rivalEntrances = [];
    this.rivalAge = rival.age;
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] >= 1)
        addDoor(this.navigation, this.entrances, {
          kind: data[i],
          x: data[i + 1],
          z: data[i + 2],
          rotation: rotations[i / 4] || 0,
        });
    const theirNav = rivalNavigation(this.navigation, rival.sites);
    for (const site of rival.sites)
      addDoor(theirNav, this.rivalEntrances, site);
    for (const b of bridges)
      approaches(this.navigation, b, this.entrances, this.rivalEntrances);
    this.streets = streets(this.grid, this.entrances, this.plan);
    this.rivalStreets = streets(
      theirNav === this.navigation ? this.grid : roadNeighbors(theirNav),
      this.rivalEntrances,
      this.plan,
    );
    this.combined = new Map([...this.streets, ...this.rivalStreets]);
    for (const i of this.combined.keys())
      if (!this.navigation[i]) this.links[i] = 0.75;
    this.dirty = true;
    this.routingDirty = true;
  }
  refreshTrails() {
    this.trails = planTrails(this.grid, this.combined, this.wear);
    this.routingDirty = true;
  }
  track(units: Float32Array, details?: Float32Array) {
    for (let i = 0; i < units.length; i += 4) {
      if (!units[i + 3] || (details && airborne(details[(i / 4) * 5])))
        continue;
      const at = cell(units[i], units[i + 1]);
      if (this.last.get(i) === at) continue;
      this.lastUsed[at] = this.clock;
      this.last.set(i, at);
      if (this.wear[at] >= 1) continue;
      this.wear[at] = Math.min(1, this.wear[at] + 0.055);
      // The first two footsteps have no visible trail. Permanent streets
      // are already paved and never need to be repainted for foot traffic.
      if (this.wear[at] >= 0.14 && !this.combined.has(at)) this.dirty = true;
    }
  }
  reset() {
    this.links.fill(0);
    this.wear.fill(0);
    this.tracks.length = 0;
    this.streets.clear();
    this.combined.clear();
    this.rivalStreets.clear();
    this.rivalEntrances = [];
    this.rivalAge = 0;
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
        !this.combined.has(i) &&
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
      rivalCells: this.rivalStreets.size,
      rivalAge: this.rivalAge,
      rivalGates: this.rivalEntrances
        .filter((e) => e.gate)
        .map(({ x, z, id, gate }) => {
          const step = Math.abs(gate!.dx) > Math.abs(gate!.dz) ? 1 : SIZE;
          const through = [-step, step].every((d) => {
            let i = id;
            while (
              Math.abs(point(i).x - x) < 2 &&
              Math.abs(point(i).z - z) < 2
            ) {
              if (!this.rivalStreets.get(i)?.includes(i + d)) return false;
              i += d;
            }
            return true;
          });
          return { x, z, through };
        }),
      bridgeEnds: [...this.entrances, ...this.rivalEntrances]
        .filter((d) => d.bridge)
        .map(({ x, z, landing }) => ({ x, z, landing })),
      linkedCells: this.links.filter((x) => x > 0).length,
      wornCells: this.wear.filter((x) => x > 0.1).length,
      trailCells: this.trails.size,
    };
  }
}
