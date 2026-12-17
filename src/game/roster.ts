import { buildingLabel } from "./buildings";
import { knows, projects, cartCapacity } from "./technologies";
export const buildIds = [
  "hut",
  "storehouse",
  "training",
  "bridge",
  "government",
  "tower",
  "stable",
  "forester",
  "mine",
  "healer",
  "wall",
  "gate",
  "workshop",
  "keep",
  "sawmill",
  "academy",
  "trade",
  "refinery",
  "smelter",
  "flag",
  "statue",
  "garden",
  "factory",
  "colliery",
  "telegraph",
  "apartment",
  "yard",
  "warehouse",
  "depot",
  "track",
  "fountain",
  "torchbearer",
  "power",
  "airport",
  "radar",
  "icbm",
  "aa",
  "well",
];
export const recruits = [
  {
    id: "warrior",
    producer: 2,
    age: 0,
    wood: 20,
    stone: 10,
    metal: 10,
    seconds: 8,
  },
  {
    id: "worker",
    producer: 1,
    age: 0,
    wood: 30,
    stone: 0,
    metal: 5,
    seconds: 8,
  },
  {
    id: "rider",
    producer: 6,
    age: 1,
    wood: 40,
    stone: 20,
    metal: 20,
    seconds: 14,
  },
  {
    id: "ranged",
    producer: 2,
    age: 0,
    wood: 30,
    stone: 20,
    metal: 10,
    seconds: 8,
  },
  {
    id: "spear",
    producer: 2,
    age: 1,
    wood: 25,
    stone: 15,
    metal: 15,
    seconds: 10,
  },
  {
    id: "healer",
    producer: 9,
    age: 1,
    wood: 40,
    stone: 20,
    metal: 15,
    seconds: 12,
  },
  {
    id: "cart",
    producer: 6,
    age: 2,
    wood: 65,
    stone: 20,
    metal: 15,
    seconds: 14,
  },
  {
    id: "ram",
    producer: 12,
    age: 2,
    wood: 100,
    stone: 40,
    metal: 35,
    seconds: 18,
  },
  {
    id: "knight",
    producer: 13,
    age: 3,
    wood: 60,
    stone: 35,
    metal: 45,
    seconds: 18,
  },
  {
    id: "trebuchet",
    producer: 12,
    age: 3,
    wood: 150,
    stone: 80,
    metal: 50,
    seconds: 24,
  },
  {
    id: "engineer",
    producer: 15,
    age: 4,
    wood: 45,
    stone: 20,
    metal: 20,
    seconds: 12,
  },
  {
    id: "cannon",
    producer: 12,
    age: 4,
    wood: 140,
    stone: 70,
    metal: 65,
    seconds: 26,
  },
  {
    id: "researcher",
    producer: 15,
    age: 1,
    wood: 40,
    stone: 15,
    metal: 10,
    seconds: 10,
  },
  {
    id: "tractor",
    producer: 22,
    wood: 80,
    metal: 30,
    stone: 0,
    fuel: 10,
    seconds: 18,
    project: 21,
    age: 5,
  },
  {
    id: "builder",
    producer: 26,
    wood: 90,
    metal: 35,
    stone: 0,
    fuel: 12,
    seconds: 18,
    project: 31,
    age: 5,
  },
  {
    id: "carriage",
    producer: 22,
    wood: 120,
    metal: 60,
    stone: 0,
    fuel: 20,
    seconds: 26,
    project: 33,
    age: 5,
  },
  {
    id: "heavy",
    producer: 12,
    wood: 150,
    metal: 90,
    stone: 0,
    fuel: 30,
    seconds: 36,
    project: 36,
    age: 5,
  },
  {
    id: "scout",
    producer: 6,
    wood: 55,
    metal: 20,
    stone: 20,
    fuel: 0,
    seconds: 12,
    project: 0,
    age: 5,
  },
  {
    id: "drone",
    producer: 33,
    wood: 50,
    stone: 0,
    metal: 35,
    fuel: 10,
    seconds: 15,
    project: 0,
    age: 6,
  },
  {
    id: "rpg",
    producer: 2,
    age: 6,
    wood: 55,
    stone: 20,
    metal: 25,
    seconds: 18,
  },
  {
    id: "plane",
    producer: 33,
    age: 6,
    wood: 180,
    stone: 0,
    metal: 120,
    fuel: 40,
    seconds: 38,
  },
  {
    id: "helicopter",
    producer: 33,
    age: 6,
    wood: 110,
    stone: 0,
    metal: 70,
    fuel: 25,
    seconds: 28,
  },
  {
    id: "flak",
    producer: 2,
    age: 6,
    wood: 65,
    stone: 20,
    metal: 35,
    seconds: 21,
    project: 44,
  },
];
export const requiredProject = (k: number) =>
  recruits[k].project || (k === 10 ? 1 : k === 11 ? 2 : 0);
// Existing queues stay at the original site. Only new orders switch producers.
export const producerFor = (k: number, age: number) =>
  k === 16 && age >= 6 ? 22 : recruits[k].producer;
