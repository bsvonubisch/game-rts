import { projects, cartCapacity } from "./technologies";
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
];
export const producer = (kind: number | null) =>
  recruits.some((r) => r.producer === kind);
export const unitLabel = (kind: number, age: number) =>
  [
    "Warrior",
    "Worker",
    [
      "Horse rider",
      "Armored horse rider",
      "Chariot",
      "Chariot",
      "Chariot",
      "Chariot",
    ][age],
    age >= 4 ? "Musketeer" : age ? "Crossbow unit" : "Archer",
    age >= 3 ? "Pikeman" : "Spearman",
    "Healer",
    "Freight cart",
    "Ram",
    "Knight",
    "Trebuchet",
    "Field engineer",
    "Field cannon",
    "Researcher",
  ][kind];
export const roles = [
  "warriors",
  "workers",
  "mounted",
  "ranged",
  "spearmen",
  "healers",
  "carts",
  "rams",
  "knights",
  "trebuchets",
  "engineers",
  "field cannons",
  "researchers",
];
export const fighter = (kind: number) =>
  kind !== 1 && kind !== 5 && kind !== 6 && kind !== 10 && kind !== 12;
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
    case 12:
      return target < 0
        ? "Stand within 12 of an academy to research"
        : active >= 0
          ? "Researching · " + projects[active][0]
          : "Ready · Select a technology at the academy";
    case 10:
      return phase === 9
        ? "Repairing"
        : phase === 8
          ? "Going to repair"
          : "Right-click a damaged building · Repairs nearby structures automatically";
    case 11:
      return "One operator · Targets enemy buildings · Range 23";
    case 4:
      return age >= 3
        ? "Pikeman · Extended reach against mounted raiders"
        : "Spearman · Strong against mounted raiders";
    case 8:
      return (
        "Knight · Heavy cavalry · 230 HP · Speed " +
        (tech & (1 << 18) ? "7.07" : "6.15")
      );
    case 9:
      return "Trebuchet · Right-click an outpost to attack from range";
    case 5:
      return phase === 12
        ? "Healing an ally · +" + (tech & (1 << 16) ? 8 : 5) + " HP/s"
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
  freightSite(k) || k === 14 || k === 16 || k === 17 || k === 18 || k === 22;
export const garrisonSite = (k: number | null) => k === 5 || k === 13;
