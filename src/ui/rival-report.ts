import { taskAt, enemySite, names } from "../game/rival";
export class RivalReport {
  private button = document.getElementById("rival-focus") as HTMLButtonElement;
  private panel = document.getElementById("rival-report")!;
  private title = document.getElementById("rival-task")!;
  private stock = document.getElementById("rival-stock")!;
  private meter = document.getElementById("rival-progress")!;
  private counts = document.getElementById("rival-people")!;
  private center: { x: number; z: number } | null = null;
  constructor(focus: (x: number, z: number) => void) {
    this.button.onclick = () => {
      if (this.center) focus(this.center.x, this.center.z);
    };
  }
  update(
    info: Float32Array,
    units: Float32Array,
    town: Float32Array,
    camera: { x: number; z: number },
  ) {
    const status = town[0];
    this.button.hidden = !status;
    if (!status) {
      this.center = null;
      this.panel.hidden = true;
      return;
    }
    const defeated = status === -1;
    this.button.disabled = defeated;
    const label = defeated ? "Town defeated" : "Rival town ↗";
    if (this.button.textContent !== label) this.button.textContent = label;
    if (defeated) {
      this.panel.hidden = true;
      return;
    }
    let site = -1,
      hasYard = false;
    for (let id = 0; id < units.length / 8; id++) {
      if (units[id * 8 + 3] <= 0) continue;
      const kind = info[id * 3];
      if (kind === 8 && town[taskAt(id)] !== 15)
        this.center = { x: units[id * 8], z: units[id * 8 + 1] };
      if (kind === 11) hasYard = true;
      if (enemySite(kind) && [6, 12].includes(town[taskAt(id)])) site = id;
    }
    if (
      !this.center ||
      Math.hypot(camera.x - this.center.x, camera.z - this.center.z) > 26
    ) {
      this.panel.hidden = true;
      return;
    }
    this.panel.hidden = false;
    const line = (el: HTMLElement, text: string) => {
      if (el.textContent !== text) el.textContent = text;
    };
    const activity =
      site >= 0
        ? town[taskAt(site)] === 6
          ? "Building " + names[info[3 * site]].toLowerCase()
          : "Training " + names[town[5]].toLowerCase()
        : town[4]
          ? "Assembling a raid"
          : hasYard
            ? "Preparing recruits"
            : "Collecting supplies";
    line(
      this.title,
      status === 2
        ? "Raids paused"
        : town[3] === 0 && !hasYard
          ? "No workers left"
          : activity,
    );
    line(
      this.stock,
      Math.floor(town[1]) + " wood · " + Math.floor(town[2]) + " stone",
    );
    line(this.counts, town[3] + " workers · " + town[4] + " ready");
    this.meter.hidden = site < 0;
    if (site >= 0)
      this.meter.style.setProperty(
        "--progress",
        Math.round(town[taskAt(site) + 3] * 100) + "%",
      );
  }
}