export const unitLocked = (k: number, tech: number, age = 0) => {
  const need = requiredProject(k);
  return need && !knows(tech, need)
    ? "Research " +
        projects[need][0] +
        (age >= 6 ? " at the Research campus" : " at the academy")
    : producerFor(k, age) === 22 && !knows(tech, 21)
      ? "Research Steam power"
      : "";
};
// Mirrors contemporary() in simulation/ages.rs.
export const retired = (kind: number, age: number) =>
  (age >= 3 && kind === 7) ||
  (age >= 4 && (kind === 0 || kind === 9)) ||
  (age >= 5 && [2, 6, 8].includes(kind));
export const producer = (kind: number | null) =>
  recruits.some((r) => r.producer === kind);
export const rangedReach = (age: number) =>
  age >= 5 ? 17 : age >= 4 ? 16 : age ? 14 : 12;
export const canGarrison = (kind: number, age: number) =>
  kind === 3 || (age >= 6 && (kind === 4 || kind === 19));
export const SNIPER_RANGE = 26;
export const SCOUT_REVEAL = 18;
export const guardReach = (kind: number, age: number) =>
  (age >= 6 && kind === 4
    ? SNIPER_RANGE
    : kind === 19
      ? 14
      : rangedReach(age)) + 4;
export const unitLabel = (kind: number, age: number, tech = 0) =>
  [
    [
      "Warrior",
      "Bronze warrior",
      "Heavy infantry",
      "Man-at-arms",
      "Pikeman",
      "Industrial guard",
      "Sniper",
    ][age],
    "Worker",
    [
      "Horse rider",
      "Chariot",
      "Iron cavalry",
      "Light cavalry",
      "Dragoon",
      "Mounted scout",
      "Scout car",
    ][age],
    age >= 6
      ? "Machine gun infantry"
      : age >= 5
        ? "Rifle infantry"
        : age >= 4
          ? "Musketeer"
          : age >= 3
            ? "Crossbow unit"
            : "Archer",
    age >= 6
      ? "Sniper"
      : age >= 5
        ? "Industrial guard"
        : age >= 3
          ? "Pikeman"
          : "Spearman",
    knows(tech, 30) ? "Field medic" : "Healer",
    age === 4 ? "Freight wagon" : "Freight cart",
    "Ram",
    age >= 4 ? "Cuirassier" : "Knight",
    "Trebuchet",
    age >= 6
      ? "Civil engineer"
      : age >= 5
        ? "Industrial engineer"
        : "Field engineer",
    age >= 6 ? "Rocket truck" : age >= 5 ? "Field artillery" : "Field cannon",
    "Researcher",
    age >= 6 ? "Freight truck" : "Steam tractor",
    "Construction vehicle",
    age >= 6 ? "Armored carrier" : "Armored carriage",
    age >= 6 ? "Tank" : "Heavy artillery",
    age >= 6 ? "Scout car" : "Mounted scout",
    "Strike drone",
    "RPG infantry",
    "Strike plane",
    "Transport helicopter",
    "Flak infantry",
  ][kind];
export function productionSummary(site: number, age: number, tech: number) {
  const offers = recruits.flatMap((r, k) =>
    producerFor(k, age) === site && age >= r.age && !retired(k, age)
      ? [unitLabel(k, age, tech)]
      : [],
  );
  const guard = garrisonSite(site)
    ? age >= 6
      ? "Up to four guards · Machine gun 21 · Sniper 30 · RPG 18"
      : "Station up to four " +
        unitGroup(3, age, tech) +
        ". Range " +
        (rangedReach(age) + 4) +
        "."
    : "";
  return [offers.length ? "Train " + offers.join(", ") + "." : "", guard]
    .filter(Boolean)
    .join(" ");
}
export function unitGroup(kind: number, age: number, tech: number) {
  if (kind === 19 || kind === 22) return unitLabel(kind, age, tech);
  const name = unitLabel(kind, age, tech).toLowerCase();
  if (
    name.endsWith("artillery") ||
    name.endsWith("infantry") ||
    name.endsWith("cavalry")
  )
    return name;
  if (name.endsWith("man")) return name.slice(0, -3) + "men";
  return name === "man-at-arms" ? "men-at-arms" : name + "s";
}

export const airborne = (kind: number) =>
  kind === 18 || kind === 20 || kind === 21;
export const fleetLimit = (kind: number) =>
  kind === 20 ? 2 : kind === 21 ? 1 : Infinity;
export const fighter = (kind: number) =>
  kind !== 1 &&
  kind !== 5 &&
  kind !== 6 &&
  kind !== 10 &&
  kind !== 12 &&
  kind !== 13 &&
  kind !== 14;
// Aircraft activity codes from simulation/airfield/runway.rs.
const aircraftActivity: Record<number, string> = {
  28: "Waiting for the runway",
  29: "Taxiing to the runway",
  30: "Taking off",
  31: "Returning to the airport",
  32: "Circling for landing",
  33: "Landing",
  34: "Taxiing to the hangar",
};

