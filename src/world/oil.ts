import { knows } from "../game/technologies";
import { terrainBlocked } from "./world";
import { cellIndex, EDGE } from "./map-size";

// Exact same sampled deck as energy::offshore. A well's front door stays on land.
export function oilPlatform(x: number, z: number, a: number, tech: number) {
  if (!knows(tech, 46)) return false;
  const s = Math.sin(a),
    c = Math.cos(a);
  for (const u of [-3, 0, 3])
    for (const v of [-19, -16, -13]) {
      const px = x + u * c + v * s,
        pz = z - u * s + v * c;
      if (
        Math.abs(px) > EDGE ||
        Math.abs(pz) > EDGE ||
        terrainBlocked[cellIndex(px, pz)] !== 1
      )
        return false;
    }
  return true;
}
