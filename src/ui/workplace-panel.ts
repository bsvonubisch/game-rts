import {
  sawyerBonus,
  timberRate,
  tradeSeconds,
  refiningSeconds,
} from "../game/technologies";
import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import {
  MINE_LOADS,
  WORKPLACE_SIZE,
  TRADE_LOTS,
  GOODS,
  RAW_GOODS,
  MINE_UPGRADES,
} from "../game/buildings";

export class WorkplacePanel {
  private site = -1;
  private root = document.getElementById("workplace-controls")!;
  private warning = document.getElementById("workplace-warning")!;
  private yieldRow = document.getElementById("mine-yield")!;
  private add = document.getElementById("assign-idle") as HTMLButtonElement;
  private upgrade = document.querySelector<HTMLButtonElement>("#mine-upgrade")!;
  private trade = document.getElementById("trade-controls")!;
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
          new Option(TRADE_LOTS[i] + " " + name.toLowerCase(), String(i)),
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
  ) {
    const changed = this.site !== site;
    this.site = site;
    this.root.classList.toggle("hidden", site < 0 || !workplace(kind));
    if (site < 0 || !workplace(kind)) return;
    const at = site * WORKPLACE_SIZE,
      mine = kind === 8,
      mill = kind === 14,
      trade = kind === 16,
      refinery = kind === 17,
      setting = data[at + 9],
      capacity = mine ? setting : 3;
    this.yieldRow.classList.toggle("hidden", !mine);
    this.upgrade.classList.toggle("hidden", !mine || setting === 4);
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
        const locked = level === 2 && age < 4;
        this.upgrade.disabled =
          paused || locked || cost.some((n, i) => stock[i] < n);
        this.upgrade.textContent = locked
          ? "Sulfur · Requires Gunpowder Age"
          : "Add " +
            ["bronze", "iron", "sulfur"][level] +
            " and a slot · " +
            cost
              .map((n, i) => (n ? n + " " + GOODS[i].toLowerCase() : ""))
              .filter(Boolean)
              .join(" · ");
      }
    }
    let tradeState = "Waiting";
    if (trade) {
      const active = setting > 0,
        from = Math.floor((setting - 1) / GOODS.length),
        to = (setting - 1) % GOODS.length;
      if (changed || active) {
        this.from.value = String(active ? from : 0);
        this.to.value = String(active ? to : 4);
      }
      this.from.disabled = this.to.disabled = paused || active;
      this.start.disabled = paused;
      this.start.textContent = active ? "Stop trade" : "Start trade";
      if (active)
        tradeState =
          stock[from] < TRADE_LOTS[from]
            ? "Needs " + GOODS[from].toLowerCase()
            : "Trading";
    }
    let count = 0;
    this.slots.forEach((slot, i) => {
      slot.id = data[at + 1 + 2 * i];
      const progress = data[at + 2 + 2 * i];
      slot.row.classList.toggle("hidden", slot.id < 0);
      if (slot.id < 0) return;
      count++;
      const phase = details[slot.id * 5 + 1];
      const action =
        phase === 4
          ? "Delivering"
          : phase === 2
            ? "Approaching"
            : phase !== 3
              ? "Away"
              : refinery
                ? stock[5] < 10
                  ? "Needs sulfur"
                  : "Refining"
                : trade
                  ? tradeState
                  : mill
                    ? "Sawing"
                    : progress >= 1
                      ? "Waiting for cart"
                      : mine
                        ? "Mining"
                        : progress < 0.8
                          ? "Growing"
                          : "Cutting";
      slot.label.textContent =
        (refinery
          ? "Refiner "
          : trade
            ? "Trader "
            : mill
              ? "Sawyer "
              : mine
                ? "Miner "
                : "Forester ") +
        count +
        " · " +
        action;
      slot.bar.style.width = 100 * progress + "%";
      slot.release.disabled = paused;
    });
    document.getElementById("workplace-title")!.textContent = refinery
      ? "Refiners"
      : trade
        ? "Traders"
        : mill
          ? "Sawyers"
          : mine
            ? "Mine level " + capacity + " · Miners"
            : "Foresters";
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
    document.getElementById("workplace-info")!.textContent = refinery
      ? `Each worker refines 10 sulfur into 5 gunpowder every ${refiningSeconds(tech)}s. ` +
        Math.floor(stock[5] || 0) +
        " sulfur in storage."
      : trade
        ? `Each trader repeats this exchange every ${tradeSeconds(tech)}s until stopped. Trade waits when exports run out.`
        : mill
          ? `+${boost * sawyers}% timber production at lodges within 20 units. Each active sawyer adds ${boost}%, up to ${boost * 3}%.`
          : mine
            ? "Per miner · " + (tech & 8 ? 6 : 9) + "s per load, plus delivery."
            : sawyers
              ? `10 wood every ${seconds}s per forester · Sawmill +${boost * sawyers}%`
              : `One tree planted for every tree cut. Each yields 10 wood in ${seconds}s, plus travel.`;
    this.add.disabled = paused || count === capacity || !idle;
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
