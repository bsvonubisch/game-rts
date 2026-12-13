import {
  GOODS,
  TRADE_LOTS,
  tradeRoutes,
  staffing,
  WORKPLACE_SIZE,
} from "../game/buildings";
import { workplace } from "../game/roster";
import { hudIcon } from "./hud-icons";
import type { OverlayLayout } from "./overlay-layout";

// Use the same batch sizes as production. An idle trade slot, receiving
// depot or vacant building isn't waiting for material.
export function missingInputs(
  kind: number,
  setting: number,
  count: number,
  stock: readonly number[],
) {
  if (!count) return;
  if (kind === 17 && stock[5] < 10) return [5];
  if (kind === 18 && stock[3] < 10) return [3];
  if (kind === 28 && setting === 8 && stock[7] < 1) return [7];
  if (kind === 16 && setting) {
    const orders = tradeRoutes(setting)
      .filter((r) => r !== null)
      .slice(0, count);
    const missing = orders
      .map(([from]) => from)
      .filter((k) => stock[k] < TRADE_LOTS[k]);
    if (missing.length) return [...new Set(missing)];
  }
}

export class BuildingStatus {
  private labels = new Map<number, HTMLDivElement>();
  private vacancies = new Map<number, HTMLDivElement>();
  private shortages = new Map<number, HTMLDivElement>();
  hint(id: number) {
    return [this.vacancies.get(id), this.shortages.get(id)]
      .map((el) => (el ? " · " + el.title : ""))
      .join("");
  }
  update(
    buildings: Float32Array,
    health: Float32Array,
    workplaces: Float32Array,
    details: Float32Array,
    paused: boolean,
    flags: Uint8Array,
    stock: readonly number[],
  ) {
    const needed = new Set<number>();
    const empty = new Set<number>();
    const waiting = new Set<number>();
    for (let id = 0; id < buildings.length / 4; id++) {
      if (buildings[id * 4 + 3] < 1 || health[id * 2] <= 0) continue;
      // Each production slot stores a worker ID and progress. Workers keep
      // their slot on delivery trips. Freight carts have separate assignments.
      const at = id * WORKPLACE_SIZE;
      const kind = buildings[id * 4];
      if (workplace(kind)) {
        const { capacity, count } = staffing(kind, workplaces, at);
        const missing = missingInputs(kind, workplaces[at + 9], count, stock);
        if (missing) {
          waiting.add(id);
          let badge = this.shortages.get(id);
          if (!badge) {
            badge = document.createElement("div");
            badge.className = "world-badge shortage";
            badge.dataset.building = String(id);
            badge.setAttribute("role", "img");
            document.body.append(badge);
            this.shortages.set(id, badge);
          }
          const names = missing.map((k) => GOODS[k].toLowerCase());
          const title = "Needs " + names.join(", ");
          if (badge.title !== title) {
            badge.title = title;
            badge.setAttribute("aria-label", title);
            badge.innerHTML =
              names.map(hudIcon).join("") +
              (names.length === 1 ? title : "Missing inputs");
          }
        }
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
      let repairing = !!(flags[id] & 4);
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
    for (const [id, badge] of this.shortages)
      if (!waiting.has(id)) {
        badge.remove();
        this.shortages.delete(id);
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
    const place = (
      id: number,
      label: HTMLDivElement,
      offset: number,
      lift = 0,
    ) => {
      const a = anchor(id);
      if (!a) {
        label.hidden = true;
        return;
      }
      const p = project(a.x, a.y, a.z);
      p.x += offset;
      p.y -= 5 + lift;
      layout.world(label, p);
      if (id === selected && !label.hidden)
        labelBottom = p.y - label.offsetHeight - 4;
    };
    for (const [id, label] of this.labels)
      place(id, label, this.vacancies.has(id) ? -23 : 0);
    for (const [id, label] of this.vacancies)
      place(id, label, this.labels.has(id) ? 23 : 0);
    for (const [id, label] of this.shortages)
      place(
        id,
        label,
        0,
        this.vacancies.has(id) || this.labels.has(id) ? 30 : 0,
      );
    return labelBottom;
  }
}
