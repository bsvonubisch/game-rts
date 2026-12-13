import {
  crossing,
  EAST_SHIFT,
  FRONTIER_SHIFT,
  mapSeed,
  riverX,
  oldRiverX,
  MIN_SPAN,
  MAX_SPAN,
} from "../world/river";
import { availableProjects } from "./technologies";
import { HALF_MAP, EDGE } from "../world/map-size";
import { AGES } from "./ages";
import {
  BUILDINGS,
  MAX_BUILDINGS,
  buildingAge,
  GOODS,
  WORKPLACE_SIZE,
  tradeRoutes,
  type TradeRoute,
} from "./buildings";
import { isFort } from "./roster";
import { startingBuildings } from "../world/world";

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
  rally?: [number, number];
};
export type Layout = {
  technologies?: number;
  version: 1 | 2;
  seed?: number;
  age: number;
  buildings: Site[];
};

// A ready-made version of the riverside town, available before the first save.
export const ironTown: Layout = {
  version: 2,
  seed: mapSeed,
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
  ].map((b) => ({ ...b, progress: 1, health: 1 })),
};

export function captureLayout(
  age: number,
  data: Float32Array,
  rotations: Float32Array,
  health: Float32Array,
  rallies: Float32Array,
  workplaces?: Float32Array,
  technologies?: number,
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
    version: 2,
    seed: mapSeed,
    age,
    buildings,
    technologies: age >= 1 ? technologies : undefined,
  };
}

// Move old eastern sites and their rally points with the plain, exactly once.
export function adaptLayout(layout: Layout): Layout {
  if (layout.seed !== undefined) return layout;
  const legacy = layout.version === 1;
  const shift = (x: number, z: number) =>
    x +
    (x > (legacy ? oldRiverX(z) : riverX(z))
      ? legacy
        ? EAST_SHIFT
        : FRONTIER_SHIFT
      : 0);
  return {
    ...layout,
    version: 2,
    seed: mapSeed,
    buildings: layout.buildings.map((b) => {
      if (b.kind === 3) {
        if (!legacy) return b;
        // A very oblique old bridge may no longer fit between the new banks.
        const angle = Math.abs(Math.cos(b.rotation)) < 0.92 ? 0 : b.rotation;
        return { ...b, ...crossing(b.z, angle), rotation: angle };
      }
      return {
        ...b,
        x: shift(b.x, b.z),
        rally: b.rally ? [shift(...b.rally), b.rally[1]] : undefined,
      };
    }),
  };
}

export function validLayout(value: unknown): value is Layout {
  const layout = value as Layout;
  const within = (n: number, limit: number) =>
    Number.isFinite(n) && Math.abs(n) <= limit;
  if (
    (layout?.version !== 1 && layout?.version !== 2) ||
    (layout.seed !== undefined &&
      (layout.version !== 2 || layout.seed !== layout.seed >>> 0)) ||
    !Number.isInteger(layout.age) ||
    !AGES[layout.age] ||
    (layout.technologies !== undefined &&
      (!Number.isInteger(layout.technologies) ||
        layout.technologies < 0 ||
        layout.technologies > availableProjects(layout.age) ||
        (layout.technologies & ~availableProjects(layout.age)) !== 0)) ||
    !Array.isArray(layout.buildings) ||
    layout.buildings.length > MAX_BUILDINGS
  )
    return false;
  const sites = layout.buildings;
  return (
    sites.every(
      (b) =>
        b &&
        Number.isInteger(b.kind) &&
        BUILDINGS[b.kind] &&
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
            b.mineLevel <= (layout.age === 5 ? 5 : layout.age >= 4 ? 4 : 3))) &&
        (b.trade === undefined ||
          (b.kind === 16 &&
            b.routes === undefined &&
            validRoute(b.trade) &&
            (layout.age === 5 || Math.max(...b.trade) < 7))) &&
        (b.routes === undefined ||
          (b.kind === 16 &&
            Array.isArray(b.routes) &&
            b.routes.length === 3 &&
            b.routes.every(
              (r) =>
                r === null ||
                (validRoute(r) && (layout.age === 5 || Math.max(...r) < 7)),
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
    sites.some((b) => b.kind === 1 && b.progress === 1)
  );
}
