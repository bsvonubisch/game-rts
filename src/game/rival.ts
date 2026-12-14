import { projects } from "./technologies";
import { AGES } from "./ages";
import { buildingLabel, RAW_GOODS } from "./buildings";
import { unitLabel } from "./roster";
// The settlement snapshot has a seven-number header and a four-number
// activity row per hostile ID, followed by the rival age. Combat positions and HP stay in the combat view.
export const rivalNames = ["Crimson", "Violet", "Amber"];
export const TOWN_HEADER = 7,
  TASK_STRIDE = 4;
export const taskAt = (id: number) => TOWN_HEADER + id * TASK_STRIDE;
// Indexed by simulation enemy ID minus 10. The drone (28) is a unit.
const siteRoles = [
  0, 2, 4, 6, 12, 15, 18, 22, 17, 10, 11, 5, 10, 7, 8, 32, 35, 36, -1, 9, 14,
  23, 25, 27, 16, 33, 24, 34, 13, 19, 20, 21, 26, 28, 29, 30, 31,
];
export const rivalRole = (kind: number) =>
  kind === 8 ? 1 : (siteRoles[kind - 10] ?? -1);
export const enemySite = (kind: number) => rivalRole(kind) >= 0;
// Hostile IDs are stable. Age determines the corresponding player model.
export function rivalUnit(kind: number, age: number) {
  if (kind >= 64) {
    const role = kind - 64;
    if (role === 8 && age >= 5) return 17;
    if (role === 6 && age >= 5) return 13;
    return role;
  }
  if (kind === 28) return 18;
  if (kind === 0 && age >= 4) return 4;
  if (kind === 2 && age >= 5) return 17;
  if (kind === 5) return 12;
  if (kind === 7) return age >= 6 ? 16 : age >= 4 ? 11 : age === 3 ? 9 : 7;
  if (kind === 9) return 15;
  return kind;
}
function rivalLabel(kind: number, age: number) {
  if (enemySite(kind))
    return "Rival " + buildingLabel(rivalRole(kind), age).toLowerCase();
  if (kind === 1) return "Rival worker";
  if (kind === 5) return "Rival researcher";
  return "Enemy " + unitLabel(rivalUnit(kind, age), age).toLowerCase();
}
const industry = new Map([
  [17, "Refining metal"],
  [20, "Refining gunpowder"],
]);
export function enemyHint(
  id: number,
  info: Float32Array,
  town: Float32Array,
  side?: number,
) {
  const kind = info[id * 3],
    at = taskAt(id),
    phase = town[at];
  const age = side ? side >> 2 : town[town.length - 1] || 0;
  let label = rivalLabel(kind, age);
  if (kind === 84 || kind === 85) {
    const status =
      phase === 35
        ? "Boarding"
        : phase === 28
          ? "Waiting for runway"
          : phase === 29 || phase === 34
            ? "Taxiing"
            : phase === 30
              ? "Taking off"
              : phase === 33
                ? "Landing"
                : phase === 31 || phase === 32
                  ? "Returning"
                  : phase === 0
                    ? "Parked"
                    : kind === 84
                      ? "Strike flight"
                      : "Transporting troops";
    const aboard = town[at + 1];
    return label + " · " + status + (aboard ? " · " + aboard + " aboard" : "");
  }
  if (phase === 15) return label + " · Destroy to delay raids";
  if (town[0] === -1 && (enemySite(kind) || kind === 1 || kind === 5))
    return label + " · Abandoned";
  if (enemySite(kind)) {
    label += " · " + AGES[age].name;
    const project =
      kind === 15 &&
      (phase === 18 || phase === 19 || (phase >= 23 && phase <= 26))
        ? projects[town[at + 1]]?.[0]
        : industry.get(phase);
    if (project) {
      return (
        label + " · " + project + " " + Math.floor(town[at + 3] * 100) + "%"
      );
    }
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
        unitLabel(
          kind === 8 ? 1 : kind === 15 ? 12 : rivalUnit(town[5], age),
          age,
        ).toLowerCase() +
        " " +
        Math.floor(town[at + 3] * 100) +
        "%"
      );
    if (phase === 27) {
      const level = town[at + 2],
        active = town[at + 1];
      return (
        label + (level ? " · Level " + level : "") + " · " + active + " working"
      );
    }
    if (kind === 21) {
      let crew = 0;
      for (
        let other = TOWN_HEADER;
        other + 3 < town.length;
        other += TASK_STRIDE
      )
        if (
          town[other] === 14 &&
          town[other + 2] === 4 &&
          town[other + 3] === id
        )
          crew++;
      return (
        label +
        " · " +
        crew +
        "/4 stationed" +
        (town[0] === 2 ? " · Raids off" : "")
      );
    }
    if (kind === 20) return label + " · Rival passage only";
    if (kind === 10) return label + " · Houses recruits";
    if (kind === 11) return label + " · " + town[4] + " ready";
    return kind === 8 ? label + " · Surviving workers can rebuild" : label;
  }
  if (kind === 1) {
    label += " · " + AGES[age].name;
    const cargo =
      town[at + 2] >= 6
        ? "mined goods"
        : RAW_GOODS[town[at + 2]]?.toLowerCase();
    if (phase === 3) label += " · Gathering " + cargo;
    else if (phase === 4)
      label += " · Delivering " + Math.ceil(town[at + 1]) + " " + cargo;
    else if (phase === 6) label += " · Building";
    else if (phase === 9) label += " · Repairing";
    else if (phase === 22) label += " · Working";
  }
  // For soldiers the cargo-kind slot identifies the home guard.
  if (!enemySite(kind) && kind !== 1 && kind !== 5 && town[0] > 0) {
    if (town[at + 2] === 1)
      label += phase === 14 ? " · Home guard" : " · Defending town";
    else if (town[at + 2] === 2) label += " · Returning home";
    else if (town[at + 2] === 3) label += " · Heading to tower";
    else if (town[at + 2] === 4) label += " · Tower guard";
    else if (phase === 14) label += " · Raid party";
    if (phase === 14 && town[0] === 2) label += " · Raids off";
  }
  return label;
}
