// The settlement snapshot has a seven-number header and a four-number
// activity row per hostile ID. Combat positions and HP stay in the combat view.
export const TOWN_HEADER = 7,
  TASK_STRIDE = 4;
export const taskAt = (id: number) => TOWN_HEADER + id * TASK_STRIDE;
export const enemySite = (kind: number) => [8, 10, 11].includes(kind);
export const names: Record<number, string> = {
  0: "Raider",
  1: "Rival worker",
  2: "Mounted raider",
  3: "Enemy archer",
  7: "Raider ram",
  8: "Raider outpost",
  10: "Raider lodge",
  11: "Training yard",
};
export function enemyHint(id: number, info: Float32Array, town: Float32Array) {
  const kind = info[id * 3],
    at = taskAt(id),
    phase = town[at];
  let label = names[kind] ?? "Raider";
  if (phase === 15) return label + " · Destroy to delay raids";
  if (town[0] === -1 && (enemySite(kind) || kind === 1))
    return label + " · Abandoned";
  if (enemySite(kind)) {
    if (phase === 6)
      return label + " · Building " + Math.floor(town[at + 3] * 100) + "%";
    if (phase === 12)
      return (
        label +
        " · Training " +
        names[town[5]].toLowerCase() +
        " " +
        Math.floor(town[at + 3] * 100) +
        "%"
      );
    if (kind === 10) return label + " · Houses recruits";
    if (kind === 11) return label + " · " + town[4] + " ready";
    return label + " · Destroy to stop raids";
  }
  if (kind === 1) {
    const cargo = town[at + 2] === 1 ? "stone" : "wood";
    if (phase === 3) label += " · Gathering " + cargo;
    else if (phase === 4)
      label += " · Delivering " + Math.ceil(town[at + 1]) + " " + cargo;
    else if (phase === 6) label += " · Building";
  }
  return phase === 14 ? label + " · Assembling" : label;
}
