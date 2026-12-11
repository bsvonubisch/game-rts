export const AGES = [
  {
    name: "Stone Age",
    symbol: "I",
    subtitle: "THE FIRST FRONTIER",
    cost: [300, 200, 0],
    seconds: 25,
  },
  {
    name: "Bronze Age",
    symbol: "II",
    subtitle: "METAL & CRAFT",
    cost: [500, 400, 200],
    seconds: 40,
  },
  {
    name: "Iron Age",
    symbol: "III",
    subtitle: "STONE & IRON",
    cost: [0, 0, 0],
    seconds: 0,
  },
] as const;
export const ageCostLabel = (age: number) =>
  AGES[age].cost
    .map((amount, i) =>
      amount ? `${amount} ${["wood", "stone", "bronze"][i]}` : "",
    )
    .filter(Boolean)
    .join(" · ");
export const IRON_BUILDINGS = [
  "Tiled house",
  "Granary storehouse",
  "Iron barracks",
  "Stone bridge",
  "Civic hall",
  "Stone watchtower",
];
