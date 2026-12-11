import { hudIcon } from "./hud-icons";
type Point = { x: number; y: number; z: number };
export class WorldBadges {
  private badges = new Map<string, { el: HTMLDivElement; point: Point }>();
  private lastUpdate = -1000;
  update(
    units: {
      position: Point;
      task: number;
      worker: boolean;
      alive: boolean;
      tower: boolean;
    }[],
    halls: { id: number; point: Point }[],
    nextAge: string | null,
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
            : hudIcon(type === "repairing" ? "repair" : "idle");
        el.title = title;
        el.setAttribute("aria-label", title);
        document.body.append(el);
        item = { el, point };
        this.badges.set(key, item);
      }
      item.point = point;
    };
    units.forEach((u, id) => {
      if (!u.alive || u.tower) return;
      if (u.worker && u.task === 0)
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
    for (const [key, item] of this.badges)
      if (!used.has(key)) {
        item.el.remove();
        this.badges.delete(key);
      }
  }
  position(project: (x: number, y: number, z: number) => Point) {
    for (const { el, point } of this.badges.values()) {
      const p = project(point.x, point.y, point.z);
      el.hidden =
        p.z < 0 ||
        p.z > 1 ||
        p.x < 0 ||
        p.x > innerWidth ||
        p.y < 108 ||
        p.y > innerHeight - 60;
      el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
    }
  }
}
