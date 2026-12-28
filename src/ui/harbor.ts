import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { FleetView } from "../art/fleet";
const el = (id: string) => document.getElementById("sea-" + id)!;
const boats = [
  "",
  "Rowboat",
  "Transport galley",
  "Cog",
  "Merchant ship",
  "Steam launch",
  "Landing craft",
];
export function navalRow(data: Float32Array, key: number): Float32Array {
  for (let i = 0; i < data.length; i += 20)
    if (data[i] === key) return data.subarray(i, i + 20);
  return data.subarray(0, 0);
}
function shippingStatus(s: Float32Array) {
  const name = [
    "In port",
    "Outbound",
    "Loading",
    "Homebound",
    "Unloading",
    "Out of supplies",
    "Oil reserve full",
    "Passage blocked",
  ][s[12]];
  return (
    (s[15] && s[12] !== 0 ? "Pausing · " : "") +
    name +
    (s[10]
      ? " · " +
        Math.floor(s[10]) +
        " " +
        ["wood", "stone", "bronze", "iron", "sulfur", "coal", "oil"][s[11]]
      : "")
  );
}
const times = [
  "Stone",
  "Bronze",
  "Iron",
  "Medieval",
  "Gunpowder",
  "Industrial",
  "Modern",
];
type Point = { x: number; z: number };
export class Harbor {
  state: Float32Array = new Float32Array();
  coast: Float32Array = new Float32Array();
  private view?: FleetView;
  private age = 0;
  private cargo = false;
  private shipment: Float32Array = new Float32Array();
  private panel = document.getElementById("harbor")!;
  private aim = -1;
  private ready = false;
  private last = "";
  constructor(
    private send: (m: unknown) => void,
    private selection: () => number[],
    private focus: (x: number, z: number) => void,
    private toast: (msg: string) => void,
  ) {
    el("toggle").onclick = () => this.show(this.panel.hidden);
    el("close").onclick = () => this.show(false);
    document.addEventListener("click", (e) => {
      if ((e.target as Element).id !== "dispatch-sea") return;
      document.querySelector<HTMLDialogElement>("#dispatch")?.close();
      this.cargo = this.ready;
      this.show(true);
    });
    el("actions").onclick = (e) => {
      const key = (e.target as Element).closest("button")?.dataset.action;
      if (!key) return;
      const action = Number(key);
      if (action === 30) {
        this.cargo = !this.cargo;
        this.setAim(-1);
        return;
      }
      if (action === 31 || action === 32) {
        const i = action === 31 ? 6 : 2;
        this.focus(this.shipment[i], this.shipment[i + 1]);
        return;
      }
      if (action === 11 || action === 12) {
        const i = action === 11 ? 6 : 2;
        this.focus(this.state[i], this.state[i + 1]);
        return;
      }
      if (action < 0) {
        this.setAim(-1);
        return;
      }
      if ([1, 3, 6, 13].includes(action)) {
        this.setAim(action);
        return;
      }
      if (action === 8 && !this.panel.querySelector("[data-confirm]")) {
        const b = (e.target as HTMLElement).closest("button")!;
        b.dataset.confirm = "true";
        b.textContent = "Confirm";
        return;
      }
      this.order(action);
    };
    window.addEventListener(
      "keydown",
      (e) => {
        if (
          e.key === "Escape" &&
          !this.panel.hidden &&
          !document.querySelector("dialog[open],:popover-open")
        ) {
          e.stopImmediatePropagation();
          if (this.aiming) this.setAim(-1);
          else this.show(false);
        }
      },
      true,
    );
  }
  attach(scene: Scene, shadows: ShadowGenerator) {
    this.view = new FleetView(scene, shadows);
    this.view.update(this.state);
  }
  get aiming() {
    return this.aim >= 0;
  }
  reset(coast: Float32Array) {
    this.coast = coast;
    this.show(false);
    this.last = "";
    this.ready = false;
  }
  private show(on: boolean) {
    this.panel.hidden = !on;
    el("toggle").setAttribute("aria-expanded", String(on));
    this.setAim(-1);
  }
  private setAim(aim: number) {
    this.aim = aim;
    this.view?.mark();
    document.body.classList.toggle("naval-aim", aim >= 0);
    this.draw();
  }
  private order(action: number, p: Point = { x: 0, z: 0 }) {
    const ids = action === 2 ? this.selection() : [];
    if (action === 2 && !ids.length) {
      this.toast("Select infantry or workers first.");
      return;
    }
    this.send({ type: "navy", action, ids, x: p.x, z: p.z });
    this.setAim(-1);
  }
  private near(p: Point) {
    let best: Point | undefined;
    let d = 12;
    for (let i = 0; i < this.coast.length; i += 5) {
      if (
        (this.aim === 3 || this.aim === 13) &&
        this.coast[i + 4] !== this.state[19]
      )
        continue;
      const x = this.coast[i],
        z = this.coast[i + 1],
        m = Math.hypot(p.x - x, p.z - z);
      if (m < d) {
        best = { x, z };
        d = m;
      }
    }
    return best;
  }
  preview(p: Point) {
    const q = this.aim === 6 ? p : this.near(p);
    this.view?.mark(q?.x, q?.z);
  }
  click(p: Point, button: number) {
    if (this.age < 1) return false;
    if (this.aiming) {
      if (button === 2) this.setAim(-1);
      else this.order(this.aim, this.aim === 6 ? p : (this.near(p) ?? p));
      return true;
    }
    if (!this.ready) return false;
    const close = (i: number) =>
      Math.hypot(this.state[i] - p.x, this.state[i + 1] - p.z) < 3.3;
    if (
      this.shipment.length &&
      [2, 6].some(
        (i) =>
          Math.hypot(this.shipment[i] - p.x, this.shipment[i + 1] - p.z) < 3,
      )
    ) {
      this.cargo = true;
      this.show(true);
      return true;
    }
    if (close(6) || close(2)) {
      this.cargo = false;
      this.show(true);
      if (button === 2 && this.selection().length) this.order(2);
      return true;
    }
    return false;
  }
  update(navy: Float32Array, age: number) {
    this.state = navy;
    this.age = age;
    this.view?.update(navy);
    const active = navy[0] === 0;
    this.shipment = navalRow(navy, 4);
    if (!active) this.cargo = false;
    const link = document.getElementById("dispatch-sea");
    if (link) {
      const value = this.shipment.length
        ? "Harbor · " + shippingStatus(this.shipment) + " ↗"
        : "Harbor freight ↗";
      if (link.textContent !== value) link.textContent = value;
    }
    el("toggle").hidden = age < 1;
    if (age < 1 && !this.panel.hidden) this.show(false);
    const count = active ? navy[10] + " / " + navy[11] : "+";
    if (el("count").textContent !== count) el("count").textContent = count;
    if (active && !this.ready && !this.panel.hidden)
      this.focus(navy[2], navy[3]);
    this.ready = active;
    if (!this.panel.hidden) this.draw();
  }
  frame(dt: number, t: number) {
    this.view?.frame(this.state, dt, t);
  }
  private draw() {
    if (this.panel.hidden) return;
    const n = this.state,
      active = this.ready;
    const sh = this.shipment;
    const signature = [
      this.aim,
      this.age,
      active,
      this.cargo,
      ...n.slice(9, 17),
      ...sh.slice(10, 18),
    ].join();
    if (signature === this.last) return;
    this.last = signature;
    el("era").textContent = times[this.age] + " · Harbor";
    el("name").textContent = active ? boats[this.age] : "Build a dock";
    const status = n[12]
      ? n[12] + " approaching"
      : n[13]
        ? "Sailing"
        : n[14]
          ? "At shore"
          : "At sea";
    el("stats").textContent = active
      ? status + " · " + n[10] + "/" + n[11] + " seats"
      : "100 wood · 40 stone";
    const button = (id: number, name: string, full = false) =>
      '<button data-action="' +
      id +
      '" ' +
      (full ? 'class="wide"' : "") +
      ">" +
      name +
      "</button>";
    if (active && this.cargo) {
      el("name").textContent =
        this.age === 6
          ? sh[11] === 6
            ? "Oil tanker"
            : "Container ship"
          : this.age === 5
            ? "Steam barge"
            : "Trading barge";
      el("stats").textContent = sh.length
        ? shippingStatus(sh)
        : "120 wood · 60 stone";
      el("actions").innerHTML = this.aiming
        ? button(-1, "Cancel order", true)
        : (sh.length
            ? button(31, "Find ship") +
              button(32, "Find landing") +
              button(
                14,
                sh[15] ? "Resume service" : "Pause after delivery",
                true,
              )
            : "") +
          (!sh.length || (sh[15] && sh[12] === 0)
            ? button(
                10,
                sh.length ? "Find new route" : "Start best route",
                true,
              ) + button(13, "Choose landing", true)
            : "") +
          button(30, "← Troops", true);
      el("help").textContent = this.aiming
        ? "Click a separate beach near timber, ore or a working drill."
        : sh.length
          ? sh[16] +
            " deliveries · " +
            Math.floor(sh[14]) +
            " landed · " +
            sh[17] +
            " sent by rail. " +
            (sh[12] === 5
              ? "Pause to bring the boat home and move the landing."
              : this.age === 6
                ? "Cranes use 4 MW. Rail priority also powers the port."
                : "The crew collects within 32 of the landing.")
          : "A second landing collects nearby resources. Oil takes priority, then timber. One working boat and crew included.";
      return;
    }
    el("actions").innerHTML = this.aiming
      ? button(-1, "Cancel order", true)
      : active
        ? button(11, "Find boat") +
          button(12, "Find dock") +
          button(2, "Board selected", true) +
          button(3, "Land troops") +
          button(6, "Sail") +
          button(4, "Return home") +
          button(5, "Unload here") +
          button(9, (n[15] ? "✓ " : "") + "Return after landing", true) +
          (this.age >= 2 ? button(30, "Cargo routes →", true) : "") +
          button(7, "Stop") +
          button(8, "Dismantle")
        : button(0, "Build near town", true) + button(1, "Choose beach", true);
    el("help").textContent =
      this.aim === 6
        ? "Click open water. Right-click to cancel."
        : this.aiming
          ? "Click a clear beach. The gold ring snaps to shore. Right-click cancels."
          : active
            ? "Select troops and right-click the boat or use Board selected. Land troops unloads on arrival."
            : "Includes a " +
              boats[this.age].toLowerCase() +
              ". Choose the lagoon or the open sea. Boats stay in connected water.";
  }
}
