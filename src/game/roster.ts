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
];
export const producer = (kind: number | null) =>
  recruits.some((r) => r.producer === kind);
export const unitLabel = (kind: number, age: number) =>
  [
    "Warrior",
    "Worker",
    ["Horse rider", "Armored horse rider", "Chariot", "Chariot"][age],
    age ? "Crossbow unit" : "Archer",
    age >= 3 ? "Pikeman" : "Spearman",
    "Healer",
    "Freight cart",
    "Ram",
    "Knight",
    "Trebuchet",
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
];
export const fighter = (kind: number) => kind !== 1 && kind !== 5 && kind !== 6;
export const specialistInfo = (
  kind: number,
  phase: number,
  carry: number,
  target: number,
  age: number,
) => {
  switch (kind) {
    case 4:
      return age >= 3
        ? "Pikeman · Extended reach against mounted raiders"
        : "Spearman · Strong against mounted raiders";
    case 8:
      return "Knight · Heavy cavalry · 230 HP · Speed 6.15";
    case 9:
      return "Trebuchet · Right-click an outpost to attack from range";
    case 5:
      return phase === 12
        ? "Healing an ally · +5 HP/s"
        : target >= 0
          ? "Following an ally · Heals within 6"
          : "Right-click an ally to follow · Heals nearby allies between fights";
    case 6:
      return target < 0
        ? "Right-click a lodge or mine to haul loads"
        : carry
          ? "Delivering " + carry / 10 + " / 4 loads"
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
export const freightSite = (k: number) => k === 7 || k === 8;
export const workplace = (k: number) => freightSite(k) || k === 14;
export const garrisonSite = (k: number | null) => k === 5 || k === 13;
