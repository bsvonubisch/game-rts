import type { Obstacle } from "./world";
import { EAST_SHIFT, FRONTIER_SHIFT, oldRiverX } from "./river";

// Keep the original valley's resource ordering and coordinates for old towns.
export function valleyResources() {
  let seed = 7281;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const obstacles: Obstacle[] = [];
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
      Math.abs(obstacles[i].x - oldRiverX(obstacles[i].z)) < 5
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
    [43, 54],
  ]) {
    for (let i = obstacles.length - 1; i >= 0; i--)
      if (
        obstacles[i].kind === "tree" &&
        Math.hypot(obstacles[i].x - x, obstacles[i].z - z) < 5
      )
        obstacles.splice(i, 1);
    obstacles.push({ x, z, radius: 1.8, kind: "iron" });
  }
  // Append frontier resources so existing gathering orders and layouts keep
  // their node IDs. The eastern sites move together once all original nodes exist.
  for (const [cx, cz] of [
    [-66, -56],
    [-65, -11],
    [-64, 41],
    [-41, 66],
    [2, 62],
    [-19, -65],
    [16, -68],
    [47, -63],
    [65, -41],
    [65, 48],
    [38, 66],
  ]) {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        r = 2 + random() * 7;
      obstacles.push({
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        radius: 1.25,
        kind: "tree",
      });
    }
  }
  for (const [x, z, kind] of [
    [-66, -33, "iron"],
    [-62, 21, "rock"],
    [-58, 24, "rock"],
    [-65, 64, "bronze"],
    [-22, 61, "iron"],
    [14, 58, "rock"],
    [-42, -68, "rock"],
    [-3, -61, "bronze"],
    [48, -44, "iron"],
    [63, -63, "rock"],
    [68, -61, "rock"],
    [58, -30, "bronze"],
    [60, 35, "rock"],
    [64, 34, "rock"],
    [57, 62, "iron"],
    [50, 59, "bronze"],
  ] as const)
    obstacles.push({ x, z, radius: 1.8, kind });
  // A stand of timber near the eastern clearing gives the rival a short first haul.
  for (const [x, z] of [
    [69, -5],
    [72, -2],
    [67, -7],
    [71, -9],
    [74, -6],
    [65, -4],
  ])
    obstacles.push({ x, z, radius: 1.25, kind: "tree" });
  // Append deposits to preserve existing node IDs and keep the town clear.
  for (const [x, z] of [
    [-35, -29],
    [-49, 35],
    [9, 46],
    [9, -44],
    [50, -22],
    [60, 54],
  ])
    obstacles.push({ x, z, radius: 1.75, kind: "sulfur" });
  for (const [x, z] of [
    [-25, 24],
    [-41, -9],
    [-55, 47],
    [11, -31],
    [44, 34],
    [58, -34],
    [68, 9],
  ])
    obstacles.push({ x, z, radius: 1.75, kind: "coal" });
  // Frontier quarries are shared, finite deposits, including the stone for fortifications.
  for (const [x, z] of [
    [56, -42],
    [61, -44],
    [70, 55],
    [-60, -48],
    [-55, -46],
    [-68, 54],
  ])
    obstacles.push({ x, z, radius: 1.8, kind: "rock" });
  for (const node of obstacles)
    if (node.x > oldRiverX(node.z)) node.x += EAST_SHIFT;

  const frontierStart = obstacles.length;
  // Fill the expanded frontier without renumbering the original deposits.
  for (const [cx, cz] of [
    [-95, -86],
    [-90, -44],
    [-99, 2],
    [-95, 54],
    [-76, 95],
    [-35, 87],
    [2, 100],
    [27, 82],
    [-48, -99],
    [-8, -89],
    [18, -103],
    [69, -96],
    [98, -78],
    [101, 73],
    [64, 89],
    [90, 99],
  ]) {
    for (let i = 0; i < 9; i++) {
      const a = 2.4 * i,
        r = 2 + random() * 8;
      obstacles.push({
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        radius: 1.25,
        kind: "tree",
      });
    }
  }
  for (const [x, z, kind] of [
    [-101, -68, "coal"],
    [-85, -12, "iron"],
    [-101, 28, "rock"],
    [-89, 78, "sulfur"],
    [-58, 97, "iron"],
    [-11, 84, "bronze"],
    [-69, -96, "rock"],
    [-23, -98, "sulfur"],
    [7, -100, "coal"],
    [91, -99, "iron"],
    [64, -74, "coal"],
    [105, 54, "rock"],
    [77, 80, "sulfur"],
    [102, 92, "bronze"],
  ] as const)
    obstacles.push({ x, z, radius: 1.8, kind });
  for (const node of obstacles.slice(frontierStart))
    if (node.x > 50) node.x += FRONTIER_SHIFT;

  // Timber pockets and remote deposits reward scouting beyond the old valley.
  for (const [cx, cz, kind] of [
    [-122, -113, "iron"],
    [-125, -62, "coal"],
    [-121, 20, "bronze"],
    [-122, 100, "rock"],
    [-69, 122, "coal"],
    [-21, 120, "sulfur"],
    [-81, -124, "rock"],
    [2, -121, "iron"],
    [88, 118, "bronze"],
    [104, -121, "sulfur"],
  ] as const) {
    obstacles.push({ x: cx, z: cz, radius: 1.8, kind });
    for (let i = 0; i < 8; i++) {
      const a = 2.4 * i,
        r = 5 + random() * 6;
      obstacles.push({
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        radius: 1.25,
        kind: "tree",
      });
    }
  }

  return obstacles;
}
