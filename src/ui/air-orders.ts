import { HALF_MAP } from "../world/map-size";

type Point = { x: number; z: number };
type Site = { id: number; kind: number; progress: number };

// A map click previews the order. Only the panel can commit it.
export class AirOrders {
  private panel = document.getElementById("strike-controls")!;
  private label = document.getElementById("strike-status")!;
  private choose = document.getElementById(
    "strike-choose",
  ) as HTMLButtonElement;
  private confirm = document.getElementById(
    "strike-launch",
  ) as HTMLButtonElement;
  private back = document.getElementById("strike-cancel")!;
  private site = -1;
  private cooldown = 0;
  private paused = false;
  private selecting = false;
  private pinned = false;
  point: Point | null = null;
  get aiming() {
    return this.selecting;
  }
  constructor(issue: (id: number, point: Point) => void) {
    this.choose.onclick = () => {
      this.selecting = true;
      this.paint();
    };
    this.back.onclick = () => this.cancel();
    this.confirm.onclick = () => {
      if (
        !this.pinned ||
        !this.point ||
        this.paused ||
        this.site < 0 ||
        this.cooldown > 0
      )
        return;
      issue(this.site, this.point);
      this.cancel();
    };
  }
  cancel() {
    this.selecting = this.pinned = false;
    this.point = null;
    this.paint();
  }
  aim(p: Point | null, pin = false) {
    if (!this.selecting || (!pin && this.pinned)) return;
    if (!p || Math.abs(p.x) > HALF_MAP || Math.abs(p.z) > HALF_MAP) {
      if (!this.pinned) this.point = null;
      return;
    }
    this.point = { x: p.x, z: p.z };
    if (pin) {
      this.pinned = true;
      this.paint();
    }
  }
  update(b: Site | null, seconds: number, paused: boolean) {
    const site = b?.kind === 35 && b.progress >= 1 ? b.id : -1;
    const cooldown = Math.ceil(seconds || 0);
    if (
      site === this.site &&
      cooldown === this.cooldown &&
      paused === this.paused
    )
      return;
    const changed = this.site !== site;
    this.site = site;
    this.cooldown = cooldown;
    this.paused = paused;
    this.panel.hidden = site < 0;
    if (changed || cooldown) this.cancel();
    else this.paint();
  }
  private paint() {
    this.choose.hidden = this.selecting || this.cooldown > 0;
    this.confirm.hidden = !this.pinned;
    this.back.hidden = !this.selecting;
    this.choose.disabled = this.confirm.disabled = this.paused;
    const left =
      Math.floor(this.cooldown / 60) +
      ":" +
      String(this.cooldown % 60).padStart(2, "0");
    this.label.textContent = this.paused
      ? "Resume to give orders."
      : this.cooldown
        ? "Recharging · " + left
        : this.pinned
          ? "Friendly fire · Both sides’ units and buildings in the circle take damage. Click again to adjust."
          : this.selecting
            ? "Click the map or minimap to mark a target."
            : "Ready · Map-wide reach · 5 min recharge";
  }
}
