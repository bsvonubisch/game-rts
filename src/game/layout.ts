import {
  crossing,
  field,
  EAST_SHIFT,
  FRONTIER_SHIFT,
  mapSeed,
  mapKind,
  homeShift,
  oldRiverX,
  MIN_SPAN,
  MAX_SPAN,
} from "../world/river";
import {
  battlefield,
  isMapKind,
  legacyValley,
  type Battlefield,
  type MapKind,
} from "../world/battlefields";
import { townAge, townLayout, towns, type TownId } from "./town-presets";
import { availableProjects } from "./technologies";
import { HALF_MAP, EDGE } from "../world/map-size";
import { AGES } from "./ages";
import {
  BUILDINGS,
  halfWidth,
  MAX_BUILDINGS,
  buildingAge,
  GOODS,
  WORKPLACE_SIZE,
  tradeRoutes,
  type TradeRoute,
} from "./buildings";
import { isFort } from "./roster";
import { generateObstacles, startingSites } from "../world/scenario";
const startingBuildings = startingSites(field);

function validRoute(route: unknown): route is TradeRoute {
  return (
    Array.isArray(route) &&
    route.length === 2 &&
    route[0] !== route[1] &&
    route.every((i) => Number.isInteger(i) && i >= 0 && i < GOODS.length)
  );
}
type Site = {
  kind: number;
  x: number;
  z: number;
  rotation: number;
  progress: number;
  health: number;
  span?: number;
  mineLevel?: number;
  trade?: TradeRoute; // Layouts before 0.31
  routes?: (TradeRoute | null)[];
  coastal?: [number, number, number, boolean];
  rally?: [number, number];
};
export type Layout = {
  preset?: TownId;
  gridPolicy?: number;
  technologies?: number;
  version: 1 | 2 | 3;
  seed?: number;
  map?: MapKind;
  age: number;
  buildings: Site[];
};

// A ready-made town relative to this map's starting storehouse.
export const ironTown: Layout = {
  version: field.classic ? 2 : 3,
  seed: mapSeed,
  map: mapKind,
  age: 2,
  buildings: [
    ...startingBuildings,
    { kind: 0, x: -27, z: -1, rotation: 0 },
    { kind: 0, x: -35, z: -1, rotation: 0 },
    { kind: 0, x: -1, z: -1, rotation: 0 },
    { kind: 2, x: 8, z: -2, rotation: 0 },
    { kind: 4, x: -10, z: 12, rotation: Math.PI },
    { kind: 6, x: 0, z: 12, rotation: Math.PI },
    { kind: 5, x: 21, z: 7, rotation: 0 },
    { kind: 5, x: 21, z: 19, rotation: Math.PI },
  ].map((b, i) => ({
    ...b,
    x: b.x + (i < startingBuildings.length ? 0 : homeShift),
    progress: 1,
    health: 1,
  })),
};

export function captureLayout(
  age: number,
  data: Float32Array,
  rotations: Float32Array,
  health: Float32Array,
  rallies: Float32Array,
  workplaces?: Float32Array,
  technologies?: number,
  shipping?: number[],
  gridPolicy?: number,
): Layout {
  const buildings: Site[] = [];
  for (let id = 0; id < data.length / 4; id++) {
    const [kind, x, z, progress] = data.subarray(id * 4, id * 4 + 4);
    if (progress < 0) continue;
    const setting = workplaces?.[id * WORKPLACE_SIZE + 9] ?? 0;
    buildings.push({
      span: kind === 3 ? setting || crossing(z, rotations[id]).span : undefined,
      mineLevel: kind === 8 && setting ? setting : undefined,
      routes: kind === 16 && setting ? tradeRoutes(setting) : undefined,
      coastal:
        kind === 28 && shipping?.[0] === id
          ? [shipping[1], shipping[2], shipping[3], !!shipping[4]]
          : undefined,
      kind,
      x,
      z,
      rotation: rotations[id],
      progress,
      health: health[id * 2] / health[id * 2 + 1],
      rally: rallies[id * 3]
        ? [rallies[id * 3 + 1], rallies[id * 3 + 2]]
        : undefined,
    });
  }
  return {
    version: field.classic ? 2 : 3,
    seed: mapSeed,
    map: mapKind,
    age,
    buildings,
    technologies: age >= 1 ? technologies : undefined,
    gridPolicy: age >= 5 && gridPolicy ? gridPolicy : undefined,
  };
}

