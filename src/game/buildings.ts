// Mirrors the worker cargo and per-trip amounts in simulation/workplaces.rs.
export const WORKPLACE_SIZE = 10;
export const MINE_CARGO = 5;
export const MINE_LOADS = [
  [0, 10, 0, 0, 0],
  [0, 6, 4, 0, 0],
  [0, 4, 3, 3, 0],
  [0, 3, 2, 2, 3],
] as const;
export const MINE_UPGRADES = [
  [60, 40, 0, 0],
  [120, 80, 0, 0],
  [160, 120, 0, 60],
] as const;
export const GOODS = ["Wood", "Stone", "Bronze", "Iron", "Gunpowder", "Sulfur"];
export const RAW_GOODS = ["Wood", "Stone", "Bronze", "Iron", "Sulfur"];
export const TRADE_LOTS = [20, 15, 10, 8, 5, 12];
export function loadLabel(cargo: number) {
  return MINE_LOADS[cargo - MINE_CARGO]
    .map((n, i) => (n ? n + " " + RAW_GOODS[i].toLowerCase() : ""))
    .filter(Boolean)
    .join(", ");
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
      "Train armored riders in Bronze, then chariots and freight carts in Iron.",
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
      "Drag to connect towers or extend walls. Tab switches corners.",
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
      "Choose an export and an import. Each assigned trader completes one exchange every 12 seconds.",
  },
  {
    name: "Powder mill",
    wood: 160,
    stone: 120,
    half: 4,
    description: "Assign up to three workers to refine sulfur into gunpowder.",
  },
];
