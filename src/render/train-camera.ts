import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import type { RailView } from "../art/railway";
import type { CoastalLine } from "../art/coastal-line";

// Track a pickup depot, never its train's transient array index. The coastal
// service has a dedicated camera target, including while it crosses a tunnel.
export class TrainCamera {
  private site: number | "pier" | null = null;
  private first = false;
  constructor(private button: HTMLButtonElement) {
    button.onclick = () => this.stop();
  }
  start(site: number | "pier", title: string, camera: ArcRotateCamera) {
    this.site = site;
    this.button.title = "Stop following " + title + " (Esc)";
    this.button.setAttribute("aria-label", this.button.title);
    this.button.querySelector("#dispatch-watching")!.textContent =
      site === "pier" ? "Pier" : title;
    this.button.hidden = false;
    this.first = true;
    camera.radius = Math.min(camera.radius, 29);
  }
  stop() {
    if (this.site === null) return;
    this.site = null;
    this.button.hidden = true;
  }
  update(
    camera: ArcRotateCamera,
    rail: RailView,
    coast: CoastalLine,
    tankers: Float32Array,
    dt: number,
  ) {
    if (this.site === null) return;
    let point;
    if (this.site === "pier") point = coast.focus();
    else
      for (let j = 0; j < tankers.length; j += 7) {
        if (tankers[j] === this.site) {
          point = rail.focus(j / 7);
          break;
        }
      }
    if (!point) {
      this.stop();
      return;
    }
    const amount = this.first ? 1 : 1 - Math.exp(-dt * 9);
    this.first = false;
    const t = camera.target;
    t.x += (point.x - t.x) * amount;
    t.z += (point.z - t.z) * amount;
    t.y = 0;
  }
}