// Move old eastern sites and their rally points with the plain, exactly once.
export function adaptLayout(layout: Layout): Layout {
  if (layout.seed !== undefined) return layout;
  const legacy = layout.version === 1;
  const valley = legacyValley();
  const shift = (x: number, z: number) =>
    x +
    (x > (legacy ? oldRiverX(z) : valley.center(z))
      ? legacy
        ? EAST_SHIFT
        : FRONTIER_SHIFT
      : 0);
  return {
    ...layout,
    version: 2,
    seed: 0,
    map: "river",
    buildings: layout.buildings.map((b) => {
      if (b.kind === 3) {
        if (!legacy) return b;
        // A very oblique old bridge may no longer fit between the new banks.
        const angle = Math.abs(Math.cos(b.rotation)) < 0.92 ? 0 : b.rotation;
        return { ...b, ...crossing(b.z, angle, 0, valley), rotation: angle };
      }
      return {
        ...b,
        x: shift(b.x, b.z),
        rally: b.rally ? [shift(...b.rally), b.rally[1]] : undefined,
      };
    }),
  };
}

/** The page camera and worker must use exactly the same translated town. */
export function demoTown(id: string | null) {
  const age = townAge(id);
  return age >= 0 ? layoutOnMap(townLayout(age), field) : undefined;
}

