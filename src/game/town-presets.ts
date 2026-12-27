import type { Layout } from "./layout";
import { buildingAge } from "./buildings";
import { railCity, encloseTown } from "./rail-city";
import { availableProjects } from "./technologies";
import { legacyValley } from "../world/battlefields";
import { startingSites } from "../world/scenario";

export const towns = [
  {
    id: "stone",
    name: "Timber Village",
    feature:
      "A forester supplies timber while quarry crews bring stone to the storehouse.",
  },
  {
    id: "bronze",
    name: "Copper Crossing",
    feature:
      "Bronze miners, an academy, chariots and three staffed towers guard the growing town.",
  },
  {
    id: "iron",
    name: "Ironhold",
    feature:
      "Cart deliveries link the mines and foresters to storage inside the first city walls.",
  },
  {
    id: "medieval",
    name: "Millhaven",
    feature:
      "A keep guards the western expansion. Three foresters share a sawmill.",
  },
  {
    id: "gunpowder",
    name: "Foundry Town",
    feature:
      "Mixed mines supply the powder mill and smelter. Traders supplement sulfur and iron.",
  },
  {
    id: "industrial",
    name: "Steam Junction",
    feature:
      "Watch pumpjacks supply the tanker line. Oil fires the steam engines and spare timber buys iron at the pier.",
  },
  {
    id: "rail",
    name: "Rail City",
    feature:
      "Tanker trains fuel two power stations. Run an electric railway, exchange timber for metal and launch aircraft.",
  },
] as const;
export type TownId = (typeof towns)[number]["id"];
export const townAge = (demo: string | null) =>
  towns.findIndex((t) => t.id === demo);

// Follow the expanding western district, including on translated maps.
export function townView(age: number, sites?: Layout["buildings"]) {
  const home = sites?.find((b) => b.kind === 1);
  return {
    x: [-20, -21, -34, -46, -58, -48, -48][age] + (home?.x ?? -10) + 10,
    z: (home?.z ?? -2) + 6,
    radius: [58, 72, 86, 90, 93, 93, 93][age],
  };
}

type Site = Layout["buildings"][number];
// Keep the civic center, storehouse and training avenue on the final city grid.
// Pre-rail workshops use shorter cart routes and satellite stores. Replace
// the cottage district with apartments when the two freight lines arrive.
export function townLayout(age: number): Layout {
  const town = towns[age];
  if (!town) throw new RangeError("Unknown town age");
  const bridge = startingSites(legacyValley()).find((b) => b.kind === 3)!;
  const final = railCity({ ...bridge, progress: 1, health: 1 });
  if (age === 6) return final;
  const buildings = final.buildings.filter(
    (b) =>
      buildingAge(b.kind) <= age &&
      (age === 5 ||
        [0, 1, 2, 3, 4, 6, 9, 12, 13, 16, 17, 18].includes(b.kind) ||
        (age >= 3 && b.kind === 15)),
  );
  const layout: Layout = {
    ...final,
    buildings,
    age,
    technologies: availableProjects(age),
    preset: town.id,
  };
  if (age === 5) {
    const terminal = buildings.find((b) => b.coastal);
    if (terminal) terminal.coastal = [0, 3, 300, true];
    return layout;
  }
  function add(kind: number, x: number, z: number, rotation = 0) {
    const site: Site = { kind, x, z, rotation, progress: 1, health: 1 };
    if (kind === 8) site.mineLevel = age === 4 ? 4 : 3;
    buildings.push(site);
    return site;
  }
  const homes = (z: number, ...columns: number[]) => {
    for (const x of columns) add(0, x, z, z > 0 ? Math.PI : 0);
  };
  homes(-1, -27);
  homes(-11, -19);
  if (age < 3) add(7, -10, 10, Math.PI);
  if (age === 0) return layout;

  homes(-11, -11);
  homes(11, -19);
  if (age < 3) add(15, -26, -22);
  add(19, -38, 17);
  add(20, -34, 19);
  add(21, -30, 17);
  if (age === 1) {
    for (const [x, z] of [
      [2, -12],
      [2, 12],
      [-46, 12],
    ])
      add(5, x, z);
    return layout;
  }

  encloseTown(
    add,
    age === 2 ? -70 : age === 3 ? -94 : -118,
    age === 2 ? 36 : 48,
  );
  homes(29, -36, -46, -56, -64);
  homes(11, -45, -55, -63);
  homes(-29, -36, -46, -56);
  add(8, -14, -24);
  add(8, -14, 26, Math.PI);
  if (age === 2) {
    add(7, -26, 22, -Math.PI / 2);
    return layout;
  }

  homes(41, -36, -46, -56, -66);
  if (age === 3) {
    add(1, -80, 8);
    add(14, -76, 20);
    add(7, -86, 30, Math.PI);
    add(7, -74, 30, Math.PI);
    add(7, -86, 18, Math.PI);
    add(8, -26, 32, Math.PI);
    return layout;
  }
  // Future loading terminals start as local goods stores. Keep both
  // approaches open for wagons on either side of the workshop district.
  const market = buildings.find((b) => b.kind === 16)!;
  market.rotation = Math.PI;
  market.routes = [
    [0, 5],
    [1, 3],
    [2, 5],
  ];
  for (const z of [-20, 20]) add(1, -98, z);
  for (const x of [-108, -98, -88]) {
    add(7, x, 30, Math.PI);
    add(8, x, -30);
    add(8, x, -10, Math.PI);
  }
  add(14, -98, 40, Math.PI);
  return layout;
}
