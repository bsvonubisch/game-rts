import { hudIcon } from "./hud-icons";

const minerals = ["Stone", "Bronze", "Iron"];
export class WorkplacePanel {
  private site = -1;
  private root = document.getElementById("workplace-controls")!;
  private options = document.getElementById("mineral-options")!;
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
    this.add.onclick = () =>
      send({ type: "assignWorkplace", building: this.site });
    for (const slot of this.slots)
      slot.release.onclick = () => send({ type: "stop", ids: [slot.id] });
    minerals.forEach((name, i) => {
      const button = document.createElement("button");
      button.innerHTML = hudIcon(name.toLowerCase()) + name;
      button.title = "Changing mineral restarts work on unfinished loads.";
      button.onclick = () =>
        send({ type: "mineral", building: this.site, kind: i + 1 });
      this.options.append(button);
    });
  }
  update(
    site: number,
    kind: number,
    data: Float32Array,
    details: Float32Array,
    paused: boolean,
    idle: number,
  ) {
    this.site = site;
    this.root.classList.toggle(
      "hidden",
      site < 0 || (kind !== 7 && kind !== 8),
    );
    if (site < 0 || (kind !== 7 && kind !== 8)) return;
    const at = site * 7,
      output = data[at],
      mine = kind === 8;
    this.options.classList.toggle("hidden", !mine);
    this.options.querySelectorAll("button").forEach((button, i) => {
      button.setAttribute("aria-pressed", String(output === i + 1));
      button.disabled = paused;
    });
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
              : mine
                ? "Mining"
                : progress < 0.8
                  ? "Growing"
                  : "Cutting";
      slot.label.textContent =
        (mine ? "Miner " : "Forester ") + count + " · " + action;
      slot.bar.style.width = 100 * progress + "%";
      slot.release.disabled = paused;
    });
    document.getElementById("workplace-title")!.textContent = mine
      ? "Miners"
      : "Foresters";
    document.getElementById("workplace-count")!.textContent = count + " / 3";
    document.getElementById("workplace-info")!.textContent = mine
      ? "10 " +
        minerals[output - 1].toLowerCase() +
        " per load · " +
        [0, 7, 9, 11][output] +
        "s underground, plus travel."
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
