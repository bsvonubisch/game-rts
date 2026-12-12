import { HALF_MAP, EDGE } from "../world/map-size";
import { AGES } from "./ages";
import { BUILDINGS } from "./buildings";
import { isFort } from "./roster";
import { startingBuildings } from "../world/world";

type Site = {
  kind: number;
  x: number;
  z: number;
  rotation: number;
  progress: number;
  health: number;
  rally?: [number, number];
};
export type Layout = { version: 1; age: number; buildings: Site[] };

// A ready-made version of the riverside town, available before the first save.
export const ironTown: Layout = {
  version: 1,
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
): Layout {
  const buildings: Site[] = [];
  for (let id = 0; id < data.length / 4; id++) {
    const [kind, x, z, progress] = data.subarray(id * 4, id * 4 + 4);
    if (progress < 0) continue;
    buildings.push({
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
  return { version: 1, age, buildings };
}

export function validLayout(value: unknown): value is Layout {
  const layout = value as Layout;
  const within = (n: number, limit: number) =>
    Number.isFinite(n) && Math.abs(n) <= limit;
  if (
    layout?.version !== 1 ||
    !Number.isInteger(layout.age) ||
    !AGES[layout.age] ||
    !Array.isArray(layout.buildings) ||
    layout.buildings.length > 64
  )
    return false;
  const sites = layout.buildings;
  return (
    sites.every(
      (b) =>
        b &&
        Number.isInteger(b.kind) &&
        BUILDINGS[b.kind] &&
        ((b.kind !== 8 && b.kind < 10) || layout.age >= 2) &&
        (b.kind !== 9 || layout.age >= 1) &&
        (b.kind < 13 || layout.age >= 3) &&
        (b.kind < 15 || layout.age >= 4) &&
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
