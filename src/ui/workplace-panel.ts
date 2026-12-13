import { missingStock } from "./action-feedback";
import {
  knows,
  sawyerBonus,
  timberRate,
  tradeSeconds,
  metalYield,
  refiningSeconds,
} from "../game/technologies";
import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import {
  MINE_LOADS,
  staffing,
  WORKPLACE_SIZE,
  IMPORT_LOTS,
  TRADE_LOTS,
  tradeRoutes,
  GOODS,
  RAW_GOODS,
  MINE_UPGRADES,
} from "../game/buildings";

// See rail.rs for the four fields per site. Keep setup help visible at
// the depot that needs attention, including before the first departure.
function trainStatus(report: Float32Array, site: number) {
  const at = site * 4,
    loads = report[at + 1],
    total = report[at + 3];
  const progress = () => {
    switch (report[at]) {
      case 3:
        return "Assign a crew member at this depot.";
      case 4:
        return "Build track within 10 of this depot.";
      case 5:
        return "Build and staff a second depot.";
      case 6:
        return "No delivery point. Put a storehouse or warehouse inside one depot’s green circle, opposite the mines or lodges.";
      case 7:
        return "Join the tracks. Finish every segment and run track within 10 of each depot.";
      case 8:
        return "Out of coal. Each trip needs 1 coal.";
      case 9:
        return "Waiting for cargo · Staff a mine or lodge within 16. Delivery needs storage within 18 of the far depot.";
      case 10:
        return "Loading " + loads + " / 8 · Departs in " + report[at + 2] + "s";
      case 11:
        return "In transit · " + loads + " / 8 loads aboard";
      case 12:
        return "Returning empty for the next pickup";
      case 13:
        return loads
          ? "Receiving · " + loads + " loads inbound"
          : "Receiving depot · Waiting for train";
      case 15:
        return "Vehicles are collecting nearby freight. Release a vehicle for rail pickup.";
      case 17:
        return (
          "Route interrupted · Crew carrying " +
          loads +
          " loads to storage · " +
          report[at + 2] +
          "s travel"
        );
      case 16:
        return "Place a mine or forester’s lodge within 16 of this depot.";
      default:
        return "Checking the freight line…";
    }
  };
  return (
    progress() +
    (total ? " · " + total.toLocaleString("en-US") + " loads delivered" : "")
  );
}

