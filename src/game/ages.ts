export const AGES = [
  {
    name: "Stone Age",
    symbol: "I",
    subtitle: "THE FIRST FRONTIER",
    cost: [300, 200, 0, 0],
    seconds: 25,
  },
  {
    name: "Bronze Age",
    symbol: "II",
    subtitle: "METAL & CRAFT",
    cost: [500, 400, 200, 0],
    seconds: 40,
  },
  {
    name: "Iron Age",
    symbol: "III",
    subtitle: "STONE & IRON",
    cost: [750, 600, 200, 300],
    seconds: 60,
  },
  {
    name: "Medieval Age",
    symbol: "IV",
    subtitle: "KEEP & GUILD",
    cost: [1000, 800, 250, 400],
    seconds: 75,
  },
  {
    name: "Gunpowder Age",
    symbol: "V",
    subtitle: "TRADE & DISCOVERY",
    cost: [1500, 1200, 400, 600, 0, 0, 200],
    seconds: 120,
  },
  {
    name: "Industrial Age",
    symbol: "VI",
    subtitle: "STEAM & STEEL",
    cost: [0, 0, 0, 0],
    seconds: 0,
  },
] as const;
export const INDUSTRIAL_METAL = 200;
export const ageCostLabel = (age: number) =>
  AGES[age].cost
    .map((amount, i) =>
      amount
        ? `${amount} ${["wood", "stone", "bronze", "iron", "gunpowder", "sulfur", "refined metal"][i]}`
        : "",
    )
    .filter(Boolean)
    .join(" · ");
export const GUNPOWDER_BUILDINGS = [
  "Townhouse",
  "Bonded warehouse",
  "Drill square",
  "Royal bridge",
  "Council palace",
  "Bastion",
  "Cavalry stables",
  "Forester’s lodge",
  "Deep mine",
  "Infirmary",
  "Curtain wall",
  "City gate",
  "Foundry",
  "Citadel",
  "Sawmill",
  "Academy",
  "Trading post",
  "Powder mill",
  "Smelter",
  "Banner",
  "Bronze statue",
  "Flower bed",
];
export const INDUSTRIAL_BUILDINGS = [
  "Brick terrace",
  "Goods storehouse",
  "Parade barracks",
  "Iron bridge",
  "City hall",
  "Watch post",
  "Scout stables",
  "Forestry station",
  "Industrial mine",
  "City clinic",
  "Rampart",
  "Iron gate",
  "Artillery works",
  "Fort",
  "Steam sawmill",
  "Institute of technology",
  "Commercial exchange",
  "Powder works",
  "Steelworks",
  "Street lamp",
  "Bronze statue",
  "Park bench",
  "Factory",
  "Coal mine",
  "Telegraph office",
  "Apartment block",
  "Construction yard",
  "Warehouse",
  "Railway depot",
  "Railway track",
  "Memorial fountain",
  "Torchbearer statue",
];
export const MEDIEVAL_BUILDINGS = [
  "Timber cottage",
  "Guild storehouse",
  "Garrison yard",
  "Masonry bridge",
  "Town hall",
  "Castle tower",
  "Riding school",
];
export const IRON_BUILDINGS = [
  "Tiled house",
  "Granary storehouse",
  "Iron barracks",
  "Stone bridge",
  "Civic hall",
  "Stone watchtower",
];
