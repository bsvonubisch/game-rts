import type { Battlefield } from "./battlefields";
import type { Obstacle } from "./world";

// Equal starting supplies and mirrored expansion sites. A pair is only
// placed when both ends fit, including the space for a worker at the shore.
export function frontierResources(field: Battlefield) {
  const out: Obstacle[] = [];
  let seed = field.seed ^ 0x4af91;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (field.rivals.length > 1) {
    // Sample a local district once and require it to fit every start.
    const starts = [[field.homeX, field.homeZ], ...field.rivals];
    function district(
      dx: number,
      dz: number,
      kind: Obstacle["kind"],
      radius = 1.8,
    ) {
      const spots = starts.map(([x, z]) => ({
        x: x + (x > 0 ? -dx : dx),
        z: z + dz,
        kind,
        radius,
      }));
      if (
        spots.some(
          (s) =>
            field.clearance(s.x, s.z) < 5 ||
            out.some(
              (o) =>
                Math.hypot(s.x - o.x, s.z - o.z) < radius + o.radius + 0.65,
            ),
        )
      )
        return;
      out.push(...spots);
    }
    district(-14, 9, "rock");
    district(-27, -12, "rock");
    district(-9, 9, "tree", 1.25);
    district(-12, 14, "tree", 1.25);
    district(-7, 5, "tree", 1.25);
    for (const [i, k] of (
      ["rock", "bronze", "iron", "coal", "sulfur"] as const
    ).entries()) {
      for (const [dx, dz] of [
        [-53 + i * 19, 46],
        [46, -48 + i * 17],
        [-39 + i * 18, -51],
        [-69, 20 - i * 10],
        [24 - i * 13, 69],
      ]) {
        district(dx + (random() - 0.5) * 9, dz + (random() - 0.5) * 9, k);
      }
    }
    for (const [x, z] of [
      [-32, 12],
      [-45, -34],
      [13, -34],
      [27, 35],
      [-64, 52],
      [64, -14],
      [21, -68],
      [-29, 68],
    ]) {
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4 + random() * 0.32,
          r = 3 * Math.sqrt(i) + random();
        district(x + Math.cos(a) * r, z + Math.sin(a) * r, "tree", 1.25);
      }
    }
    outerResources(field, out, random);
    return out;
  }
  function pair(x: number, z: number, kind: Obstacle["kind"], radius = 1.8) {
    if (Math.abs(x) > 137 || Math.abs(z) > 137 || x < radius + 0.7) return;
    // Keep approaches free, even when the groves move on shuffled terrain.
    if (
      x < 34 &&
      (field.fronts.some(([row]) => Math.abs(row - z) < 6) ||
        (field.kind === "river" &&
          (field.fordDistance(z) < 8 || Math.abs(z - 13) < 9)))
    )
      return;
    for (const side of [-1, 1]) {
      const px = x * side;
      if (
        field.clearance(px, z) < 5 ||
        out.some(
          (o) => Math.hypot(o.x - px, o.z - z) < o.radius + radius + 0.65,
        )
      )
        return;

      for (let j = 0; j < 20; j++) {
        const a = (j * Math.PI) / 10;
        if (field.clearance(px + 4 * Math.cos(a), z + 4 * Math.sin(a)) < 1)
          return;
      }
    }
    for (const side of [-1, 1]) out.push({ x: x * side, z, kind, radius });
  }
  // Match first trips to both storehouse doors. Keep a second quarry on
  // dry land even when the coast or lake removes a distant expansion site.
  pair(98, 7, "rock");
  pair(111, -14, "rock");
  pair(116, -6, "rock");
  for (const [x, z] of [
    [93, 7],
    [96, 12],
    [97, 3],
    [91, 12],
  ])
    pair(x, z, "tree", 1.25);
  // Twin Harbors cuts into both outer quarries. Pull those two pairs
  // inland without changing the deposits used by the opening workers.
  const coastal = field.kind === "coast";
  // Resource belts outside the rival perimeter and clear of the Iron town.
  for (const [x, z, k] of [
    [105, -11, "rock"],
    [109, -9, "rock"],
    [113, 16, "rock"],
    [111, 20, "rock"],
    [102, -24, "bronze"],
    [91, 53, "bronze"],
    [114, 5, "iron"],
    [69, -43, "iron"],
    [51, 27, "coal"], // clear the southern tower in the Iron town
    [109, 36, "sulfur"],
    [116, -40, "sulfur"],
    [117, 46, "coal"],
    [52, -18, "bronze"],
    [45, -6, "rock"],
    [41, 44, "iron"],
    [54, coastal ? 70 : 77, "rock"],
    [83, 85, "coal"],
    [114, 98, "iron"],
    [124, 118, "bronze"],
    [27, 121, "sulfur"],
    [88, -108, "iron"],
    [coastal ? 106 : 113, coastal ? -92 : -88, "rock"],
    [30, -107, "coal"],
    [45, -70, "sulfur"],
  ] as const)
    pair(x, z, k);
  // Both shores and flanks offer reasons to expand away from the first depot.
  for (const [x, z, k] of [
    [8, 4, "rock"],
    [12, 7, "rock"],
    [10, 15, "iron"],
    [6, 64, "bronze"],
    [12, 67, "rock"],
    [9, 72, "rock"],
    [7, 94, "coal"],
    [6, -54, "iron"],
    [13, -52, "rock"],
    [9, -46, "rock"],
    [18, -30, "sulfur"],
    [34, 26, "coal"],
    [9, -77, "bronze"],
    [35, 63, "sulfur"],
  ] as const)
    pair(x, z, k);
  for (const [cx, cz, n] of [
    [106, 5, 12],
    [117, -22, 13],
    [117, 30, 11],
    [79, 59, 12],
    [49, 38, 10],
    [52, -32, 9],
    [42, 4, 8],
    [30, 84, 12],
    [104, 76, 15],
    [61, 117, 15],
    [121, 122, 10],
    [53, -79, 14],
    [116, -63, 12],
    [99, -122, 10],
    [22, -115, 15],
    [125, -109, 12],
    [19, 35, 10],
    [13, -16, 10],
    [13, 112, 12],
    [25, -84, 9],
    [71, -54, 11],
    [126, 54, 10],
    [59, 90, 8],
    [53, -119, 12],
    [104, -55, 9],
    [123, -3, 9],
  ]) {
    // Vary the woods and gaps between them without moving the starting supplies.
    const spread = Math.abs(cz) > 63 || cx < 38 ? 23 : 0;
    const dx = (random() - 0.5) * spread,
      dz = (random() - 0.5) * spread;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + random() * 0.35,
        r = 2.65 * Math.sqrt(i) + random();
      const x = cx + dx + Math.cos(a) * r,
        z = cz + dz + Math.sin(a) * r;
      if (x > 56 && x < 101 && z > -40 && z < 48) continue;
      pair(x, z, "tree", 1.25);
    }
  }
  outerResources(field, out, random);
  return out;
}

