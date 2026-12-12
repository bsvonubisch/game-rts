// Mirrors the worker cargo and per-trip amounts in simulation/workplaces.rs.
export const MIXED_ORE = 4;
export const MINE_LOAD = [0, 4, 3, 3] as const;
export const BUILDINGS = [
  {
    name: "Hut",
    wood: 40,
    stone: 20,
    half: 3,
    description: "Housing for 8 people.",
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
    description: "Train warriors and ranged units.",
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
      "Houses up to four of your archers; their elevated position adds range.",
  },
  {
    name: "Stable",
    wood: 120,
    stone: 60,
    half: 4,
    description:
      "Train mounted units: riders, armored riders and chariots as your settlement advances.",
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
      "Each miner brings back stone, bronze and iron together. No surface deposit required.",
  },
];