export const specialistInfo = (
  kind: number,
  phase: number,
  carry: number,
  target: number,
  age: number,
  tech = 0,
  active = -1,
) => {
  switch (kind) {
    case 0:
      return "Hold the line against archers · Protect your workers";
    case 2:
      return "Flank ranged units · Avoid spears and pikes";
    case 3:
      return age >= 4
        ? "Strong against infantry · Weak against armor and walls"
        : "Strong against spears · Vulnerable to mounted troops";
    case 22:
      return "Mobile air defense · Prioritizes aircraft · Weak against ground targets · Range 16";
    case 13:
      return target < 0
        ? "Right-click a mine or lodge to transport up to " +
            ((age >= 6 ? (knows(tech, 38) ? 10 : 8) : 6) +
              (knows(tech, 8) ? 2 : 0)) +
            " loads"
        : carry
          ? "Delivering " + carry / 10 + " loads"
          : "Collecting freight";
    case 14:
      return phase === 9
        ? "Repairing · 36 HP/s before yard bonuses"
        : phase === 8
          ? "Driving to repair"
          : phase === 6
            ? "Building at double speed"
            : phase === 5
              ? "Driving to build"
              : target >= 0
                ? "Yard service · Auto-repairs within 54 units · Builds at double speed"
                : "Park to auto-repair within 18 units or drive near a yard to join its crew.";
    case 15:
      if (age >= 6) return "Carries 4 infantry · Escort radius 8 · Range 9";
      return unitLabel(kind, age, tech) + " · 275 HP · Range 9";
    case 16:
      if (age >= 6)
        return "Mobile armor · Attacks units and buildings · Range 15";
      return "Heavy artillery · One operator · Range 26";
    case 19:
      return "Strong against vehicles and buildings · Weak against infantry · Range 14";
    case 20:
      if (aircraftActivity[phase])
        return (
          aircraftActivity[phase] +
          (target > 0 ? " · Refitting " + Math.ceil(target) + "s" : "")
        );
      if (phase === 1 && target <= 0) return "In flight";
      return target > 0
        ? "Refitting · " + Math.ceil(target) + "s"
        : "Ready · Right-click an enemy for a strike and return";
    case 21:
      if (phase === 31) return aircraftActivity[phase];
      return "Four seats · Select infantry and right-click to board.";
    case 18:
      return "Right-click an enemy on the ground for a single-use attack. Right-click terrain to fly or cancel.";
    case 17:
      if (age >= 6)
        return `Sight 42 · Reveals hidden snipers within ${SCOUT_REVEAL} units`;
      return (
        unitLabel(kind, age, tech) + " · Speed " + (knows(tech, 18) ? 11.5 : 10)
      );
    case 12: {
      const school = buildingLabel(15, age, tech);
      return target < 0
        ? `Stand within 12 of the ${school} to research`
        : active >= 0
          ? "Researching · " + projects[active][0]
          : `Ready · Select a technology at the ${school}`;
    }
    case 10:
      return phase === 9
        ? "Repairing"
        : phase === 8
          ? "Going to repair"
          : "Right-click a damaged building · Repairs nearby structures automatically";
    case 11:
      if (age >= 6) return "Rocket truck · Anti-building volley · Range 23";
      return "One operator · Targets enemy buildings · Range 23";
    case 4:
      if (age >= 6)
        return (
          (phase === 27 ? "Hidden" : "Visible") +
          ` · Range ${SNIPER_RANGE} · Holds position · Infantry, tower guards and workers`
        );
      return age >= 5
        ? unitLabel(kind, age) + " · Strong against mounted raiders"
        : age >= 3
          ? "Pikeman · Extended reach against mounted raiders"
          : "Spearman · Strong against mounted raiders";
    case 8:
      return (
        unitLabel(kind, age) +
        " · Heavy cavalry · 230 HP · Speed " +
        (tech & (1 << 18) ? "7.07" : "6.15")
      );
    case 9:
      return "Trebuchet · Right-click an outpost to attack from range";
    case 5:
      return phase === 12
        ? "Healing an ally · +" +
            (knows(tech, 30) ? 12 : tech & (1 << 16) ? 8 : 5) +
            " HP/s"
        : target >= 0
          ? "Following an ally · Heals within 6"
          : "Right-click an ally to follow · Heals nearby allies between fights";
    case 6:
      return target < 0
        ? "Right-click a lodge or mine to haul loads"
        : carry
          ? "Delivering " + carry / 10 + " / " + cartCapacity(tech) + " loads"
          : phase === 11
            ? "Waiting for freight"
            : "Collecting freight";
    case 7:
      return "Ram · Right-click a raider outpost to breach it";
    default:
      return "";
  }
};
export const isFort = (k: number) => k === 10 || k === 11;
export const freightSite = (k: number) => k === 7 || k === 8 || k === 23;
export const workplace = (k: number) =>
  freightSite(k) || [14, 16, 17, 18, 28].includes(k);
export const garrisonSite = (k: number | null) => k === 5 || k === 13;