// Move a copy as a single town. Keep walls, entrances, and adjacent buildings
// together and on the same grid parity. Never drop a land building to make it fit.
export function layoutOnMap(
  saved: Layout,
  target: Battlefield,
): Layout | undefined {
  let layout = adaptLayout(saved);
  const source = layout.map ?? "river";
  // Version 2 seed-zero plans (including the seven town templates) were
  // authored on the wider western bank. Never reuse their old bridge in place.
  const classic = layout.version < 3 && source === "river" && layout.seed === 0;
  const sameSeed = source === target.kind && layout.seed === target.seed;
  const original = sameSeed && classic === target.classic;
  // Keep the crossing rows and custom spans of pre-balance saves when
  // restoring the same river. The old coordinates may now be on dry ground.
  const refit =
    sameSeed && source === "river" && layout.version < 3 && !target.classic;
  if (refit) {
    layout = {
      ...layout,
      version: 3,
      buildings: layout.buildings.map((b) => {
        if (b.kind !== 3) return b;
        const deck = crossing(b.z, b.rotation, 0, target);
        return { ...b, ...deck, span: Math.max(deck.span, b.span ?? 0) };
      }),
    };
  }

  const sites = layout.buildings.filter((b) => b.kind !== 3);
  const home = classic
    ? legacyValley().homeX
    : battlefield(source, layout.seed ?? 0).homeX;
  const bridges: Site[] =
    target.kind !== "river"
      ? []
      : sameSeed
        ? layout.buildings.filter((b) => b.kind === 3)
        : [
            {
              kind: 3,
              ...crossing(13, 0, 0, target),
              rotation: 0,
              progress: 1,
              health: 1,
            },
          ];
  // A town may have mined its original deposits. A fresh battlefield has
  // intact seams, so translate the entire copy away from them before loading.
  // Built-in towns begin on cleared ground, like the original Rail City.
  // Player saves still need a mineral-free site on a new map.
  const minerals =
    original || layout.preset || sites.length > 64
      ? []
      : generateObstacles(target).filter(
          (r) => r.kind !== "tree" && r.kind !== "hut",
        );
  const bounds = sites.map((b) => {
    const cs = Math.cos(b.rotation),
      sn = Math.sin(b.rotation),
      w = halfWidth(b.kind),
      h = BUILDINGS[b.kind].half;
    return {
      cs,
      sn,
      x: b.x,
      z: b.z,
      w,
      h,
      rx: w * Math.abs(cs) + h * Math.abs(sn),
      rz: w * Math.abs(sn) + h * Math.abs(cs),
    };
  });
  function fits(dx: number, dz: number) {
    for (const b of bounds) {
      const x = b.x + dx,
        z = b.z + dz;
      if (Math.max(Math.abs(x) + b.rx, Math.abs(z) + b.rz) > HALF_MAP - 2)
        return false;
      if (
        bridges.some(
          (bridge) =>
            Math.abs(z - bridge.z) < b.rz + 3 &&
            Math.abs(x - bridge.x) < b.rx + (bridge.span ?? MIN_SPAN) / 2,
        )
      )
        return false;
      for (const mineral of minerals) {
        const mx = mineral.x - x,
          mz = mineral.z - z,
          limit = 0.61 + mineral.radius;
        if (Math.abs(mx) > b.rx + 4 || Math.abs(mz) > b.rz + 4) continue;
        if (
          Math.abs(mx * b.cs - mz * b.sn) < b.w + limit &&
          Math.abs(mx * b.sn + mz * b.cs) < b.h + limit
        )
          return false;
      }
      // Test each edge, including the long faces of airports and rotated sites.
      if (target.clearance(x, z) < Math.min(b.w, b.h) + 0.5) return false;
      for (const side of [-1, 1]) {
        for (let i = 0; i <= Math.ceil(2 * b.rx); i++) {
          if (
            target.clearance(x + Math.min(i - b.rx, b.rx), z + side * b.rz) <
            0.5
          )
            return false;
        }
        for (let i = 1; i < 2 * b.rz; i++) {
          if (target.clearance(x + side * b.rx, z + i - b.rz) < 0.5)
            return false;
        }
      }
    }
    return true;
  }
  if (original && fits(0, 0)) return layout;
  // A full Rail City needs the entire western shelf, not just the space
  // behind the starting hut. Align its walls before searching for a dry site.
  const west = Math.min(...bounds.map((b) => b.x - b.rx));
  const east = Math.max(...bounds.map((b) => b.x + b.rx));
  const desired = target.homeX - home;
  const shiftZ =
    target.homeZ - (classic ? -2 : battlefield(source, layout.seed ?? 0).homeZ);
  const shift = target.classic
    ? desired
    : 2 * Math.round(Math.max(-150 - west, Math.min(-24 - east, desired)) / 2);
  // Search near the normal start first, allowing large towns to clear the
  // western map edge, beaches or bends without rearranging individual sites.
  for (let radius = 0; radius <= 80; radius += 2)
    for (let x = -radius; x <= radius; x += 2) {
      const z = radius - Math.abs(x);
      for (const dz of z ? [shiftZ + z, shiftZ - z] : [shiftZ]) {
        const dx = shift + x;
        if (
          west + dx < -HALF_MAP + 2 ||
          east + dx > HALF_MAP - 2 ||
          !fits(dx, dz)
        )
          continue;
        const buildings = sites.map((b): Site => {
          const site = { ...b, x: b.x + dx, z: b.z + dz };
          if (b.rally) {
            const rx = b.rally[0] + dx,
              rz = b.rally[1] + dz;
            site.rally =
              Math.max(Math.abs(rx), Math.abs(rz)) <= EDGE &&
              target.distance(rx, rz) >= 0
                ? [rx, rz]
                : undefined;
          }
          return site;
        });
        buildings.push(...bridges);
        const copy = {
          ...layout,
          version: target.classic ? 2 : 3,
          map: target.kind,
          seed: target.seed,
          buildings,
        };
        if (validLayout(copy)) return copy;
      }
    }
  return undefined;
}