export class WorkplacePanel {
  private site = -1;
  private root = document.getElementById("workplace-controls")!;
  private warning = document.getElementById("workplace-warning")!;
  private yieldRow = document.getElementById("mine-yield")!;
  private add = document.getElementById("assign-idle") as HTMLButtonElement;
  private upgrade = document.querySelector<HTMLButtonElement>("#mine-upgrade")!;
  private trade = document.getElementById("trade-controls")!;
  private selectedRoute = 0;
  private tabs = [0, 1, 2].map((i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "route-" + i;
    button.onclick = () => {
      this.selectedRoute = i;
      this.newTab = true;
    };
    document.getElementById("trade-routes")!.append(button);
    return button;
  });
  private newTab = false;
  private from = document.querySelector<HTMLSelectElement>("#trade-from")!;
  private to = document.querySelector<HTMLSelectElement>("#trade-to")!;
  private start = document.querySelector<HTMLButtonElement>("#trade-action")!;
  private slots = Array.from({ length: 4 }, () => {
    const row = document.createElement("div");
    row.innerHTML = "<span></span><i><b></b></i><button>Release</button>";
    document.getElementById("workplace-slots")!.append(row);
    return {
      row,
      label: row.querySelector("span")!,
      bar: row.querySelector("b")!,
      release: row.querySelector("button")!,
      id: -1,
    };
  });
  constructor(send: (command: object) => void) {
    this.warning.insertAdjacentHTML("afterbegin", hudIcon("unstaffed"));
    this.add.onclick = () =>
      send({ type: "assignWorkplace", building: this.site });
    for (const slot of this.slots)
      slot.release.onclick = () => send({ type: "stop", ids: [slot.id] });
    this.upgrade.onclick = () =>
      send({ type: "mineUpgrade", building: this.site });
    for (const select of [this.from, this.to]) {
      GOODS.forEach((name, i) =>
        select.add(
          new Option(
            (select === this.to ? IMPORT_LOTS : TRADE_LOTS)[i] +
              " " +
              name.toLowerCase(),
            String(i),
          ),
        ),
      );
      select.onchange = () => {
        if (this.from.value === this.to.value)
          (select === this.from ? this.to : this.from).value = String(
            (Number(select.value) + 1) % GOODS.length,
          );
      };
    }
    this.start.onclick = () =>
      send({
        type: "trade",
        index: this.selectedRoute,
        building: this.site,
        from: this.from.disabled ? -1 : Number(this.from.value),
        to: this.to.disabled ? -1 : Number(this.to.value),
      });
  }
  update(
    site: number,
    kind: number,
    data: Float32Array,
    details: Float32Array,
    paused: boolean,
    idle: number,
    sawyers: number,
    stock: number[],
    age: number,
    tech: number,
    production = -1,
    railReport: Float32Array,
  ) {
    const changed = this.site !== site;
    this.site = site;
    this.root.classList.toggle("hidden", site < 0 || !workplace(kind, tech));
    if (site < 0 || !workplace(kind, tech)) return;
    const service: Record<number, [string, string]> = {
      28: ["Train crew", kind === 28 ? trainStatus(railReport, site) : ""],
      9: [
        "Hospital staff",
        "Each worker heals nearby resting units by 3 HP/s within 12 units.",
      ],
      24: [
        "Operators",
        "The best staffed office adds 12 warning range per operator.",
      ],
      26: [
        "Builders",
        "Assign up to 3 workers for full construction vehicle production.",
      ],
      27: [
        "Warehouse staff",
        "Deliveries accepted. The best staffed warehouse adds 10% speed per worker, up to 30%.",
      ],
    };
    const at = site * WORKPLACE_SIZE,
      factory = kind === 22,
      colliery = kind === 23,
      mine = kind === 8,
      mill = kind === 14,
      trade = kind === 16,
      smelter = kind === 18,
      refinery = kind === 17 || smelter,
      input = smelter ? 3 : 5,
      setting = data[at + 9],
      { capacity, count } = staffing(kind, data, at);
    this.yieldRow.classList.toggle("hidden", !mine);
    this.upgrade.classList.toggle("hidden", !mine || setting === 5);
    this.trade.classList.toggle("hidden", !trade);
    if (mine) {
      const level = setting - 1;
      if (this.yieldRow.dataset.level !== String(level)) {
        this.yieldRow.innerHTML = MINE_LOADS[level]
          .map((n, i) =>
            n
              ? `<span>${hudIcon(RAW_GOODS[i].toLowerCase())}<strong>${n}</strong> ${RAW_GOODS[i]}</span>`
              : "",
          )
          .join("");
        this.yieldRow.dataset.level = String(level);
      }
      const cost = MINE_UPGRADES[level];
      if (cost) {
        const locked = level === 3 ? age < 5 : level === 2 && age < 4;
        this.upgrade.disabled =
          paused || locked || cost.some((n, i) => stock[i] < n);
        this.upgrade.dataset.blocked = locked
          ? level === 3
            ? "Advance to Industrial for coal."
            : "Advance to Gunpowder to unlock sulfur."
          : missingStock(cost, stock);
        this.upgrade.textContent = locked
          ? level === 3
            ? "Coal · Requires Industrial Age"
            : "Sulfur · Requires Gunpowder Age"
          : "Add " +
            ["bronze", "iron", "sulfur", "coal"][level] +
            (level === 3 ? " · " : " and a slot · ") +
            cost
              .map((n, i) => (n ? n + " " + GOODS[i].toLowerCase() : ""))
              .filter(Boolean)
              .join(" · ");
      }
    }
    const routes = trade ? tradeRoutes(setting) : [],
      orders = routes.filter((r) => r !== null);
    if (trade) {
      for (const select of [this.from, this.to])
        select.options[7].hidden = select.options[7].disabled = age < 5;
      if (changed) this.selectedRoute = 0;
      const active = routes[this.selectedRoute];
      let assigned = 0;
      for (let j = 1; j <= 5; j += 2) if (data[at + j] >= 0) assigned++;
      let rank = 0;
      this.tabs.forEach((tab, i) => {
        const r = routes[i],
          available = r && rank++ < assigned;
        tab.setAttribute("aria-pressed", String(i === this.selectedRoute));
        tab.textContent = r
          ? GOODS[r[0]] + " → " + GOODS[r[1]]
          : "＋ Route " + (i + 1);
        tab.classList.toggle("waiting", !!r && !available);
        tab.title = !r
          ? "Set an exchange"
          : available
            ? "View or stop this exchange"
            : "Assign another trader for this route";
      });
      if (changed || this.newTab || active) {
        this.from.value = String(active?.[0] ?? 0);
        this.to.value = String(active?.[1] ?? 4);
        this.newTab = false;
      }
      this.from.disabled = this.to.disabled = paused || !!active;
      const duplicate =
        !active &&
        orders.some(
          ([a, b]) =>
            a === Number(this.from.value) && b === Number(this.to.value),
        );
      this.start.disabled = paused || duplicate;
      this.start.textContent = active
        ? "Stop trade"
        : duplicate
          ? "Route already active"
          : "Start trade";
    }
    const tradeState = (rank: number) => {
      const r = orders[rank % orders.length];
      return !r
        ? "Waiting"
        : stock[r[0]] < TRADE_LOTS[r[0]]
          ? "Needs " + GOODS[r[0]].toLowerCase()
          : GOODS[r[0]] + " → " + GOODS[r[1]];
    };
    let rank = 0;
    this.slots.forEach((slot, i) => {
      slot.id = data[at + 1 + 2 * i];
      const progress = data[at + 2 + 2 * i];
      slot.row.classList.toggle("hidden", slot.id < 0);
      if (slot.id < 0) return;
      rank++;
      const phase = details[slot.id * 5 + 1];
      const action =
        phase === 4
          ? "Delivering"
          : phase === 2
            ? "Approaching"
            : phase !== 3
              ? "Away"
              : service[kind]
                ? "On duty"
                : factory
                  ? production < 0
                    ? "Awaiting order"
                    : "Assembling"
                  : railReport[site * 4] === 14 && progress >= 1
                    ? "Waiting for train"
                    : colliery
                      ? "Mining"
                      : refinery
                        ? stock[input] < 10
                          ? smelter
                            ? "Needs iron"
                            : "Needs sulfur"
                          : smelter
                            ? "Smelting iron"
                            : "Refining"
                        : trade
                          ? tradeState(rank - 1)
                          : mill
                            ? "Sawing"
                            : progress >= 1
                              ? age >= 5
                                ? age >= 6
                                  ? "Waiting for truck"
                                  : "Waiting for tractor"
                                : "Waiting for cart"
                              : mine
                                ? "Mining"
                                : progress < 0.8
                                  ? "Growing"
                                  : "Cutting";
      slot.label.textContent =
        (service[kind]
          ? "Worker "
          : factory
            ? "Machinist "
            : colliery
              ? "Coal miner "
              : refinery
                ? smelter && age >= 5
                  ? "Steelworker "
                  : "Refiner "
                : trade
                  ? "Trader "
                  : mill
                    ? "Sawyer "
                    : mine
                      ? "Miner "
                      : "Forester ") +
        rank +
        " · " +
        action;
      slot.bar.style.width =
        100 * (factory ? Math.max(0, production) : progress) + "%";
      slot.release.disabled = paused;
    });
    document.getElementById("workplace-title")!.textContent =
      service[kind]?.[0] ??
      (factory
        ? "Machinists"
        : colliery
          ? "Coal miners"
          : refinery
            ? smelter && age >= 5
              ? "Steelworkers"
              : "Refiners"
            : trade
              ? "Traders"
              : mill
                ? "Sawyers"
                : mine
                  ? "Mine level " + setting + " · Miners"
                  : "Foresters");
    document.getElementById("workplace-count")!.textContent =
      count + " / " + capacity;
    this.warning.hidden = count > 0;
    const shortage = document.getElementById("staff-shortage")!;
    shortage.hidden = count === 0 || count === capacity;
    if (!shortage.hidden)
      shortage.textContent =
        Math.round((100 * count) / capacity) +
        "% staffed · " +
        (capacity - count) +
        " more needed";
    const boost = sawyerBonus(tech);
    const seconds = Number(
      (12 / timberRate(tech) / (1 + (boost * sawyers) / 100)).toFixed(1),
    );
    document.getElementById("workplace-info")!.textContent =
      service[kind]?.[1] ??
      (factory
        ? "Each machinist adds 25% assembly speed. Idle machines use no fuel."
        : colliery
          ? "Extract 10 coal per load for vehicles and freight trains."
          : refinery
            ? `Each worker refines 10 ${smelter ? "iron" : "sulfur"} into ${smelter ? metalYield(tech) : 5} ${smelter ? "metal" : "gunpowder"} every ${refiningSeconds(tech)}s. ${Math.floor(stock[input] || 0)} ${smelter ? "iron" : "sulfur"} in storage.`
            : trade
              ? (orders.length > count
                  ? orders.length - count + " routes waiting for staff. "
                  : "") +
                `Each trader exchanges a lot every ${tradeSeconds(tech)}s. Extra traders repeat routes in order.`
              : mill
                ? `+${boost * sawyers}% timber production at lodges within 20 units. Each active sawyer adds ${boost}%, up to ${boost * 3}%.`
                : mine
                  ? "Per miner · " +
                    ((tech & 8 ? 6 : 9) / (knows(tech, 22) ? 1.35 : 1)).toFixed(
                      1,
                    ) +
                    "s per load, plus delivery."
                  : sawyers
                    ? `10 wood every ${seconds}s per forester · Sawmill +${boost * sawyers}%`
                    : `One tree planted for every tree cut. Each yields 10 wood in ${seconds}s, plus travel.`);
    this.add.disabled = paused || count === capacity || !idle;
    this.add.dataset.blocked =
      count === capacity
        ? `Fully staffed. All ${capacity} positions are filled.`
        : "No idle workers. Train one at a storehouse or reassign a worker.";
    this.add.textContent =
      count === capacity
        ? "Fully staffed"
        : idle
          ? "Assign idle worker"
          : "No idle workers";
    this.add.title =
      "You can also select workers and right-click this building.";
  }
}
