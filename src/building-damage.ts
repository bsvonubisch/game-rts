import { hudIcon } from "./hud-icons";
export class BuildingDamage {
  private labels = new Map<number, HTMLDivElement>();
  update(
    buildings: Float32Array,
    health: Float32Array,
    details: Float32Array,
    paused: boolean,
  ) {
    const needed = new Set<number>();
    for (let id = 0; id < buildings.length / 4; id++) {
      if (
        buildings[id * 4 + 3] < 1 ||
        health[id * 2] <= 0 ||
        health[id * 2] >= health[id * 2 + 1]
      )
        continue;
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
    }
    for (const [id, label] of this.labels)
      if (!needed.has(id)) {
        label.remove();
        this.labels.delete(id);
      }
  }
  position(
    anchor: (id: number) => { x: number; y: number; z: number } | null,
    project: (
      x: number,
      y: number,
      z: number,
    ) => { x: number; y: number; z: number },
  ) {
    for (const [id, label] of this.labels) {
      const a = anchor(id);
      if (!a) {
        label.hidden = true;
        continue;
      }
      const p = project(a.x, a.y + 0.35, a.z);
      label.hidden =
        p.z < 0 ||
        p.z > 1 ||
        p.x < 0 ||
        p.x > innerWidth ||
        p.y < 100 ||
        p.y > innerHeight - 60;
      label.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
    }
  }
}
