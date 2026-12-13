import { HALF_MAP } from "./map-size";
import { BUILDINGS, decoration } from "../game/buildings";
import {
  COUNT,
  SIZE,
  point,
  planStreets,
  type StreetPlan,
  type Entrance,
} from "./road-network";
export const cell = (x: number, z: number) =>
  Math.max(0, Math.min(SIZE - 1, Math.floor((z + HALF_MAP) / 2))) * SIZE +
  Math.max(0, Math.min(SIZE - 1, Math.floor((x + HALF_MAP) / 2)));

type Site = { kind: number; x: number; z: number; rotation: number };
export type RivalStreets = { sites: Site[]; age: number };

function nearestLane(nav: Uint8Array, x: number, z: number, alongX: boolean) {
  const base = cell(x, z);
  let best = -1,
    distance = Infinity;
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      const j = base + dx + dz * SIZE;
      if (j < 0 || j >= COUNT || nav[j]) continue;
      const p = point(j),
        lane = alongX ? p.z : p.x;
      const d =
        (p.x - x) ** 2 + (p.z - z) ** 2 + ((lane - 1) % 4 === 0 ? 0 : 0.01);
      if (d < distance) {
        distance = d;
        best = j;
      }
    }
  return best;
}
export function addDoor(
  nav: Uint8Array,
  doors: Entrance[],
  { kind, x, z, rotation }: Site,
) {
  if (
    decoration(kind) ||
    kind === 5 ||
    kind === 29 ||
    kind === 3 ||
    kind === 10
  )
    return;
  const h = BUILDINGS[kind].half,
    sn = Math.sin(rotation),
    cs = Math.cos(rotation);
  if (kind === 11) {
    const id = nearestLane(nav, x, z, Math.abs(cs) >= Math.abs(sn));
    if (id >= 0) doors.push({ x, z, id, gate: { dx: sn, dz: cs } });
    return;
  }
  x += sn * h;
  z += cs * h;
  const horizontal = Math.abs(cs) >= Math.abs(sn);
  const id = nearestLane(nav, x + 2 * sn, z + 2 * cs, horizontal);
  if (id < 0) return;
  if (Math.min(Math.abs(cs), Math.abs(sn)) < 0.01) {
    const p = point(id);
    if (horizontal && Math.abs(p.x - x) < h) x = p.x;
    if (!horizontal && Math.abs(p.z - z) < h) z = p.z;
  }
  const entry = { id, x, z, frontage: horizontal ? 1 : SIZE };
  if (kind === 1) doors.unshift(entry);
  else doors.push(entry);
}

export type Bridge = { x: number; z: number; rotation: number; span: number };

// Keep road paint off the deck, including worn shortcuts on a long span.
// Only this planning grid changes. The simulation still routes over the deck.
export function reserveDeck(nav: Uint8Array, b: Bridge) {
  const sn = Math.sin(b.rotation),
    cs = Math.cos(b.rotation),
    h = b.span / 2;
  const center = cell(b.x, b.z),
    reach = Math.ceil((h + 4) / 2);
  for (let dz = -reach; dz <= reach; dz++)
    for (let dx = -reach; dx <= reach; dx++) {
      const j = center + dz * SIZE + dx;
      if (j < 0 || j >= COUNT) continue;
      const p = point(j),
        x = p.x - b.x,
        z = p.z - b.z;
      if (Math.abs(x * cs - z * sn) < h && Math.abs(x * sn + z * cs) < 2.8)
        nav[j] = 1;
    }
}

export function approaches(
  nav: Uint8Array,
  b: Bridge,
  home: Entrance[],
  rival: Entrance[],
) {
  for (const sign of [-1, 1]) {
    const dx = Math.cos(b.rotation) * sign,
      dz = -Math.sin(b.rotation) * sign;
    const x = b.x + (dx * b.span) / 2,
      z = b.z + (dz * b.span) / 2;
    const id = nearestLane(
      nav,
      x + dx * 2,
      z + dz * 2,
      Math.abs(dx) >= Math.abs(dz),
    );
    if (id < 0) continue;
    const lane = point(id);
    if (
      (lane.x - x) * dx + (lane.z - z) * dz < 0 ||
      Math.hypot(lane.x - x, lane.z - z) > 4.1
    )
      continue;
    // Each bank joins the nearest visible settlement facing that end.
    // Unsettled banks still get a short, full-width landing.
    let network = home,
      distance = Infinity;
    for (const entries of [home, rival])
      for (const door of entries) {
        if (door.bridge || (door.x - x) * dx + (door.z - z) * dz < 0) continue;
        const d = (door.x - x) ** 2 + (door.z - z) ** 2;
        if (d < distance) {
          distance = d;
          network = entries;
        }
      }
    network.push({
      x,
      z,
      id,
      bridge: { dx, dz },
      landing: !Number.isFinite(distance),
    });
  }
}

// Use one straight lane through the four cells of a rival passage. Prevent
// turns beneath the arch and keep the player's navigation grid closed.
export function rivalNavigation(nav: Uint8Array, sites: Site[]) {
  let result = nav;
  for (const { kind, x, z, rotation } of sites) {
    if (kind !== 11) continue;
    if (result === nav) result = nav.slice();
    const alongX = Math.abs(Math.sin(rotation)) > Math.abs(Math.cos(rotation));
    // A tree or deposit just outside one half of the passage can block
    // the whole street if we always choose the same lane.
    const lane = (d: number, offset: number) =>
      cell(x + (alongX ? d : offset), z + (alongX ? offset : d));
    const clearance = (offset: number) =>
      Number(!nav[lane(-3, offset)]) + Number(!nav[lane(3, offset)]);
    const offset = clearance(1) > clearance(-1) ? 1 : -1;
    for (const d of [-1, 1]) result[lane(d, offset)] = 0;
  }
  return result;
}

export function streets(grid: number[][], doors: Entrance[], plan: StreetPlan) {
  const graph = planStreets(
    grid,
    doors.filter((d) => !d.landing),
    plan,
  );
  for (const e of doors) if (e.bridge && !graph.has(e.id)) graph.set(e.id, []);
  return graph;
}
