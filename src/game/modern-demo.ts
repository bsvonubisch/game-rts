import type { Layout } from "./layout";
import { availableProjects } from "./technologies";

// Fixed Frontier Valley scenario shared by the browser benchmark and the
// optional demo. It never writes to the player's saved layout.
export const cityPopulation = 400;
export const cityMix = [
  3, 4, 19, 17, 22, 3, 11, 15, 4, 3, 5, 16, 14, 10, 13, 18,
];

export const isModernDemo = (
  params: URLSearchParams,
  map: string,
  seed: number,
) => params.get("demo") === "modern" && map === "river" && seed === 0;

// Station one formation per street. Keep the railway and bridge approach
// clear. The benchmark deliberately packs the same roster into one crowd.
const streets = [
  -13, -11, -25, 1, -23, -35, -1, 3, -37, -47, -49, 9, 21, 31, 41, 51,
];
export function cityFormation(index: number) {
  const row = index % cityMix.length,
    column = Math.floor(index / cityMix.length);
  return { kind: cityMix[row], x: -111 + column * 5.5, z: streets[row] };
}

// Fill all 256 slots, with a working freight line, a staffed downtown,
// apartments, utilities, a perimeter and the map's own fitted bridge.
export function modernCity(bridge: Layout["buildings"][number]): Layout {
  const buildings: Layout["buildings"] = [];
  function add(kind: number, x: number, z: number, rotation = 0) {
    buildings.push({
      kind,
      x,
      z,
      rotation,
      progress: 1,
      health: 1,
      mineLevel: kind === 8 ? 5 : undefined,
      routes: kind === 16 ? [[0, 1], null, null] : undefined,
    });
  }
  const district = [
    [0, 25, 37, 25, 0, 25, 32, 25, 0, 25],
    [5, 35, 25, 34, 25, 9, 25, 19, 36, 5],
    [2, 25, 0, -1, -1, -1, 0, 12, 2, 6],
    [14, 7, 0, -1, -1, -1, 0, 15, 24, 13],
    [8, 7, 17, 18, 23, 25, 14, 7, 1, 4],
    [23, 8, 7, 0, 25, 0, 25, 27, 22, 32],
    [0, 25, 0, 25, 0, 25, 0, 16, 26, 9],
    [25, 0, 25, 0, 25, 0, 25, 20, 30, 31],
    [5, 25, 0, 25, 0, 25, 0, 25, 0, 5],
    [0, 25, 0, 25, 0, 25, 0, 25, 0, 25],
  ];
  district.forEach((row, j) =>
    row.forEach(
      (k, i) =>
        k >= 0 &&
        add(
          k,
          -112 + 12 * i,
          j < 5 ? -54 + 12 * j : 16 + 10 * (j - 5),
          j < 5 ? 0 : Math.PI,
        ),
    ),
  );
  // The full-length runway spans six lots, with a row of approach lights.
  add(33, -64, -24);
  for (const z of [-32, -28, -24, -20, -16]) add(19, -82, z);
  add(28, -110, 6);
  for (let x = -104; x <= -16; x += 4) add(29, x, 6);
  add(28, -10, 6);
  add(21, -10, 36);
  add(19, -22, 36);
  for (let x = -122; x <= 6; x += 4)
    for (const z of [-64, 64]) add(x === -58 ? 11 : 10, x, z);
  for (let z = -60; z <= 60; z += 4)
    for (const x of [-122, 6]) add(z === 12 ? 11 : 10, x, z, Math.PI / 2);
  buildings.push(bridge);
  return {
    version: 2,
    map: "river",
    seed: 0,
    age: 6,
    technologies: availableProjects(6),
    buildings,
  };
}
