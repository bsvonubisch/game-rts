import { placeResourcesOnDryLand } from "./resource-placement";
export const MAP_SIZE = 112;
export const GRID_SIZE = 56;
export type Obstacle = {
  x: number;
  z: number;
  radius: number;
  kind: "tree" | "rock" | "bronze" | "iron" | "hut";
};
export function height(x: number, z: number) {
  const h =
    0.32 * Math.sin(x * 0.095) * Math.cos(z * 0.11) +
    0.12 * Math.sin(z * 0.23 + x * 0.08);
  const d = Math.abs(x - riverX(z));
  const bank = Math.max(0, Math.min(1, (d - 2.8) / 1.3));
  return d < 4.1 ? -0.65 + (h + 0.65) * bank * bank * (3 - 2 * bank) : h;
}
export function riverX(z: number) {
  return 27 + Math.sin(z * 0.065) * 5;
}
let seed = 7281;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
}
export const obstacles: Obstacle[] = [];
const groves = [
  [-30, -20, 17],
  [-31, 27, 13],
  [4, -34, 18],
  [42, -27, 13],
  [43, 35, 12],
  [-40, -42, 10],
];
for (const [cx, cz, n] of groves) {
  for (let i = 0; i < n; i++) {
    const a = random() * Math.PI * 2;
    const r = 3 + random() * 11;
    obstacles.push({
      x: cx + Math.cos(a) * r,
      z: cz + Math.sin(a) * r,
      radius: 1.25,
      kind: "tree",
    });
  }
}
for (const [x, z] of [
  [-18, 7],
  [-20, 11],
  [-16, 14],
  [-21, 17],
  [-15, 8],
  [-22, 5],
])
  obstacles.push({ x, z, radius: 1.25, kind: "tree" });
for (const [x, z, r] of [
  [8, 17, 1.8],
  [10, -9, 2.4],
  [13, -7, 1.8],
  [-18, 20, 2],
  [-20, 18, 1.5],
  [39, 8, 2],
  [-4, -27, 2.5],
])
  obstacles.push({ x, z, radius: r, kind: "rock" });
export const STARTING_WARRIORS = 5;
export const startingBuildings = [
  { kind: 0, x: -19, z: -1, rotation: 0 },
  { kind: 1, x: -10, z: -2, rotation: 0 },
  { kind: 3, x: riverX(13), z: 13, rotation: 0 },
];
// Extra groves and quarry clusters keep the central settlement and crossing open.
for (const [cx, cz] of [
  [-44, 3],
  [-10, 44],
  [16, -43],
  [43, -8],
])
  for (const [dx, dz] of [
    [0, 0],
    [4, 2],
    [-3, 4],
    [1, -4],
    [-4, -3],
    [5, -4],
    [2, 6],
  ])
    obstacles.push({ x: cx + dx, z: cz + dz, radius: 1.25, kind: "tree" });
for (const [x, z] of [
  [-39, -13],
  [-36, -10],
  [-40, 39],
  [-37, 42],
  [17, -31],
  [20, -28],
  [43, 19],
  [47, 22],
])
  obstacles.push({ x, z, radius: 1.8, kind: "rock" });
for (let i = obstacles.length - 1; i >= 0; i--)
  if (
    obstacles[i].kind === "tree" &&
    Math.abs(obstacles[i].x - riverX(obstacles[i].z)) < 5
  )
    obstacles.splice(i, 1);
// Bronze is a deliberately simplified game resource, represented by copper-colored mineral seams.
for (const [x, z] of [
  [6, -18],
  [17, 28],
  [-28, -9],
  [-8, 38],
  [42, -2],
]) {
  for (let i = obstacles.length - 1; i >= 0; i--)
    if (
      obstacles[i].kind === "tree" &&
      Math.hypot(obstacles[i].x - x, obstacles[i].z - z) < 5
    )
      obstacles.splice(i, 1);
  obstacles.push({ x, z, radius: 1.8, kind: "bronze" });
}
// Iron seams are available on both river banks; nearby trees are cleared for access.
for (const [x, z] of [
  [-8, -18],
  [13, 38],
  [-33, 14],
  [43, -17],
  [42, 43],
]) {
  for (let i = obstacles.length - 1; i >= 0; i--)
    if (
      obstacles[i].kind === "tree" &&
      Math.hypot(obstacles[i].x - x, obstacles[i].z - z) < 5
    )
      obstacles.splice(i, 1);
  obstacles.push({ x, z, radius: 1.8, kind: "iron" });
}
placeResourcesOnDryLand(obstacles, riverX, startingBuildings);

export const RESOURCE_CAPACITY = {
  tree: 300,
  rock: 800,
  bronze: 1200,
  iron: 1400,
};
export const resourceKind = (kind: string) =>
  kind === "tree" ? 0 : kind === "rock" ? 1 : kind === "bronze" ? 2 : 3;
export const resourceName = (kind: string) =>
  kind === "tree"
    ? "Wood"
    : kind === "rock"
      ? "Stone"
      : kind === "bronze"
        ? "Bronze"
        : "Iron";
export const resources = obstacles
  .map((o, obstacleIndex) => ({ ...o, obstacleIndex }))
  .filter(
    (o): o is typeof o & { kind: "tree" | "rock" | "bronze" | "iron" } =>
      o.kind !== "hut",
  );
export const workerPositions = Array.from({ length: 3 }, (_, i) => ({
  x: -3 + (i % 3) * 2.1,
  z: -1 + Math.floor(i / 3) * 2.1,
}));
export const blocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
export const terrainBlocked = new Uint8Array(GRID_SIZE * GRID_SIZE);
for (let gz = 0; gz < GRID_SIZE; gz++) {
  for (let gx = 0; gx < GRID_SIZE; gx++) {
    const x = gx * 2 - 55,
      z = gz * 2 - 55;
    const water = Math.abs(x - riverX(z)) < 3.6;
    terrainBlocked[gz * GRID_SIZE + gx] = Number(water);
    blocked[gz * GRID_SIZE + gx] = Number(
      water ||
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
  if (x <= -54 || x >= 54 || z <= -54 || z >= 54) return true;
  return !!blocked[Math.floor((z + 56) / 2) * 56 + Math.floor((x + 56) / 2)];
}
export function spawnPositions(count: number) {
  const out: { x: number; z: number }[] = [];
  if (count === STARTING_WARRIORS) {
    for (let i = 0; i < count; i++) out.push({ x: -5 + i * 2.4, z: 6 });
  } else {
    for (let z = -20; z < 48 && out.length < count; z += 2.2) {
      for (let x = -46; x < 20 && out.length < count; x += 2.2) {
        if (!isBlocked(x, z)) out.push({ x, z });
      }
    }
  }
  return out;
}
