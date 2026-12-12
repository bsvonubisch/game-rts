import { WORKPLACE_SIZE } from "../game/buildings";
import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import type { OverlayLayout } from "./overlay-layout";
export class BuildingStatus {
  private labels = new Map<number, HTMLDivElement>();
  private vacancies = new Map<number, HTMLDivElement>();
  staffing(id: number) {
    const title = this.vacancies.get(id)?.title;
    return title ? " · " + title : "";
  }
  update(
    buildings: Float32Array,
    health: Float32Array,
    workplaces: Float32Array,
    details: Float32Array,
    paused: boolean,
    tech = 0,
  ) {
    const needed = new Set<number>();
    const empty = new Set<number>();
    for (let id = 0; id < buildings.length / 4; id++) {
      if (buildings[id * 4 + 3] < 1 || health[id * 2] <= 0) continue;
      // Each production slot stores a worker ID and progress. Workers keep
      // their slot on delivery trips. Freight carts have separate assignments.
      const at = id * WORKPLACE_SIZE;
      const kind = buildings[id * 4];
      if (workplace(kind, tech)) {
        const capacity =
          kind === 8
            ? Math.min(4, workplaces[at + 9])
            : kind === 24
              ? 2
              : kind === 22 || kind === 23
                ? 4
                : 3;
        let count = 0;
        for (let slot = 0; slot < capacity; slot++)
          if (workplaces[at + 1 + slot * 2] >= 0) count++;
        if (count < capacity) {
          empty.add(id);
          let el = this.vacancies.get(id);
          if (!el) {
            el = document.createElement("div");
            el.dataset.building = String(id);
            el.setAttribute("role", "img");
            document.body.append(el);
            this.vacancies.set(id, el);
          }
          const title = count
            ? count +
              " / " +
              capacity +
              " workers · " +
              Math.round((count * 100) / capacity) +
              "% staffed"
            : "No workers assigned";
          if (el.title !== title) {
            el.title = title;
            el.setAttribute("aria-label", title);
            el.className = count
              ? "world-badge short-staffed"
              : "world-badge unstaffed";
            el.innerHTML =
              hudIcon("unstaffed") + (count ? count + "/" + capacity : "");
          }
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
      place(id, label, this.vacancies.has(id) ? -23 : 0);
    for (const [id, label] of this.vacancies)
      place(id, label, this.labels.has(id) ? 23 : 0);
    return labelBottom;
  }
}
