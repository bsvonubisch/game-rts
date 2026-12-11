const SIZE = 56,
  COUNT = SIZE * SIZE;
const cell = (x: number, z: number) =>
  Math.max(0, Math.min(55, Math.floor((z + 56) / 2))) * SIZE +
  Math.max(0, Math.min(55, Math.floor((x + 56) / 2)));
const point = (i: number) => ({
  x: (i % SIZE) * 2 - 55,
  z: Math.floor(i / SIZE) * 2 - 55,
});
// Small, infrequent grid searches share the simulation's walkability mask.
function path(start: number, end: number, blocked: Uint8Array) {
  const queue = [start],
    parent = new Int32Array(COUNT).fill(-1);
  parent[start] = start;
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head];
    if (at === end) break;
    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const x = (at % SIZE) + dx,
        z = Math.floor(at / SIZE) + dz,
        n = z * SIZE + x;
      if (
        x < 0 ||
        x >= SIZE ||
        z < 0 ||
        z >= SIZE ||
        blocked[n] ||
        parent[n] >= 0
      )
        continue;
      if (dx && dz && (blocked[at + dx] || blocked[at + dz * SIZE])) continue;
      parent[n] = at;
      queue.push(n);
    }
  }
  if (parent[end] < 0) return [];
  const result = [end];
  while (result.at(-1) !== start) result.push(parent[result.at(-1)!]);
  return result;
}
export class Roads {
  navigation = new Uint8Array(COUNT);
  links = new Float32Array(COUNT);
  wear = new Float32Array(COUNT);
  private last = new Map<number, number>();
  private key = "";
  private dirty = true;
  private lastUsed = new Float32Array(COUNT);
  private clock = 0;
  private lastDecay = 0;
  private routingDirty = true;
  update(data: Float32Array, rotations: Float32Array, blocked: Uint8Array) {
    this.navigation.set(blocked);
    const key =
      Array.from(data, (v, i) => (i % 4 === 3 ? Number(v >= 1) : v)).join(",") +
      Array.from(rotations).join(",");
    if (key === this.key) return;
    this.key = key;
    this.links.fill(0);
    const entries: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 3 || data[i + 3] < 1) continue;
      const a = rotations[i / 4] || 0,
        dist = data[i] === 0 ? 5 : 7,
        x = data[i + 1] + Math.sin(a) * dist,
        z = data[i + 2] + Math.cos(a) * dist;
      let best = -1,
        distance = Infinity;
      for (let j = 0; j < COUNT; j++) {
        if (blocked[j]) continue;
        const p = point(j),
          d = Math.hypot(p.x - x, p.z - z);
        if (d < distance) {
          distance = d;
          best = j;
        }
      }
      if (best >= 0) entries.push(best);
    }
    // A minimum spanning network avoids drawing a road between every pair of homes.
    const linked = new Set<number>(entries.slice(0, 1));
    while (linked.size < entries.length) {
      let best: { end: number; route: number[]; score: number } | undefined;
      for (const end of entries) {
        if (linked.has(end)) continue;
        for (const start of linked) {
          const a = point(start),
            b = point(end),
            score = Math.hypot(a.x - b.x, a.z - b.z);
          if (best && score >= best.score) continue;
          const route = path(start, end, blocked);
          if (route.length) best = { end, route, score };
        }
      }
      if (!best) break;
      linked.add(best.end);
      for (const n of best.route) this.links[n] = 0.75;
    }
    this.dirty = true;
    this.routingDirty = true;
  }
  track(units: Float32Array) {
    for (let i = 0; i < units.length; i += 4) {
      if (!units[i + 3]) continue;
      const at = cell(units[i], units[i + 1]);
      if (this.last.get(i) !== at) {
        this.wear[at] = Math.min(1, this.wear[at] + 0.055);
        this.lastUsed[at] = this.clock;
        this.last.set(i, at);
        this.dirty = true;
        this.routingDirty = true;
      }
    }
  }
  reset() {
    this.links.fill(0);
    this.wear.fill(0);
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
      if (Math.floor(before * 30) !== Math.floor(this.wear[i] * 30)) {
        this.dirty = true;
        this.routingDirty = true;
      }
    }
  }
  routingPreferences() {
    if (!this.routingDirty) return null;
    this.routingDirty = false;
    return Uint8Array.from(this.links, (v, i) =>
      Math.round(Math.max(v, this.wear[i]) * 255),
    );
  }
  consumeDirty() {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }
  strength(x: number, z: number) {
    const gx = (x + 55) / 2,
      gz = (z + 55) / 2,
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
        value += Math.max(this.links[i], this.wear[i]) * w;
      }
    return value;
  }
  stats() {
    return {
      linkedCells: this.links.filter((x) => x > 0).length,
      wornCells: this.wear.filter((x) => x > 0.1).length,
    };
  }
}
