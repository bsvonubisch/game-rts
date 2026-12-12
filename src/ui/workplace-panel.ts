import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import { MINE_LOAD } from "../game/buildings";

const minerals = ["Stone", "Bronze", "Iron"];
export class WorkplacePanel {
  private site = -1;
  private root = document.getElementById("workplace-controls")!;
  private warning = document.getElementById("workplace-warning")!;
  private yieldRow = document.getElementById("mine-yield")!;
  private add = document.getElementById("assign-idle") as HTMLButtonElement;
  private slots = Array.from({ length: 3 }, () => {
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
    this.yieldRow.innerHTML = minerals
      .map(
        (name, i) =>
          `<span>${hudIcon(name.toLowerCase())}<strong>${MINE_LOAD[i + 1]}</strong> ${name}</span>`,
      )
      .join("");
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
  ) {
    this.site = site;
    this.root.classList.toggle("hidden", site < 0 || !workplace(kind));
    if (site < 0 || !workplace(kind)) return;
    const at = site * 7,
      mine = kind === 8,
      mill = kind === 14,
      trade = kind === 16,
      tradeState =
        stock[4] > 50
          ? "Reserve full"
          : stock[2] < 5
            ? "Needs bronze"
            : "Trading";
    this.yieldRow.classList.toggle("hidden", !mine);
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
        (trade ? "Trader " : mill ? "Sawyer " : mine ? "Miner " : "Forester ") +
        count +
        " · " +
        action;
      slot.bar.style.width = 100 * progress + "%";
      slot.release.disabled = paused;
    });
    document.getElementById("workplace-title")!.textContent = trade
      ? "Traders"
      : mill
        ? "Sawyers"
        : mine
          ? "Miners"
          : "Foresters";
    document.getElementById("workplace-count")!.textContent = count + " / 3";
    this.warning.hidden = count > 0;
    document.getElementById("workplace-info")!.textContent = trade
      ? "Each trader exchanges 5 bronze for 10 gunpowder every 12s. Imports pause when the next lot would exceed 60."
      : mill
        ? `+${20 * sawyers}% timber production at lodges within 20 units. Each active sawyer adds 20%, up to 60%.`
        : mine
          ? "Per miner · 9s per load, plus delivery."
          : sawyers
            ? `10 wood every ${(12 / (1 + 0.2 * sawyers)).toFixed(1)}s per forester · Sawmill +${20 * sawyers}%`
            : "One tree planted for every tree cut. Each yields 10 wood in 12s, plus travel.";
    this.add.disabled = paused || count === 3 || !idle;
    this.add.textContent =
      count === 3
        ? "Fully staffed"
        : idle
          ? "Assign idle worker"
          : "No idle workers";
    this.add.title =
      "You can also select workers and right-click this building.";
  }
}
