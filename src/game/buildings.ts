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
      "Houses up to four of your archers; their elevated position adds range.",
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
      "Each miner brings back stone, bronze and iron together. No surface deposit required.",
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
    description: "Drag a line of wall sections. Leave space for a gatehouse.",
  },
  {
    name: "Gatehouse",
    wood: 40,
    stone: 60,
    half: 2,
    description: "Opens to friendly traffic and blocks raiders once complete.",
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
];
