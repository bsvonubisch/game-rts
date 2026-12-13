// Lightweight screen-space labels, updated from simulation snapshots and projected
// with the camera. Completed buildings never retain a floating construction label.
import type { OverlayLayout } from "./overlay-layout";
export class ConstructionView {
  private labels = new Map<number, HTMLDivElement>();
  private sites: { id: number; x: number; z: number; kind: number }[] = [];
  update(
    buildings: Float32Array,
    details: Float32Array,
    flags: Uint8Array,
    paused: boolean,
    names: (kind: number) => string,
  ) {
    this.sites = [];
    const active = new Set<number>();
    for (let i = 0; i < buildings.length; i += 4) {
      const progress = buildings[i + 3];
      if (progress < 0 || progress >= 1) continue;
      const id = i / 4;
      active.add(id);
      this.sites.push({
        id,
        kind: buildings[i],
        x: buildings[i + 1],
        z: buildings[i + 2],
      });
      let label = this.labels.get(id);
      if (!label) {
        label = document.createElement("div");
        label.className = "construction-label";
        label.dataset.building = String(id);
        label.innerHTML =
          '<strong></strong><div class="construction-meter" role="progressbar" aria-label="Construction progress" aria-valuemin="0" aria-valuemax="100"><i></i></div><small></small>';
        document.body.append(label);
        this.labels.set(id, label);
      }
      let working = 0,
        assigned = 0;
      for (let u = 0; u < details.length; u += 5)
        if (
          details[u + 4] === id &&
          (details[u + 1] === 5 || details[u + 1] === 6)
        ) {
          assigned++;
          if (details[u + 1] === 6) working++;
        }
      const percent = Math.floor(progress * 100);
      label.querySelector("strong")!.textContent =
        `${names(buildings[i])} · ${percent}%`;
      label.querySelector<HTMLElement>("i")!.style.width = percent + "%";
      label
        .querySelector("[role=progressbar]")!
        .setAttribute("aria-valuenow", String(percent));
      label.querySelector("small")!.textContent = paused
        ? "Construction paused"
        : flags[id] & 2
          ? "Clearing site"
          : working
            ? `Building · ${working} ${working === 1 ? "builder" : "builders"}${flags[id] & 4 ? " · Yard +50%" : ""}`
            : assigned
              ? "Builders approaching"
              : "Needs builders";
      label.classList.toggle("waiting", !assigned);
    }
    for (const [id, label] of this.labels)
      if (!active.has(id)) {
        label.remove();
        this.labels.delete(id);
      }
  }
  position(
    project: (
      x: number,
      y: number,
      z: number,
    ) => { x: number; y: number; z: number },
    ground: (x: number, z: number) => number,
    layout: OverlayLayout,
  ) {
    for (const s of this.sites) {
      const label = this.labels.get(s.id)!,
        p = project(
          s.x,
          ground(s.x, s.z) +
            (s.kind === 13 || s.kind === 14
              ? 8.8
              : s.kind === 5
                ? 6.8
                : s.kind === 3
                  ? 2.3
                  : s.kind === 4
                    ? 7
                    : 5),
          s.z,
        );
      layout.world(label, p);
    }
  }
}
