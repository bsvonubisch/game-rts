// Index is the stable save bit and simulation project ID. The original four
// Gunpowder projects stay first for compatibility with 0.29 layouts.
export const projects = [
  ["Trade charter", "Unlock Trading post", 150, "trade", 4],
  ["Civil engineering", "Train field engineers", 180, "repair", 4],
  [
    "Artillery",
    "Train field cannons and their later upgrades",
    210,
    "workshop",
    4,
  ],
  ["Mine hoists", "Mine loads in 6s instead of 9s", 165, "mine", 4],
  ["Forestry", "Chop trees 25% faster", 90, "wood", 1],
  ["Masonry", "Construct buildings 25% faster", 105, "construction", 1],
  ["Herbal medicine", "Recover 2 HP/s between fights", 120, "healing", 1],
  ["Prospecting", "Gather surface minerals 25% faster", 120, "stone", 2],
  [
    "Reinforced wagons",
    "Freight vehicles carry 2 extra loads",
    120,
    "store",
    2,
  ],
  ["Scaffolding", "Workers repair buildings 50% faster", 135, "repair", 2],
  ["Timber framing", "Each home houses 10 people", 150, "house", 3],
  ["Apprenticeship", "Train all recruits 25% faster", 150, "training", 3],
  ["Scholarship", "Research technologies 25% faster", 150, "academy", 3],
  ["Coppicing", "Foresters produce timber 25% faster", 90, "wood", 1],
  ["Trail craft", "Workers move 10% faster", 105, "store", 1],
  ["Iron axles", "Freight vehicles move 20% faster", 120, "stable", 2],
  ["Field care", "Healers restore 8 HP/s instead of 5", 135, "healer", 2],
  ["Water wheels", "Each sawyer boosts timber by 30%", 135, "sawmill", 3],
  [
    "Relay stables",
    "Mounted troops and scout cars move 15% faster",
    150,
    "stable",
    3,
  ],
  ["Trade networks", "Traders exchange lots every 9s", 180, "trade", 4],
  [
    "Efficient refining",
    "Refiners finish batches in 8s",
    180,
    "construction",
    4,
  ],
  [
    "Steam power",
    "Unlock the Factory, which becomes the Modern Vehicle plant",
    240,
    "factory",
    5,
  ],
  ["Mechanized mining", "Mines produce 35% faster", 240, "mine", 5],
  ["Improved metallurgy", "Smelters produce 30% more metal", 300, "metal", 5],
  ["Standardized parts", "Produce machinery 30% faster", 300, "factory", 5],
  ["Mass production", "Reduce machinery costs by 20%", 360, "factory", 5],
  [
    "Railway engineering",
    "Unlock depots, local freight trains and a coastal trade link",
    300,
    "store",
    5,
  ],
  ["Urban planning", "Build apartments for 24 people", 240, "house", 5],
  [
    "Telegraphy",
    "Build an office for early raid warnings",
    240,
    "government",
    5,
  ],
  [
    "Public health",
    "Increase passive healing by 1 HP per second",
    240,
    "healer",
    5,
  ],
  [
    "Modern medicine",
    "Upgrade clinics and healers to hospitals and medics",
    300,
    "healer",
    5,
  ],
  [
    "Civil machinery",
    "Unlock construction yards and vehicles",
    300,
    "construction",
    5,
  ],
  ["Military organization", "Train troops 25% faster", 240, "training", 5],
  [
    "Armored transport",
    "Unlock armored carriages and their Modern upgrade, armored carriers",
    300,
    "stable",
    5,
  ],
  [
    "Advanced fortifications",
    "Defensive structures resist 25% of damage",
    300,
    "tower",
    5,
  ],
  ["Industrial logistics", "Reduce vehicle costs by 10%", 240, "store", 5],
  [
    "Heavy artillery & tanks",
    "Unlock heavy artillery and its Modern upgrade, tanks at the Vehicle plant",
    360,
    "workshop",
    5,
  ],
  [
    "Grid control",
    "At full power, +50% vehicle and aircraft output. Spend surplus oil to boost the priority sector by 20%",
    300,
    "power",
    6,
  ],
  [
    "Container shipping",
    "Freight trucks carry two extra loads and local trains carry eight more",
    240,
    "store",
    6,
  ],
  [
    "Braced spears",
    "Spears and pikes hit mounted troops 25% harder",
    120,
    "training",
    1,
  ],
  [
    "Siege carpentry",
    "Rams and trebuchets deal 20% more building damage",
    150,
    "workshop",
    2,
  ],
  [
    "Bodkin points",
    "Crossbows deal 50% more damage to mounted units",
    165,
    "training",
    3,
  ],
  [
    "Volley fire",
    "Firearms deal 25% more damage to mounted units and scouts",
    180,
    "training",
    4,
  ],
  [
    "Hardened shells",
    "Artillery, rocket trucks and tanks hit structures 15% harder",
    270,
    "workshop",
    5,
  ],
  [
    "Mobile air defense",
    "Train flak infantry at city barracks to cover advancing troops",
    240,
    "training",
    6,
  ],
  [
    "Petroleum drilling",
    "Unlock oil drills to fire steam trains and fuel Modern power stations",
    210,
    "well",
    5,
  ],
  [
    "Offshore platforms",
    "Double output when the rear of a drill faces open water",
    240,
    "well",
    6,
  ],
  [
    "Boatbuilding",
    "Commission an armed scout at the Harbor and escort troop or cargo boats",
    120,
    "academy",
    1,
  ],
  [
    "Shipwrights",
    "Fit patrol ships with ballistas, then unlock guns and Modern air defense as you advance",
    180,
    "academy",
    3,
  ],
] as const;
export const knows = (mask: number, id: number) =>
  Math.floor(mask / 2 ** id) % 2 === 1;
// Projects above bit 31 must survive JavaScript's signed bitwise conversion.
export const completedProject = (before: number, after: number) =>
  projects.findIndex((_, id) => !knows(before, id) && knows(after, id));
export const metalYield = (mask: number) => (knows(mask, 23) ? 6.5 : 5);
export function availableProjects(age: number) {
  return projects.reduce(
    (mask, p, id) => (p[4] <= age ? mask + 2 ** id : mask),
    0,
  );
}
export const sawyerBonus = (mask: number) => (mask & (1 << 17) ? 30 : 20);
export const timberRate = (mask: number) => (mask & (1 << 13) ? 1.25 : 1);
export const tradeSeconds = (mask: number) => (mask & (1 << 19) ? 9 : 12);
export const refiningSeconds = (mask: number) => (mask & (1 << 20) ? 8 : 10);
export const cartCapacity = (mask: number) => (mask & (1 << 8) ? 6 : 4);
export const homeCapacity = (mask: number) => (mask & (1 << 10) ? 10 : 8);
export const trainingRate = (mask: number) => (mask & (1 << 11) ? 1.25 : 1);
export const researchRate = (mask: number) => (mask & (1 << 12) ? 1.25 : 1);
