import type { Layout } from "./layout";
import { availableProjects } from "./technologies";

// Frontier Valley, seed zero. A gate replaces a wall section without moving
// either of the adjacent towers. All tracks run west-east at four-unit pitch.
export function railCity(bridge: Layout["buildings"][number]): Layout {
  const buildings: Layout["buildings"] = [];
  function add(kind: number, x: number, z: number, rotation = 0) {
    buildings.push({
      kind,
      x,
      z,
      rotation,
      health: 1,
      progress: 1,
      mineLevel: kind === 8 ? 5 : undefined,
      routes:
        kind === 16
          ? [
              [7, 3],
              [4, 3],
              [0, 5],
            ]
          : undefined,
    });
  }
  add(0, -19, -1);
  add(1, -10, -2);
  buildings.push(bridge);
  // Both source terminals serve only local workplaces. Each receiving
  // terminal has its own warehouse, outside the pickup district.
  for (const side of [-1, 1]) {
    const z = side * 20;
    add(28, -98, z);
    add(28, -26, z, Math.PI);
    for (let x = -90; x <= -34; x += 4) add(29, x, z);
    add(27, -14, z);
  }
  // Staff fuel and ore sources before the optional workshops. Every pickup
  // is within 16 of its terminal. The lumber district shares three sawyers.
  for (const x of [-108, -98, -88]) {
    add(x === -98 ? 23 : 8, x, -30);
    add(x === -108 ? 23 : 8, x, -10, Math.PI);
    add(7, x, 30, Math.PI);
  }
  add(14, -98, 40, Math.PI);
  // A single power station covers both plants and both yards.
  add(32, -60, 10);
  for (const x of [-72, -48]) {
    add(22, x, 10, -Math.PI / 2);
    add(26, x, 0, Math.PI / 2);
  }
  for (const [kind, x] of [
    [2, -34],
    [6, -46],
    [12, -58],
    [13, -70],
  ])
    add(kind, x, -10, Math.PI);
  add(33, -56, -34);
  add(34, -84, 40);
  add(24, -28, 46);
  // Iron-rich shafts near storage supplement the mixed loads on the trains.
  for (const [x, z] of [
    [-14, -54],
    [-26, -44],
    [-14, 32],
    [-26, 32],
    [-108, 10],
  ]) {
    add(8, x, z);
    buildings[buildings.length - 1].mineLevel = x === -108 || z === -54 ? 3 : 4;
  }
  add(35, -82, -44);
  for (const [x, z] of [
    [-104, -46],
    [-56, -50],
    [-14, -44],
    [-102, 0],
    [-60, 0],
    [-20, 10],
    [-108, 48],
    [-56, 50],
    [-14, 46],
  ])
    add(36, x, z);
  // Face the hospital onto the central avenue, clear of the government hall.
  add(9, -36, 0, Math.PI / 2);
  // Research, processing and the trading square.
  for (const [kind, x, z] of [
    [4, -34, 10],
    [15, -26, -32],
    [16, -14, -32],
    [17, -88, 10],
    [18, -98, 10],
  ])
    add(kind, x, z);
  for (const x of [-76, -66, -56, -46, -36]) {
    add(25, x, 30);
    if (x !== -56) add(25, x, 42, Math.PI);
  }
  // A pair of apartments on each side of the northern watch station.
  for (const x of [-82, -72, -46, -36]) add(25, x, 52, Math.PI);
  for (const [kind, x, z] of [
    [19, -40, 36],
    [19, -70, 36],
    [20, -56, 42],
    [21, -60, 40],
    [21, -52, 40],
    [30, -56, 36],
    [31, -32, 36],
  ])
    add(kind, x, z);
  for (let i = 0; i < 30; i++) {
    const kind = i % 6 === 0 ? 5 : i === 15 ? 11 : 10;
    add(kind, -118 + 4 * i, -60);
    add(kind, 2 - 4 * i, 60, Math.PI);
    const vertical = i % 6 === 0 ? 5 : i === 19 ? 11 : 10;
    add(vertical, 2, -60 + i * 4, Math.PI / 2);
    add(i % 6 === 0 ? 5 : i === 15 ? 11 : 10, -118, 60 - i * 4, -Math.PI / 2);
  }
  return {
    version: 2,
    seed: 0,
    map: "river",
    age: 6,
    technologies: availableProjects(6),
    buildings,
    preset: "rail",
  };
}
