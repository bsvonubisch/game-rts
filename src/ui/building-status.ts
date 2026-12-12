import { WORKPLACE_SIZE } from "../game/buildings";
import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import type { OverlayLayout } from "./overlay-layout";
export class BuildingStatus {
  private labels = new Map<number, HTMLDivElement>();
  private vacancies = new Map<number, HTMLDivElement>();
  unstaffed(id: number) {
    return this.vacancies.has(id);
  }
  update(
    buildings: Float32Array,
    health: Float32Array,
    workplaces: Float32Array,
    details: Float32Array,
    paused: boolean,
  ) {
    const needed = new Set<number>();
    const empty = new Set<number>();
    for (let id = 0; id < buildings.length / 4; id++) {
      if (buildings[id * 4 + 3] < 1 || health[id * 2] <= 0) continue;
      // Each production slot stores a worker ID and progress. Workers keep
      // their slot on delivery trips. Freight carts have separate assignments.
      const at = id * WORKPLACE_SIZE;
      if (
        workplace(buildings[id * 4]) &&
        workplaces[at + 1] < 0 &&
        workplaces[at + 3] < 0 &&
        workplaces[at + 5] < 0 &&
        workplaces[at + 7] < 0
      ) {
        empty.add(id);
        if (!this.vacancies.has(id)) {
          const el = document.createElement("div");
          el.className = "world-badge unstaffed";
          el.dataset.building = String(id);
          el.setAttribute("role", "img");
          el.setAttribute("aria-label", "No workers assigned");
          el.innerHTML = hudIcon("unstaffed");
          document.body.append(el);
          this.vacancies.set(id, el);
        }
      }
      if (health[id * 2] >= health[id * 2 + 1]) continue;
      needed.add(id);
      let label = this.labels.get(id);
      if (!label) {
        label = document.createElement("div");
        label.className = "building-damage-label";
        label.dataset.building = String(id);
        document.body.append(label);
        this.labels.set(id, label);
      }
      let repairing = false;
      for (let i = 0; i < details.length; i += 5)
        if (details[i + 1] === 9 && details[i + 4] === id) repairing = true;
      const title = repairing
        ? paused
          ? "Repair paused"
          : "Repairing"
        : "Needs repair";
      if (label.title !== title) {
        label.title = title;
        label.setAttribute("aria-label", title);
        label.innerHTML =
          hudIcon("repair") + `<span class="badge-description">${title}</span>`;
      }
      label.classList.toggle("repairing", repairing);
      label.classList.toggle("active-repair", repairing && !paused);
    }
    for (const [id, label] of this.labels)
      if (!needed.has(id)) {
        label.remove();
        this.labels.delete(id);
      }
    for (const [id, label] of this.vacancies)
      if (!empty.has(id)) {
        label.remove();
        this.vacancies.delete(id);
      }
  }
  position(
    anchor: (id: number) => { x: number; y: number; z: number } | null,
    project: (
      x: number,
      y: number,
      z: number,
    ) => { x: number; y: number; z: number },
    layout: OverlayLayout,
    selected?: number,
  ) {
    let labelBottom = Infinity;
    const place = (id: number, label: HTMLDivElement, offset: number) => {
      const a = anchor(id);
      if (!a) {
        label.hidden = true;
        return;
      }
      const p = project(a.x, a.y, a.z);
      p.x += offset;
      p.y -= 5;
      layout.world(label, p);
      if (id === selected && !label.hidden)
        labelBottom = p.y - label.offsetHeight - 4;
    };
    for (const [id, label] of this.labels)
      place(id, label, this.vacancies.has(id) ? -14 : 0);
    for (const [id, label] of this.vacancies)
      place(id, label, this.labels.has(id) ? 14 : 0);
    return labelBottom;
  }
}
