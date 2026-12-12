import { hudIcon } from "./hud-icons";
import type { OverlayLayout } from "./overlay-layout";
type Point = { x: number; y: number; z: number };
export class WorldBadges {
  private badges = new Map<string, { el: HTMLDivElement; point: Point }>();
  private lastUpdate = -1000;
  update(
    units: {
      position: Point;
      task: number;
      healing: boolean;
      worker: boolean;
      alive: boolean;
      tower: boolean;
    }[],
    halls: { id: number; point: Point }[],
    nextAge: string | null,
    research: {
      hall: number;
      progress: number;
      name: string;
      seconds: number;
      paused: boolean;
    } | null,
  ) {
    const now = performance.now();
    if (now - this.lastUpdate < 200) return;
    this.lastUpdate = now;
    const used = new Set<string>();
    const show = (key: string, point: Point, type: string, title: string) => {
      used.add(key);
      let item = this.badges.get(key);
      if (!item) {
        const el = document.createElement("div");
        el.className = "world-badge " + type;
        el.dataset.badge = key;
        el.innerHTML =
          type === "advance"
            ? '<span aria-hidden="true">⇧</span>'
            : type === "healing"
              ? '<span aria-hidden="true">+</span>'
              : hudIcon(type === "repairing" ? "repair" : "idle");
        el.title = title;
        el.setAttribute("aria-label", title);
        document.body.append(el);
        item = { el, point };
        this.badges.set(key, item);
      }
      item.point = point;
      return item.el;
    };
    units.forEach((u, id) => {
      if (!u.alive || u.tower) return;
      if (u.healing)
        show("healing:" + id, u.position, "healing", "Regaining health");
      else if (u.worker && u.task === 0)
        show("idle:" + id, u.position, "idle", "Idle · awaiting orders");
      else if (u.task === 9)
        show("repair:" + id, u.position, "repairing", "Repairing building");
    });
    if (nextAge)
      for (const hall of halls)
        show(
          "advance:" + hall.id,
          hall.point,
          "advance",
          nextAge + " ready · select this hall to advance",
        );
    if (research) {
      const hall = halls.find((h) => h.id === research.hall);
      if (hall) {
        const el = show(
          "research:" + hall.id,
          hall.point,
          "research",
          "Age advancement",
        );
        if (!el.querySelector(".research-meter")) {
          el.innerHTML =
            '<strong></strong><div class="research-meter" role="progressbar" aria-label="Age advancement" aria-valuemin="0" aria-valuemax="100"><i></i></div><small></small>';
        }
        const percent = Math.floor(research.progress * 100);
        el.querySelector("strong")!.textContent =
          `Advancing to ${research.name}`;
        el.querySelector<HTMLElement>("i")!.style.width = percent + "%";
        el.querySelector("[role=progressbar]")!.setAttribute(
          "aria-valuenow",
          String(percent),
        );
        el.querySelector("small")!.textContent =
          `${research.paused ? "Paused · " : ""}${percent}% · ${Math.ceil((1 - research.progress) * research.seconds)}s`;
        el.setAttribute(
          "aria-label",
          `${research.name} advancement ${percent}%${research.paused ? ", paused" : ""}`,
        );
      }
    }
    for (const [key, item] of this.badges)
      if (!used.has(key)) {
        item.el.remove();
        this.badges.delete(key);
      }
  }
  position(
    project: (x: number, y: number, z: number) => Point,
    layout: OverlayLayout,
  ) {
    for (const { el, point } of this.badges.values()) {
      const p = project(point.x, point.y, point.z);
      if (el.classList.contains("healing")) p.y -= 5;
      layout.world(el, p);
    }
  }
}
