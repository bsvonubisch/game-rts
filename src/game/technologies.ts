// Index is the stable save bit and simulation project ID. The original four
// Gunpowder projects stay first for compatibility with 0.29 layouts.
export const projects = [
  ["Trade charter", "Unlock Trading post", 150, "trade", 4],
  ["Civil engineering", "Train field engineers", 180, "repair", 4],
  ["Artillery", "Train field cannons", 210, "workshop", 4],
  ["Mine hoists", "Mine loads in 6s instead of 9s", 165, "mine", 4],
  ["Forestry", "Chop trees 25% faster", 90, "wood", 1],
  ["Masonry", "Construct buildings 25% faster", 105, "construction", 1],
  ["Herbal medicine", "Recover 2 HP/s between fights", 120, "healing", 1],
  ["Prospecting", "Gather surface minerals 25% faster", 120, "stone", 2],
  [
    "Reinforced wagons",
    "Cart capacity rises from 4 to 6 loads",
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
  ["Iron axles", "Freight carts move 20% faster", 120, "stable", 2],
  ["Field care", "Healers restore 8 HP/s instead of 5", 135, "healer", 2],
  ["Water wheels", "Each sawyer boosts timber by 30%", 135, "sawmill", 3],
  ["Relay stables", "Riders and knights move 15% faster", 150, "stable", 3],
  ["Merchant guilds", "Traders exchange lots every 9s", 180, "trade", 4],
  [
    "Efficient refining",
    "Refiners finish batches in 8s",
    180,
    "construction",
    4,
  ],
] as const;
export function availableProjects(age: number) {
  return projects.reduce(
    (mask, p, id) => (p[4] <= age ? mask | (1 << id) : mask),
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
