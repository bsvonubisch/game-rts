import { BUILDINGS } from "./buildings";
export type Point = { x: number; z: number };
export type Piece = Point & { rotation: number; kind: number };
type Site = Piece & { id: number };
export type Planned = Piece & { replace: number; blocked: boolean };
export const wallTool = (kind: number | null) =>
  kind === 29 || kind === 10 || kind === 11 || kind === 5;
const quarter = Math.PI / 2;
const step = 4;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const along = (p: Point, a: number, d: number) => ({
  x: p.x + d * Math.cos(a),
  z: p.z - d * Math.sin(a),
});
function local(a: Point, b: Point, angle: number) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return {
    u: dx * Math.cos(angle) - dz * Math.sin(angle),
    v: dx * Math.sin(angle) + dz * Math.cos(angle),
  };
}
// Match masonry_joint in the simulation. Only the ends of aligned
// defenses can share a grid cell. Never relax terrain or deposit rules.
export function masonryJoint(
  k: number,
  x: number,
  z: number,
  angle: number,
  other: number,
  bx: number,
  bz: number,
  rotation: number,
) {
  if (k !== 10 && other !== 10) return false;
  const anchor = k === 10 ? other : k;
  if (![5, 10, 11, 13].includes(anchor)) return false;
  const { u, v } = local(
    { x, z },
    { x: bx, z: bz },
    k === 10 ? angle : rotation,
  );
  const length = Math.max(Math.abs(u), Math.abs(v));
  // Inside a bend the clearances of the two perpendicular arms meet.
  if (
    anchor === 10 &&
    Math.min(Math.abs(u), Math.abs(v)) >= 1.99 &&
    length <= 4.01 &&
    Math.abs(Math.cos(angle - rotation)) < 0.01
  )
    return true;
  if (anchor === 13 && length >= 5.99 && length <= 6.06) return true;
  const trim = anchor === 13 ? 2 : 0;
  return (
    Math.min(Math.abs(u), Math.abs(v)) < 0.55 &&
    length >= trim + (anchor === 11 ? 3 : 1.99) &&
    length <= trim + 4.06
  );
}
export function lineSites(data: Float32Array, angles: Float32Array) {
  const sites: Site[] = [];
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] >= 0 && (wallTool(data[i]) || data[i] === 13))
      sites.push({
        id: i / 4,
        kind: data[i],
        x: data[i + 1],
        z: data[i + 2],
        rotation: angles[i / 4],
      });
  return sites;
}
// Project each leg onto the local construction axes, including rotated lines.
export function wallLine(start: Point, end: Point, angle: number) {
  const { u, v } = local(start, end, angle),
    across = Math.abs(v) > Math.abs(u);
  const length = across ? v : u;
  const count = Math.min(40, Math.round(Math.abs(length) / step) + 1);
  const rotation = count > 1 && across ? angle - quarter : angle;
  return {
    rotation,
    points: Array.from({ length: count }, (_, i) =>
      along(start, rotation, i * step * Math.sign(length)),
    ),
  };
}
function anchor(p: Point, sites: Site[]) {
  let best = 2.35,
    match: Piece | undefined;
  for (const site of sites) {
    for (const side of [-1, 0, 1, 2, 3]) {
      const q =
        side < 0
          ? site
          : along(
              site,
              site.rotation + side * quarter,
              site.kind === 13 ? 6 : step,
            );
      const d = distance(p, q) + (side < 0 ? 0 : 0.24);
      if (d < best) {
        best = d;
        match = { ...q, rotation: site.rotation, kind: site.kind };
      }
    }
  }
  return match;
}
// The player can start on open land or drag back towards an existing endpoint.
// Keep a small dead band so a slight wobble doesn't add an unwanted corner.
export function traceLine(
  from: Point,
  to: Point,
  angle: number,
  flip: boolean,
) {
  const { u, v } = local(from, to, angle);
  const firstAcross = Math.abs(v) > Math.abs(u) !== flip;
  const bent = Math.min(Math.abs(u), Math.abs(v)) >= 2.65;
  if (!bent) {
    const leg = wallLine(from, to, angle);
    return leg.points.map((p) => ({ ...p, rotation: leg.rotation }));
  }
  const turn = along(
    from,
    firstAcross ? angle - quarter : angle,
    Math.round((firstAcross ? v : u) / step) * step,
  );
  const a = wallLine(from, turn, angle);
  const b = wallLine(turn, to, angle);
  return [
    ...a.points.map((p) => ({ ...p, rotation: a.rotation })),
    ...b.points.slice(1).map((p) => ({ ...p, rotation: b.rotation })),
  ];
}
// A keep fills two sections. Its center is an anchor, never a wall plot.
// Subdivide the space *between* existing defenses. Fitting each gap on its
// own keeps a second drag over a repaired line free of duplicate sections.
function fittedPath(
  start: Piece,
  end: Point,
  fixed: boolean,
  angle: number,
  flip: boolean,
  sites: Site[],
) {
  const { u, v } = local(start, end, angle);
  const across = Math.abs(v) > Math.abs(u) !== flip;
  const bend = Math.min(Math.abs(u), Math.abs(v)) >= (fixed ? 3.99 : 2.65);
  const points: Point[] = [start];
  if (bend)
    points.push(along(start, across ? angle - quarter : angle, across ? v : u));
  points.push(end);
  // A fort trains troops. Approach its flank instead of running wall
  // sections straight through the door at local +Z.
  for (const first of [true, false]) {
    if (!first && !fixed) continue;
    const i = first ? 0 : points.length - 1,
      j = first ? 1 : i - 1;
    const fort = sites.find(
      (s) => s.kind === 13 && distance(s, points[i]) < 0.05,
    );
    if (!fort) continue;
    const next = points[j];
    const d = local(fort, next, fort.rotation);
    if (d.v < 6 || Math.abs(d.u) > 3.5) continue;
    const side = along(fort, fort.rotation, (flip ? -1 : 1) * 6);
    const outer = along(side, fort.rotation - quarter, d.v);
    if (bend && points.length === 3 && d.v >= 10) points[j] = outer;
    else if (d.v >= 10) points.splice(first ? 1 : i, 0, outer);
    points.splice(first ? 1 : points.length - 1, 0, side);
  }
  const path: (Point & { rotation: number })[] = [];
  for (let leg = 1; leg < points.length; leg++) {
    const a = points[leg - 1],
      b = points[leg];
    const delta = local(a, b, angle);
    const vertical = Math.abs(delta.v) > Math.abs(delta.u);
    const length = vertical ? delta.v : delta.u;
    const axis = vertical ? angle - quarter : angle;
    const sign = Math.sign(length) || 1;
    const constrained = fixed || leg < points.length - 1;
    const heading = constrained
      ? Math.atan2((a.z - b.z) * sign, (b.x - a.x) * sign)
      : axis;
    const size = constrained ? distance(a, b) : Math.abs(length);
    const stops = [
      { at: 0, trim: 0 },
      { at: size, trim: 0 },
    ];
    for (const s of sites) {
      const offset = local(a, s, heading),
        at = offset.u * sign;
      if (Math.abs(offset.v) > 0.06) continue;
      const trim = s.kind === 13 ? 2 : 0;
      if (Math.abs(at) < 0.06) stops[0].trim = trim;
      else if (constrained && Math.abs(at - size) < 0.06) stops[1].trim = trim;
      else if (at > 1.99 && at < size - 1.99) stops.push({ at, trim });
    }
    stops.sort((a, b) => a.at - b.at);
    if (!path.length) path.push({ ...a, rotation: heading });
    for (let i = 1; i < stops.length; i++) {
      const left = stops[i - 1],
        right = stops[i];
      const gap = right.at - left.at - left.trim - right.trim;
      const exact = constrained || i < stops.length - 1;
      const count = exact
        ? Math.max(1, Math.ceil((gap - 0.01) / step))
        : Math.round(gap / step);
      for (let n = 1; n <= count; n++) {
        const d =
          exact && n === count
            ? right.at
            : left.at + left.trim + n * (exact ? gap / count : step);
        path.push({ ...along(a, heading, d * sign), rotation: heading });
      }
    }
  }
  return path;
}
// The four bits are local +X, +Z, -X and -Z. These are also the masonry
// connections for corners and branches, recalculated when a neighbor moves.
export function neighbors(p: Piece, sites: Piece[]) {
  let mask = 0;
  for (const q of sites) {
    if ((p.kind === 29) !== (q.kind === 29)) continue;
    const { u, v } = local(p, q, p.rotation);
    const joint = (d: number, offset: number) =>
      p.kind === 29
        ? Math.abs(Math.abs(d) - step) < 0.04 && Math.abs(offset) < 0.04
        : Math.abs(d) >= (q.kind === 13 ? 3.98 : 1.98) &&
          Math.abs(d) <= (q.kind === 13 ? 6.06 : 4.06) &&
          Math.abs(offset) < 0.55;
    if (joint(u, v)) mask |= u > 0 ? 1 : 4;
    if (joint(v, u)) mask |= v > 0 ? 2 : 8;
  }
  return mask;
}
// The occupied cell and the visible shaft have different widths. Fit each
// end of a straight wall to the neighboring stonework. Never bridge a
// walkable gap just by stretching a model.
export function wallFit(p: Piece, sites: Piece[], age: number, mask: number) {
  const arms = [2, 2, 2, 2];
  for (const s of sites) {
    if (s.kind === 29) continue;
    const { u, v } = local(p, s, p.rotation);
    const d = Math.max(Math.abs(u), Math.abs(v));
    if (
      Math.min(Math.abs(u), Math.abs(v)) >= 0.55 ||
      d < (s.kind === 13 ? 3.98 : 1.98) ||
      d > (s.kind === 13 ? 6.06 : 4.06)
    )
      continue;
    const index = Math.abs(u) > Math.abs(v) ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3;
    const edge =
      s.kind === 13
        ? d - (age >= 6 ? 2.54 : 2.79)
        : s.kind === 5
          ? d - (age >= 6 ? 1.18 : age === 3 ? 2.05 : 1.55)
          : s.kind === 11
            ? d - 2
            : d / 2;
    arms[index] = Math.max(0.82, edge);
  }
  // Scaling a corner shifts the post and stretches the perpendicular arms.
  // Leave the pier centered and build each connected arm to its own seam.
  if (mask & 10) return { width: 4, offset: 0, arms };
  const [right, , left] = arms;
  return { width: left + right, offset: (right - left) * 0.5 };
}
export type WallShape = ReturnType<typeof wallShape>;
export function wallShape(site: Piece, sites: Piece[], age: number) {
  const mask = neighbors(site, sites);
  const fit = wallFit(site, sites, age, mask);
  // All straight runs share one mesh. Shortened branches need distinct
  // geometry, but tiny variations in floating point rotations do not.
  const model = fit.arms
    ? [mask, ...fit.arms.map((d) => Math.round(d * 1000))].join("/")
    : "straight";
  return { ...fit, mask, model, key: [model, fit.width, fit.offset].join("/") };
}
export function planLine(
  tool: number,
  start: Point | null,
  cursor: Point,
  grid: boolean,
  angle: number,
  flip: boolean,
  sites: Site[],
  road: (x: number, z: number) => number,
) {
  sites = sites.filter((site) => (site.kind === 29) === (tool === 29));
  const raw = start ?? cursor,
    a = anchor(raw, sites),
    b = anchor(cursor, sites);
  const reverse = !a && !!b;
  const snap = a ?? b;
  const pad = BUILDINGS[tool].half;
  const from =
    snap ??
    (grid
      ? {
          x: Math.round((raw.x - pad) / 2) * 2 + pad,
          z: Math.round((raw.z - pad) / 2) * 2 + pad,
        }
      : raw);
  const to = reverse ? raw : (b ?? cursor);
  const axis = snap?.rotation ?? angle;
  // A snap may be an empty socket one step away from a real tower.
  // Lock both sockets when dragging, including a bend that begins on one.
  const fixedEnd = !reverse && !!b;
  const fixedStart =
    snap && (fixedEnd || sites.some((s) => distance(s, snap) < 0.05));
  const path =
    tool !== 29 && fixedStart && snap && distance(from, to) > 0.1
      ? fittedPath(snap, to, fixedEnd, axis, flip, sites)
      : traceLine(from, to, axis, flip);
  if (reverse) path.reverse();
  const occupied = path.map((p) => sites.find((q) => distance(p, q) < 0.05));
  const world: Piece[] = [...sites, ...path.map((p) => ({ ...p, kind: 10 }))];
  const bends = path.map((p) => {
    const mask = neighbors({ ...p, kind: 10 }, world);
    return !!(mask & 5 && mask & 10);
  });
  let gate = -1;
  if (tool === 11) {
    let best = -Infinity;
    for (const [i, p] of path.entries()) {
      if (bends[i] || occupied[i]?.kind === 5 || occupied[i]?.kind === 13)
        continue;
      const centrality = 1 - Math.abs(2 * i + 1 - path.length) / path.length;
      const score =
        centrality +
        (i > 0 && i < path.length - 1 ? 4 : 0) +
        road(p.x, p.z) * 2;
      if (score > best) {
        best = score;
        gate = i;
      }
    }
  }
  const pieces: Planned[] = [];
  let wood = 0,
    stone = 0,
    reused = 0;
  const problem =
    gate < 0 && tool === 11 ? "Choose a straight section for the gate" : "";
  for (const [i, p] of path.entries()) {
    const existing = occupied[i];
    const kind =
      tool === 29
        ? 29
        : i === gate
          ? 11
          : tool === 5 && (i === 0 || i === path.length - 1)
            ? 5
            : 10;
    const changeGate =
      existing?.kind === 11 && path.length === 1 && (kind === 10 || kind === 5);
    if (existing && !changeGate && (existing.kind !== 10 || kind === 10)) {
      reused++;
      continue;
    }
    let rotation = existing?.rotation ?? p.rotation;
    const mask = neighbors({ ...p, kind, rotation }, world);
    if (mask & 10 && !(mask & 5)) rotation -= quarter;
    if (kind === 5 && path.length > 1) rotation = p.rotation;
    const piece = {
      x: p.x,
      z: p.z,
      kind,
      rotation,
      replace: existing?.id ?? -1,
      blocked: false,
    };
    for (const q of sites) {
      if (!neighbors(piece, [q])) continue;
      if (q.kind === 11 && neighbors(q, [piece]) & 10) piece.blocked = true;
    }
    pieces.push(piece);
    wood += Math.max(
      0,
      BUILDINGS[kind].wood - (existing ? BUILDINGS[existing.kind].wood : 0),
    );
    stone += Math.max(
      0,
      BUILDINGS[kind].stone - (existing ? BUILDINGS[existing.kind].stone : 0),
    );
  }
  const towers = pieces.filter((p) => p.kind === 5);
  for (const t of towers)
    if (towers.some((other) => other !== t && distance(t, other) < 6.2))
      t.blocked = true;
  return {
    pieces,
    wood,
    stone,
    reused,
    snapped: !!snap,
    problem,
    bent:
      path.length > 2 &&
      path.some(
        (p) => Math.abs(Math.sin(p.rotation - path[0].rotation)) > 0.01,
      ),
  };
}