export function validLayout(value: unknown): value is Layout {
  const layout = value as Layout;
  const within = (n: number, limit: number) =>
    Number.isFinite(n) && Math.abs(n) <= limit;
  if (
    (layout?.version !== 1 && layout?.version !== 2 && layout?.version !== 3) ||
    (layout.version === 3 && layout.seed === undefined) ||
    (layout.seed !== undefined &&
      (layout.version === 1 || layout.seed !== layout.seed >>> 0)) ||
    (layout.map !== undefined &&
      (!isMapKind(layout.map) || layout.seed === undefined)) ||
    !Number.isInteger(layout.age) ||
    !AGES[layout.age] ||
    (layout.gridPolicy !== undefined &&
      !(
        layout.age === 5 ? [0, 4] : layout.age === 6 ? [0, 1, 2, 3] : []
      ).includes(layout.gridPolicy)) ||
    (layout.preset !== undefined && layout.preset !== towns[layout.age].id) ||
    (layout.technologies !== undefined &&
      (!Number.isSafeInteger(layout.technologies) ||
        layout.technologies < 0 ||
        layout.technologies > availableProjects(layout.age) ||
        (BigInt(layout.technologies) &
          ~BigInt(availableProjects(layout.age))) !==
          0n)) ||
    !Array.isArray(layout.buildings) ||
    layout.buildings.length > MAX_BUILDINGS
  )
    return false;
  const sites = layout.buildings;
  return (
    sites.filter((b) => b?.coastal !== undefined).length <= 1 &&
    sites.every(
      (b) =>
        b &&
        Number.isInteger(b.kind) &&
        BUILDINGS[b.kind] &&
        (b.kind !== 3 || (layout.map ?? "river") === "river") &&
        layout.age >= buildingAge(b.kind) &&
        (b.span === undefined
          ? b.kind !== 3 || layout.version === 1
          : b.kind === 3 &&
            Number.isInteger(b.span) &&
            b.span % 2 === 0 &&
            b.span >= MIN_SPAN &&
            b.span <= MAX_SPAN) &&
        (b.mineLevel === undefined ||
          (b.kind === 8 &&
            Number.isInteger(b.mineLevel) &&
            b.mineLevel >= 1 &&
            b.mineLevel <= (layout.age >= 5 ? 5 : layout.age >= 4 ? 4 : 3))) &&
        (b.coastal === undefined ||
          (b.kind === 28 &&
            Array.isArray(b.coastal) &&
            b.coastal.length === 4 &&
            validRoute(b.coastal.slice(0, 2)) &&
            Number.isInteger(b.coastal[2]) &&
            b.coastal[2] >= 0 &&
            b.coastal[2] <= 999999 &&
            typeof b.coastal[3] === "boolean")) &&
        (b.trade === undefined ||
          (b.kind === 16 &&
            b.routes === undefined &&
            validRoute(b.trade) &&
            (layout.age >= 5 || Math.max(...b.trade) < 7))) &&
        (b.routes === undefined ||
          (b.kind === 16 &&
            Array.isArray(b.routes) &&
            b.routes.length === 3 &&
            b.routes.every(
              (r) =>
                r === null ||
                (validRoute(r) && (layout.age >= 5 || Math.max(...r) < 7)),
            ) &&
            new Set(b.routes.filter(Boolean).map(String)).size ===
              b.routes.filter(Boolean).length)) &&
        within(b.x, HALF_MAP - (isFort(b.kind) ? 4 : 5)) &&
        within(b.z, HALF_MAP - (isFort(b.kind) ? 4 : 5)) &&
        within(b.rotation, Math.PI * 2 + 0.001) &&
        within(b.progress, 1) &&
        b.progress >= 0 &&
        within(b.health, 1) &&
        b.health > 0 &&
        (b.rally === undefined ||
          (Array.isArray(b.rally) &&
            b.rally.length === 2 &&
            b.rally.every((n) => within(n, EDGE)))),
    ) &&
    sites.filter((b) => b.kind === 4).length <= 1 &&
    sites.filter((b) => b.kind === 35).length <= 1 &&
    sites.some((b) => b.kind === 1 && b.progress === 1)
  );
}
