import {
  IRON_BUILDINGS,
  MEDIEVAL_BUILDINGS,
  INDUSTRIAL_BUILDINGS,
  GUNPOWDER_BUILDINGS,
} from "./ages";
import { knows } from "./technologies";
export function hasBuilding(words: readonly number[], kind: number) {
  return ((words[kind >>> 5] ?? 0) & (1 << (kind & 31))) !== 0;
}
// Mirrors the worker cargo and per-trip amounts in simulation/workplaces.rs.
export const WORKPLACE_SIZE = 10;
// Keep in sync with MAX_BUILDINGS in simulation/lib.rs.
export const MAX_BUILDINGS = 256;
export function staffing(kind: number, data: Float32Array, at: number) {
  const capacity =
    kind === 8
      ? Math.min(4, data[at + 9])
      : kind === 23
        ? 4
        : kind === 28
          ? 2
          : 3;
  let count = 0;
  for (let i = 0; i < capacity; i++) if (data[at + 1 + 2 * i] >= 0) count++;
  return { capacity, count };
}
export const MINE_CARGO = 5;
export const COAL_LOAD = MINE_CARGO + 5;
export const MINE_LOADS = [
  [0, 10, 0, 0, 0],
  [0, 6, 4, 0, 0],
  [0, 4, 3, 3, 0],
  [0, 3, 2, 2, 3],
  [0, 2, 1, 1, 2, 4],
  [0, 0, 0, 0, 0, 10],
] as const;
export const MINE_UPGRADES = [
  [60, 40, 0, 0],
  [120, 80, 0, 0],
  [160, 120, 0, 60],
  [220, 160, 0, 90],
] as const;
export const GOODS = [
  "Wood",
  "Stone",
  "Bronze",
  "Iron",
  "Gunpowder",
  "Sulfur",
  "Metal",
  "Coal",
];
export const RAW_GOODS = ["Wood", "Stone", "Bronze", "Iron", "Sulfur", "Coal"];
export const IMPORT_LOTS = [20, 15, 10, 6, 5, 9, 4, 12];
export const TRADE_LOTS = [20, 15, 10, 8, 5, 12, 4, 12];
export type TradeRoute = [number, number];
// Each of the three positions uses six bits in the workplace settings field.
export function tradeRoutes(setting: number) {
  return [0, 6, 12].map((shift): TradeRoute | null => {
    const route = ((setting >> shift) & 63) - 1;
    return route < 0
      ? null
      : [Math.floor(route / GOODS.length), route % GOODS.length];
  });
}
export const STATUE_BRONZE = 30;
export const decoration = (kind: number) =>
  (kind >= 19 && kind <= 21) || kind === 30 || kind === 31;
