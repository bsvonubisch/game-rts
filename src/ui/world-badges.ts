import { projects } from "../game/technologies";
import { hudIcon } from "./hud-icons";
import type { OverlayLayout } from "./overlay-layout";
type Point = { x: number; y: number; z: number };
export class WorldBadges {
  private badges = new Map<string, { el: HTMLDivElement; point: Point }>();
  private lastUpdate = -1000;
  due() {
    return performance.now() - this.lastUpdate >= 200;
  }
  update(
    units: {
      position: Point;
      task: number;
      healing: boolean;
      worker: boolean;
      freeCart: boolean;
      freightName: string; // Name changes on advancement.
      academy: number;
      alive: boolean;
      tower: boolean;
    }[],
    transport: Int32Array,
    sites: { id: number; point: Point; academy: boolean }[],
    study: number[],
    paused: boolean,
    nextAge: string | null,
    research: {
      hall: number;
      progress: number;
      name: string;
      seconds: number;
      paused: boolean;
    } | null,
  ) {
    const halls = sites.filter((s) => !s.academy);
    this.lastUpdate = performance.now();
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
            : type === "teaching"
              ? hudIcon("book")
              : type === "occupants"
                ? hudIcon("population") + "<span></span>"
                : type === "healing"
                  ? hudIcon("healing")
                  : hudIcon(type === "repairing" ? "repair" : "idle");
        document.body.append(el);
        item = { el, point };
        this.badges.set(key, item);
      }
      if (item.el.title !== title) {
        item.el.title = title;
        item.el.setAttribute("aria-label", title);
      }
      item.point = point;
      return item.el;
    };
    const project = projects[study[1]];
    const staff = new Map<number, number>();
    // Only seated passengers count. Reservations still appear in the manifest.
    const seated = new Map<number, number>();
    for (let i = 0; i < transport.length; i += 2) {
      if (transport[i + 1] !== 1) continue;
      const car = transport[i];
      seated.set(car, (seated.get(car) ?? 0) + 1);
    }
    units.forEach((u, id) => {
      if (!u.alive || u.tower) return;
      const count = seated.get(id);
      if (count) {
        const el = show(
          "occupants:" + id,
          u.position,
          "occupants",
          count + (count === 1 ? " passenger aboard" : " passengers aboard"),
        );
        el.querySelector("span")!.textContent = String(count);
        el.classList.toggle("with-healing", u.healing);
      }
      if (project && u.academy >= 0)
        staff.set(u.academy, (staff.get(u.academy) ?? 0) + 1);
      if (project && u.academy >= 0 && !paused)
        show(
          "teacher:" + id,
          u.position,
          "teaching",
          "Researching " + project[0],
        );
      else if (u.freeCart && u.task === 0)
        show(
          "cart:" + id,
          u.position,
          "idle freight",
          "Idle " + u.freightName + " · Assign to a lodge or mine",
        );
      else if (u.healing)
        show("healing:" + id, u.position, "healing", "Regaining health");
      else if (u.worker && u.task === 0)
        show("idle:" + id, u.position, "idle", "Idle · awaiting orders");
      else if (u.task === 9)
        show("repair:" + id, u.position, "repairing", "Repairing building");
    });
    if (project)
      for (const site of sites) {
        if (!site.academy) continue;
        const count = staff.get(site.id) ?? 0;
        if (!count && study[2] > 0) continue;
        const percent = Math.floor((100 * study[3 + study[1]]) / project[2]);
        const el = show("academy:" + site.id, site.point, "study", project[0]);
        if (!el.querySelector("i"))
          el.innerHTML = hudIcon("academy") + "<span></span><i></i>";
        const label = paused
          ? "Paused"
          : !count
            ? "Needs researcher"
            : project[0] + " · " + percent + "%";
        el.querySelector("span")!.textContent = label;
        el.querySelector("i")!.style.width = percent + "%";
        el.classList.toggle("waiting", !count || paused);
        el.setAttribute("aria-label", label + " · " + count + " researchers");
        el.title = label;
      }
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
      if (el.classList.contains("occupants")) {
        p.y -= 5;
        if (el.classList.contains("with-healing")) p.x += 27;
      }
      layout.world(el, p);
    }
  }
}
