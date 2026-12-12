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
export function lineSites(data: Float32Array, angles: Float32Array) {
  const sites: Site[] = [];
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] >= 0 && wallTool(data[i]))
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
        side < 0 ? site : along(site, site.rotation + side * quarter, step);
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
// The four bits are local +X, +Z, -X and -Z. These are also the masonry
// connections for corners and branches, recalculated when a neighbor moves.
export function neighbors(p: Piece, sites: Piece[]) {
  let mask = 0;
  for (const q of sites) {
    if ((p.kind === 29) !== (q.kind === 29)) continue;
    const { u, v } = local(p, q, p.rotation);
    if (Math.abs(Math.abs(u) - step) < 0.04 && Math.abs(v) < 0.04)
      mask |= u > 0 ? 1 : 4;
    if (Math.abs(Math.abs(v) - step) < 0.04 && Math.abs(u) < 0.04)
      mask |= v > 0 ? 2 : 8;
  }
  return mask;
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
  const path = traceLine(from, to, axis, flip);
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
      if (bends[i] || occupied[i]?.kind === 5) continue;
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
    if (existing && (existing.kind !== 10 || kind === 10)) {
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
    wood += BUILDINGS[kind].wood - (existing ? BUILDINGS[10].wood : 0);
    stone += BUILDINGS[kind].stone - (existing ? BUILDINGS[10].stone : 0);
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
    bent: path.length > 2 && path[0].rotation !== path.at(-1)!.rotation,
  };
}