export function loadLabel(cargo: number) {
  return MINE_LOADS[cargo - MINE_CARGO]
    .map((n, i) => (n ? n + " " + RAW_GOODS[i].toLowerCase() : ""))
    .filter(Boolean)
    .join(", ");
}
// The same production site can change its name and work as the town advances.
export function workplaceActivity(
  kind: number,
  age: number,
  setting: number,
  stock: number[],
  cargo: number,
) {
  switch (kind) {
    case 7:
      return "Forester · Tending trees";
    case 8:
      return "Mining · " + loadLabel(cargo);
    case 14:
      return "Sawyer · Milling timber";
    case 16:
      return setting
        ? "Trader · Assigned to trade"
        : "Trader · Choose a trade route";
    case 17:
      return stock[5] >= 10 ? "Refining sulfur" : "Waiting for sulfur";
    case 18:
      return stock[3] >= 10
        ? age >= 5
          ? "Steelworker · Refining iron"
          : "Smelting iron"
        : "Waiting for iron";
    case 23:
      return "Coal miner · Extracting coal";
    case 28:
      return setting === 2
        ? "Train crew · Moving freight"
        : setting === 1
          ? "Train crew · Receiving freight"
          : "Train crew · Awaiting freight";
    default:
      return "Working";
  }
}
export const BUILDINGS = [
  {
    name: "Hut",
    wood: 40,
    stone: 20,
    half: 3,
    description: "Provides housing for your settlement.",
  },
  {
    name: "Storehouse",
    wood: 60,
    stone: 30,
    half: 4,
    description: "Drop off resources and train new workers.",
  },
  {
    name: "Training grounds",
    wood: 100,
    stone: 60,
    half: 4,
    description: "Train warriors and ranged units. Spearmen unlock in Bronze.",
  },
  {
    name: "Earthen causeway",
    wood: 80,
    stone: 30,
    half: 6,
    description: "Connect both river banks. Opens when construction finishes.",
  },
  {
    name: "Government hall",
    wood: 120,
    stone: 80,
    half: 4,
    description: "Lead your settlement and research the next age.",
  },
  {
    name: "Defense tower",
    wood: 160,
    stone: 100,
    half: 3,
    description:
      "Houses four archers. From the Iron Age, drag to connect towers or upgrade a wall.",
  },
  {
    name: "Stable",
    wood: 120,
    stone: 60,
    half: 4,
    description:
      "Train chariots in Bronze, then cavalry and freight carts in Iron.",
  },
  {
    name: "Forester’s lodge",
    wood: 80,
    stone: 40,
    half: 4,
    description: "Each forester plants and harvests one tree per load of wood.",
  },
  {
    name: "Deep mine",
    wood: 160,
    stone: 120,
    half: 4,
    description:
      "Starts with stone and one worker. Upgrade for bronze, iron and sulfur, adding one miner each time.",
  },
  {
    name: "Healer’s house",
    wood: 100,
    stone: 60,
    half: 4,
    description:
      "Train healers who follow allies and speed up recovery between fights.",
  },
  {
    name: "Stone wall",
    wood: 5,
    stone: 30,
    half: 2,
    description:
      "Drag between towers and forts. Click a gate to replace it with a wall. Tab switches corners.",
  },
  {
    name: "Gatehouse",
    wood: 40,
    stone: 60,
    half: 2,
    description: "Click a wall or drag a gated line. Friendly units can pass.",
  },
  {
    name: "Siege workshop",
    wood: 160,
    stone: 100,
    half: 4,
    description:
      "Train rams and Medieval trebuchets to destroy raider outposts.",
  },
  {
    name: "Keep",
    wood: 220,
    stone: 300,
    half: 4,
    description:
      "Train knights and station up to four existing crossbow guards. Range 18.",
  },
  {
    name: "Sawmill",
    wood: 160,
    stone: 80,
    half: 4,
    description:
      "Up to three sawyers speed up timber production at lodges within 20 units.",
  },
  {
    name: "Academy",
    wood: 220,
    stone: 180,
    half: 4,
    description:
      "Train researchers and choose new technologies from Bronze onward. Earlier discoveries stay available.",
  },
  {
    name: "Trading post",
    wood: 140,
    stone: 100,
    half: 4,
    description:
      "Set up to three trade routes. Assign one worker for each simultaneous exchange.",
  },
  {
    name: "Powder mill",
    wood: 160,
    stone: 120,
    half: 4,
    description: "Assign up to three workers to refine sulfur into gunpowder.",
  },
  {
    name: "Smelter",
    wood: 180,
    stone: 140,
    half: 4,
    description:
      "Three steelworkers refine iron into metal for Industrial advancement and vehicle production.",
  },
  {
    name: "Banner",
    wood: 10,
    stone: 0,
    half: 1,
    description: "Mark a road, gate or plaza with your settlement’s flag.",
  },
  {
    name: "Bronze statue",
    wood: 0,
    stone: 20,
    half: 1,
    description: "A cast bronze monument on a stone plinth.",
  },
  {
    name: "Flower bed",
    wood: 5,
    stone: 5,
    half: 1,
    description: "Plant a small bed of wildflowers.",
  },
  {
    name: "Factory",
    wood: 240,
    stone: 180,
    half: 4,
    description:
      "Assemble vehicles here. Modern power stations supply the whole city.",
  },
  {
    name: "Coal mine",
    wood: 180,
    stone: 120,
    half: 4,
    description:
      "Four coal miners extract fuel for vehicles and freight trains. Each load carries 10 coal.",
  },
  {
    name: "Telegraph office",
    wood: 140,
    stone: 90,
    half: 4,
    description:
      "Extends raid warnings by 24 units once completed. Extra offices do not stack.",
  },
  {
    name: "Apartment block",
    wood: 180,
    stone: 180,
    half: 4,
    description: "Room for 24 people.",
  },
  {
    name: "Construction yard",
    wood: 210,
    stone: 160,
    half: 4,
    description:
      "Automatically repairs nearby buildings and speeds construction and repairs by 50% within 33 units. Vehicles respond within 54 units and return here.",
  },
  {
    name: "Warehouse",
    wood: 200,
    stone: 140,
    half: 4,
    description:
      "Accepts deliveries and increases hauling speed by 30%. Additional warehouses expand coverage without increasing speed.",
  },
  {
    name: "Railway depot",
    wood: 240,
    stone: 180,
    half: 4,
    description:
      "Connect one depot to the freight pier for bulk imports. Staff two connected depots for local pickup within 28 of a source.",
  },
  {
    name: "Railway track",
    wood: 8,
    stone: 4,
    half: 2,
    description:
      "Drag between depots. Extend a branch to collect within 14 of its end. Trucks can drop off there.",
  },
  {
    name: "Memorial fountain",
    wood: 10,
    stone: 40,
    half: 1,
    description: "A two-tier fountain for streets and squares.",
  },
  {
    name: "Torchbearer statue",
    wood: 0,
    stone: 60,
    half: 1,
    description: "A carved stone figure holding a gilded torch.",
  },
  {
    name: "Power station",
    wood: 320,
    stone: 260,
    half: 4,
    description:
      "Provides 24 MW citywide, rising to 60 MW with oil. Extra stations add capacity. Defense systems have emergency backup.",
  },
  {
    name: "Airport",
    wood: 360,
    stone: 280,
    half: 8,
    halfWidth: 16,
    description:
      "Build drones, two reusable strike planes and one four-seat helicopter. All airports share the fleet limit. Idle planes and helicopters return to park.",
  },
  {
    name: "Radar station",
    wood: 320,
    stone: 260,
    half: 4,
    description:
      "Reveals the entire map and all rival activity on the minimap while at least one completed station is standing. No workers needed.",
  },
  {
    name: "ICBM silo",
    wood: 720,
    stone: 640,
    half: 4,
    description:
      "One silo per town. Choose any map point for a blast affecting rival units and buildings. Five minutes between launches.",
  },
  {
    name: "Anti-air tower",
    wood: 240,
    stone: 180,
    half: 4,
    description:
      "Guards against hostile aircraft. Protected areas have a 60% chance to block a strike. Overlap gives backup coverage.",
  },
  {
    name: "Oil drill",
    wood: 180,
    stone: 120,
    half: 4,
    description:
      "Pumps oil for trains and power stations. Double collection within 28 of a pickup depot or 14 of a siding. Research Offshore platforms and face its rear toward open water for a larger rig. Repair leaks at half health.",
  },
];
// The airport launches from the marked pad, other producers use a front gate.
export function exitPoint(
  x: number,
  z: number,
  rotation: number,
  kind?: number | null,
) {
  if (kind === 33) {
    const sn = Math.sin(rotation),
      cs = Math.cos(rotation);
    return { x: x - 2 * cs + 3 * sn, z: z + 2 * sn + 3 * cs };
  }
  return { x: x + Math.sin(rotation) * 7, z: z + Math.cos(rotation) * 7 };
}

