import { BUILD_LIMIT, MAP_SIZE } from "./map-size";
/** Keep whole resource models and their working margin on dry ground.
 * Mutate coordinates before IDs, navigation, terrain textures and meshes are derived. */
export function placeResourcesOnDryLand<
  T extends { x: number; z: number; radius: number; kind: string },
>(
  nodes: T[],
  riverX: (z: number) => number,
  buildings: { kind: number; x: number; z: number; span?: number }[],
  halfWidth: (z: number) => number = () => 3.6,
) {
  const margin = (r: T) => (r.kind === "tree" ? 1.9 : r.radius * 1.35 + 1);
  const dry = (x: number, z: number, radius: number) => {
    if (
      Math.abs(x) + radius > BUILD_LIMIT ||
      Math.abs(z) + radius > BUILD_LIMIT
    )
      return false;
    if (Math.abs(x - riverX(z)) < halfWidth(z) + 0.8) return false;
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16,
        px = x + Math.cos(a) * radius,
        pz = z + Math.sin(a) * radius;
      if (Math.abs(px - riverX(pz)) < halfWidth(pz) + 0.8) return false;
    }
    return true;
  };
  for (const r of nodes) {
    const radius = margin(r);
    if (dry(r.x, r.z, radius)) continue;
    const side = Math.sign(r.x - riverX(r.z)) || -1,
      origin = { x: r.x, z: r.z };
    let placed = false;
    for (let distance = 1; distance <= MAP_SIZE && !placed; distance++)
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24,
          x = origin.x + Math.cos(a) * distance * side,
          z = origin.z + Math.sin(a) * distance;
        if (Math.sign(x - riverX(z)) !== side || !dry(x, z, radius)) continue;
        if (
          nodes.some(
            (o) =>
              o !== r &&
              Math.hypot(x - o.x, z - o.z) < r.radius + o.radius + 0.6,
          )
        )
          continue;
        if (
          buildings.some(
            (b) =>
              Math.abs(x - b.x) <
                (b.kind === 3
                  ? (b.span ?? 12) / 2 + 2
                  : b.kind === 0
                    ? 3.5
                    : 4.5) +
                  radius &&
              Math.abs(z - b.z) <
                (b.kind === 3 ? 4 : b.kind === 0 ? 3.5 : 4.5) + radius,
          )
        )
          continue;
        r.x = x;
        r.z = z;
        placed = true;
        break;
      }
    if (!placed) throw new Error("No dry resource site for " + r.kind);
  }
}
