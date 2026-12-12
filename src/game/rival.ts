import { AGES } from "./ages";
// The settlement snapshot has a seven-number header and a four-number
// activity row per hostile ID, followed by the rival age. Combat positions and HP stay in the combat view.
export const TOWN_HEADER = 7,
  TASK_STRIDE = 4;
export const taskAt = (id: number) => TOWN_HEADER + id * TASK_STRIDE;
export const enemySite = (kind: number) =>
  kind === 8 || (kind >= 10 && kind <= 15);
export const rivalRole = (kind: number) =>
  kind === 8 ? 1 : [0, 2, 4, 6, 12, 15][kind - 10];
export const names: Record<number, string> = {
  0: "Raider",
  1: "Rival worker",
  2: "Mounted raider",
  3: "Enemy archer",
  7: "Raider ram",
  8: "Rival storehouse",
  10: "Rival house",
  11: "Rival training grounds",
  12: "Rival council",
  13: "Rival stables",
  14: "Rival workshop",
  15: "Rival academy",
};
export function enemyHint(id: number, info: Float32Array, town: Float32Array) {
  const kind = info[id * 3],
    at = taskAt(id),
    phase = town[at];
  let label = names[kind] ?? "Raider";
  if (phase === 15) return label + " · Destroy to delay raids";
  const age = town[town.length - 1] || 0;
  if (kind === 3 && age)
    label = age >= 4 ? "Enemy musketeer" : "Enemy crossbowman";
  if (town[0] === -1 && (enemySite(kind) || kind === 1))
    return label + " · Abandoned";
  if (enemySite(kind)) {
    label += " · " + AGES[age].name;
    if (phase === 16)
      return (
        label +
        " · Advancing to " +
        AGES[age + 1].name +
        " " +
        Math.floor(town[at + 3] * 100) +
        "%"
      );
    if (phase === 6)
      return label + " · Building " + Math.floor(town[at + 3] * 100) + "%";
    if (phase === 12)
      return (
        label +
        " · Training " +
        names[kind === 8 ? 1 : town[5]].toLowerCase() +
        " " +
        Math.floor(town[at + 3] * 100) +
        "%"
      );
    if (kind === 10) return label + " · Houses recruits";
    if (kind === 11) return label + " · " + town[4] + " ready";
    return kind === 8 ? label + " · Destroy to stop raids" : label;
  }
  if (kind === 1) {
    const cargo = ["wood", "stone", "bronze", "iron"][town[at + 2]];
    if (phase === 3) label += " · Gathering " + cargo;
    else if (phase === 4)
      label += " · Delivering " + Math.ceil(town[at + 1]) + " " + cargo;
    else if (phase === 6) label += " · Building";
  }
  return phase === 14 ? label + " · Assembling" : label;
}