// Footprints are measured on local X (width) and Z (depth).
export function halfWidth(kind: number) {
  return BUILDINGS[kind].halfWidth ?? BUILDINGS[kind].half;
}
// Mirrors building_age  in simulation/roster.rs. Layouts are checked before
// replacing an active game, including IDs from older versions.
export function buildingAge(kind: number) {
  if (kind === 37) return 5;
  if (kind >= 32 && kind !== 34) return 6;
  if (kind >= 22) return 5;
  if ([5, 6, 9, 15, 19, 20, 21].includes(kind)) return 1;
  if ([8, 10, 11, 12].includes(kind)) return 2;
  if (kind === 13 || kind === 14) return 3;
  if (kind >= 16) return 4;
  return 0;
}
// Both towns use the same names for their current buildings.
const modernNames: Record<number, string> = {
  0: "Townhouse",
  2: "City barracks",
  5: "Observation tower",
  6: "Scout garage",
  3: "Cable bridge",
  7: "Tree nursery",
  8: "Deep mine",
  10: "Concrete wall",
  11: "Security gate",
  14: "Automated sawmill",
  19: "Solar streetlight",
  28: "Freight terminal",
  13: "Garrison fort",
  15: "Research campus",
  22: "Vehicle plant",
  24: "Communications center",
};
export function buildingLabel(kind: number, age: number, tech = 0): string {
  if (kind >= 32) return BUILDINGS[kind].name;
  if (age >= 6 && modernNames[kind]) return modernNames[kind];
  if (age >= 5)
    return kind === 9 && knows(tech, 30)
      ? "Hospital"
      : INDUSTRIAL_BUILDINGS[kind];
  if (age === 4) return GUNPOWDER_BUILDINGS[kind];
  if (age === 1 && kind === 15) return "Scribal academy";
  if (kind >= 7) return BUILDINGS[kind].name;
  if (age === 3) return MEDIEVAL_BUILDINGS[kind];
  if (age === 2) return kind === 6 ? "Cavalry stable" : IRON_BUILDINGS[kind];
  if (kind === 3) return age ? "Timber bridge" : "Earthen causeway";
  if (age === 1 && kind === 0) return "Adobe house";
  if (age === 1 && kind === 6) return "Chariot workshop";
  return BUILDINGS[kind].name;
}
export function mineSummary(age: number) {
  const unlocks =
    age >= 5
      ? "bronze, iron, sulfur and coal"
      : age >= 4
        ? "bronze, iron and sulfur"
        : "bronze and iron";
  return (
    "Starts with stone and one miner. Upgrade for " +
    unlocks +
    ". Each upgrade adds a miner, up to four."
  );
}
export const buildPrice = (kind: number) =>
  kind === 20
    ? "20 stone · " + STATUE_BRONZE + " bronze"
    : [
        BUILDINGS[kind].wood ? BUILDINGS[kind].wood + " wood" : "",
        BUILDINGS[kind].stone ? BUILDINGS[kind].stone + " stone" : "",
      ]
        .filter(Boolean)
        .join(" · ");
