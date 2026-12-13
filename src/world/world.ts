import {
  crossing,
  homeShift,
  field,
  fordDistance,
  riverHalfWidth,
  riverX,
} from "./river";
export { riverX, riverHalfWidth };
import type { Battlefield } from "./battlefields";
import { frontierResources } from "./frontier-resources";
import { valleyResources } from "./valley-resources";
import { placeResourcesOnDryLand } from "./resource-placement";
import { GRID_SIZE, EDGE, BUILD_LIMIT, cellIndex } from "./map-size";
export { MAP_SIZE, GRID_SIZE } from "./map-size";
export type Obstacle = {
  x: number;
  z: number;
  radius: number;
  kind: "tree" | "rock" | "bronze" | "iron" | "coal" | "sulfur" | "hut";
};
export function height(x: number, z: number) {
  const h =
    0.32 * Math.sin(x * 0.095) * Math.cos(z * 0.11) +
    0.12 * Math.sin(z * 0.23 + x * 0.08);
  const d = field.distance(x, z);
  const bank = Math.max(0, Math.min(1, (d + 0.8) / 1.3));
  if (d >= 0.5) return h;
  const bed =
    -0.65 + 0.49 * Math.min(1, Math.max(0, (6 - fordDistance(z)) / 2));
  return bed + (h - bed) * bank * bank * (3 - 2 * bank);
}
export const STARTING_WARRIORS = 5;
export function startingSites(terrain: Battlefield) {
  return [
    { kind: 0, x: terrain.homeX - 9, z: -1, rotation: 0 },
    { kind: 1, x: terrain.homeX, z: -2, rotation: 0 },
    ...(terrain.kind === "river"
      ? [{ kind: 3, ...crossing(13, 0, 0, terrain), rotation: 0 }]
      : []),
  ] as {
    kind: number;
    x: number;
    z: number;
    rotation: number;
    span?: number;
  }[];
}
export function generateObstacles(terrain: Battlefield) {
  if (terrain.kind !== "river") return frontierResources(terrain);
  const nodes = valleyResources();
  placeResourcesOnDryLand(
    nodes,
    terrain.center,
    startingSites(terrain),
    terrain.width,
  );
  return nodes;
}
export const startingBuildings = startingSites(field);
export const obstacles = generateObstacles(field);

export const RESOURCE_CAPACITY = {
  tree: 300,
  rock: 800,
  bronze: 1200,
  iron: 1400,
  sulfur: 720,
  coal: 1200,
};
export const resourceKind = (kind: string) =>
  kind === "tree"
    ? 0
    : kind === "rock"
      ? 1
      : kind === "bronze"
        ? 2
        : kind === "iron"
          ? 3
          : kind === "coal"
            ? 5
            : 4;
export const resourceName = (kind: string) =>
  kind === "tree"
    ? "Wood"
    : kind === "rock"
      ? "Stone"
      : kind === "bronze"
        ? "Bronze"
        : kind === "iron"
          ? "Iron"
          : kind === "coal"
            ? "Coal"
            : "Sulfur";
export const resources = obstacles
  .map((o, obstacleIndex) => ({ ...o, obstacleIndex }))
  .filter(
    (
      o,
    ): o is typeof o & {
      kind: "tree" | "rock" | "bronze" | "iron" | "coal" | "sulfur";
    } => o.kind !== "hut",
  );
export const workerPositions = Array.from({ length: 3 }, (_, i) => ({
  x: homeShift - 3 + (i % 3) * 2.1,
  z: -1 + Math.floor(i / 3) * 2.1,
}));
export const blocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
export const terrainBlocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
for (let gz = 0; gz < GRID_SIZE; gz++) {
  for (let gx = 0; gx < GRID_SIZE; gx++) {
    const x = gx * 2 - EDGE,
      z = gz * 2 - EDGE;
    const water = field.distance(x, z) < 0;
    terrainBlocked[gz * GRID_SIZE + gx] = Number(water);
    blocked[gz * GRID_SIZE + gx] = Number(
      (water && fordDistance(z) >= 4) ||
        obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius + 1) ||
        startingBuildings.some(
          (b) =>
            Math.abs(x - b.x) < (b.kind === 0 ? 3.6 : 4.6) &&
            Math.abs(z - b.z) < (b.kind === 0 ? 3.6 : 4.6),
        ),
    );
  }
}
export function isBlocked(x: number, z: number) {
  if (
    x <= -BUILD_LIMIT ||
    x >= BUILD_LIMIT ||
    z <= -BUILD_LIMIT ||
    z >= BUILD_LIMIT
  )
    return true;
  return !!blocked[cellIndex(x, z)];
}
export function spawnPositions(count: number) {
  const out: { x: number; z: number }[] = [];
  if (count === STARTING_WARRIORS) {
    for (let i = 0; i < count; i++)
      out.push({ x: homeShift - 5 + i * 2.4, z: 6 });
  } else {
    for (let z = -20; z < 48 && out.length < count; z += 2.2) {
      for (let x = -46; x < 20 && out.length < count; x += 2.2) {
        if (!isBlocked(x, z)) out.push({ x, z });
      }
    }
  }
  return out;
}
