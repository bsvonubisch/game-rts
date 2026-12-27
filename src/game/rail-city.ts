import type { Layout } from "./layout";
import { availableProjects } from "./technologies";

// Original valley coordinates. A gate replaces a wall section without moving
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
  // The first pickup depot also hosts the coastal train. Each receiving
  // terminal has its own warehouse, outside the pickup district.
  for (const side of [-1, 1]) {
    const z = side * 20;
    add(28, -98, z);
    if (side === -1)
      buildings[buildings.length - 1].coastal = [0, 6, 400, true];
    add(28, -26, z, Math.PI);
    for (let x = -90; x <= -34; x += 4) add(29, x, z);
    add(27, -14, z);
  }
  // Staff fuel and ore sources before the optional workshops. Every pickup
  // is within 28 of its terminal. The lumber district shares three sawyers.
  for (const x of [-108, -98, -88]) {
    add(x === -98 ? 23 : 8, x, -30);
    add(x === -108 ? 23 : 8, x, -10, Math.PI);
    add(7, x, 30, Math.PI);
  }
  add(14, -98, 40, Math.PI);
  // Spur tips flank the runway. Each pumpjack is within 14 of a tip.
  for (const x of [-74, -38])
    for (let z = -24; z >= -40; z -= 4) add(29, x, z, Math.PI / 2);
  // Two independent feeds cover the full city load, including the airport.
  add(37, -70, -50, Math.PI);
  add(37, -42, -50, Math.PI);
  add(32, -94, -46);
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
    [-26, -50],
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
  encloseTown(add, -118, 60);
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

// Four-unit sections, a watchtower every sixth section and one road gate
// on each side. The eastern approach stays aligned with the river crossing.
export function encloseTown(
  add: (kind: number, x: number, z: number, rotation: number) => void,
  west: number,
  halfDepth: number,
) {
  const section = (i: number, gate: boolean) =>
    i % 6 === 0 ? 5 : gate ? 11 : 10;
  const width = (2 - west) / 4;
  const gateIndex = (n: number) => (n % 6 === 0 ? n + 2 : n);
  for (let i = 0; i < Math.max(width, halfDepth / 2); i++) {
    if (i < width) {
      const kind = section(i, i === gateIndex(width / 2));
      add(kind, west + 4 * i, -halfDepth, 0);
      add(kind, 2 - 4 * i, halfDepth, Math.PI);
    }
    if (i < halfDepth / 2) {
      const z = -halfDepth + i * 4;
      add(section(i, z === 16), 2, z, Math.PI / 2);
      add(section(i, i === gateIndex(halfDepth / 4)), west, -z, -Math.PI / 2);
    }
  }
}