// Add satellite groves and exposed veins outside even the Rail City
// perimeter. Append after the original supply plots to keep their IDs stable.
// Reject an entire set if any side would get a blocked or missing deposit.
function outerResources(
  field: Battlefield,
  out: Obstacle[],
  random: () => number,
) {
  const starts = [[field.homeX, field.homeZ], ...field.rivals];
  const free = starts.length > 2;
  const ores = [
    "rock",
    "bronze",
    "iron",
    "coal",
    "sulfur",
    "rock",
    "iron",
    "bronze",
    "coal",
    "sulfur",
  ] as const;
  const count = free ? 7 : ores.length;
  for (let i = 0; i < count; i++) {
    for (let trial = 0; trial < 80; trial++) {
      const along = free ? random() * 98 - 48 : random() * 103 + 31;
      const row = free
        ? 68 + random() * 5
        : (i % 2 ? 1 : -1) * (78 + random() * 53);
      const tryPlace = (kind: Obstacle["kind"], dx: number, dz: number) => {
        const radius = kind === "tree" ? 1.25 : 1.8;
        const batch = starts.map(([x, z]) => ({
          x: free
            ? x + (x > 0 ? -1 : 1) * (along + dx)
            : Math.sign(x) * (along + dx),
          z: free
            ? z + Math.sign(z) * (field.kind === "triad" ? -1 : 1) * (row + dz)
            : row + dz,
          kind,
          radius,
        }));
        if (
          batch.some(
            (p) =>
              field.clearance(p.x, p.z) < 6 ||
              starts.some(([, z]) => Math.abs(p.z - z) < 67) ||
              out.some(
                (o) =>
                  Math.hypot(p.x - o.x, p.z - o.z) < radius + o.radius + 1.25,
              ),
          )
        )
          return false;
        out.push(...batch);
        return true;
      };
      if (!tryPlace(ores[i], 0, 0)) continue;
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4 + i,
          r = 5 + 3 * random();
        tryPlace("tree", Math.cos(a) * r, Math.sin(a) * r);
      }
      break;
    }
  }
}
