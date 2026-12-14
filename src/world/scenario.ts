import { crossing } from "./river";
import type { Battlefield } from "./battlefields";
import { frontierResources } from "./frontier-resources";
import { valleyResources } from "./valley-resources";
import { placeResourcesOnDryLand } from "./resource-placement";
export function startingSites(terrain: Battlefield) {
  return [
    { kind: 0, x: terrain.homeX - 9, z: terrain.homeZ + 1, rotation: 0 },
    { kind: 1, x: terrain.homeX, z: terrain.homeZ, rotation: 0 },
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
  if (!terrain.classic) return frontierResources(terrain);
  const nodes = valleyResources();
  placeResourcesOnDryLand(
    nodes,
    terrain.center,
    startingSites(terrain),
    terrain.width,
  );
  return nodes;
}
