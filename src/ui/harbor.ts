import type { Scene } from "@babylonjs/core/scene";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { FleetView } from "../art/fleet";
const el = (id: string) => document.getElementById("sea-" + id)!;
import { knows } from "../game/technologies";
const escorts = [
  "",
  "Scout skiff",
  "Patrol galley",
  "Ballista cog",
  "Gun sloop",
  "Steam gunboat",
  "Patrol frigate",
];
const mission = [
  "Guarding port",
  "On station",
  "Patrolling",
  "Guarding transport",
  "Guarding cargo",
  "Returning for repair",
];
const health = (row: Float32Array) => Math.ceil(100 * row[9]) + "% hull";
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
    "Sailing manually",
    "Holding position",
  ][s[12]];
  return (
    (s[15] && s[12] > 0 && s[12] < 7 ? "Pausing · " : "") +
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
  private combat = false;
  private tech = 0;
  private escort: Float32Array = new Float32Array();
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
    private hasLandSelection: () => boolean,
    private takeControl: () => void,
  ) {
    el("toggle").onclick = () => this.show(this.panel.hidden);
    el("close").onclick = () => this.show(false);
    document.addEventListener("click", (e) => {
      if ((e.target as Element).id !== "dispatch-sea") return;
      document.querySelector<HTMLDialogElement>("#dispatch")?.close();
      this.cargo = this.ready;
      this.combat = false;
      this.show(true);
    });
    el("actions").onclick = (e) => {
      const key = (e.target as Element).closest("button")?.dataset.action;
      if (!key) return;
      const action = Number(key);
      if (action === 33) {
        this.combat = !this.combat;
        this.cargo = false;
        this.setAim(-1);
        return;
      }
      if (action === 34) {
        this.focus(this.escort[6], this.escort[7]);
        return;
      }
      if (action === 30) {
        this.combat = false;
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
      if ([1, 3, 6, 13, 16, 17, 22].includes(action)) {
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
  private get sailing() {
    return [6, 16, 17, 22].includes(this.aim);
  }
  private get selected() {
    if (!this.ready || this.panel.hidden || this.hasLandSelection())
      return null;
    if (this.combat) return this.escort[9] > 0 ? 8 : null;
    if (this.cargo) return this.shipment[9] > 0 ? 4 : null;
    return this.state[9] > 0 ? 0 : null;
  }
  steer(p: Point) {
    const key = this.selected;
    if (key === null) return false;
    this.order(key === 8 ? 16 : key === 4 ? 22 : 6, p);
    return true;
  }
  hint(key: number) {
    const row = navalRow(this.state, key);
    if (!row.length) return "";
    const name =
      key === 8 ? escorts[row[1]] : key === 4 ? "Cargo ship" : boats[row[1]];
    if (!row[9]) return "Harbor · Replace transport";
    return (
      name +
      " · " +
      health(row) +
      (key === 0 && this.selection().length
        ? " · Right-click to board"
        : this.selected === key
          ? " · Right-click water to sail"
          : " · Click to select")
    );
  }
  get aiming() {
    return this.aim >= 0;
  }
  reset(coast: Float32Array) {
    this.coast = coast;
    this.combat = this.cargo = false;
    this.shipment = this.escort = this.state = new Float32Array();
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
    const q = this.sailing ? p : this.near(p);
    this.view?.mark(q?.x, q?.z);
  }
  click(p: Point, button: number, x: number, y: number) {
    if (this.age < 1) return false;
    if (this.aiming) {
      if (this.sailing) {
        this.takeControl();
        this.order(this.aim, p);
      } else if (button === 2) this.setAim(-1);
      else this.order(this.aim, this.near(p) ?? p);
      return true;
    }
    if (!this.ready) return false;
    if (button === 2 && this.steer(p)) return true;
    // Hit the rendered sail, gun, deck or pier first. Use a small fallback
    // around the hull for distant views or movement between snapshots.
    let key = this.view?.pick(x, y);
    if (key === undefined) {
      let nearest = 2.7;
      for (const k of [0, 4, 8]) {
        const row = navalRow(this.state, k);
        if (!row.length) continue;
        for (const i of [6, 2]) {
          if (i === 2 ? !row[19] : row[9] <= 0) continue;
          const d = Math.hypot(row[i] - p.x, row[i + 1] - p.z);
          if (d < nearest) {
            key = k;
            nearest = d;
          }
        }
      }
    }
    if (key === undefined) {
      if (button === 0 && this.selected !== null) this.show(false);
      return false;
    }
    if (button === 2) {
      if (key !== 0 || !this.selection().length) return false;
      this.order(2);
    } else this.takeControl();
    this.combat = key === 8;
    this.cargo = key === 4;
    this.show(true);
    return true;
  }
  update(navy: Float32Array, age: number, tech: number) {
    this.tech = tech;
    const escort = navalRow(navy, 8);
    if (this.ready && navy[0] === 0) {
      if (this.state[9] > 0 && navy[9] === 0)
        this.toast("Transport sunk · Replace it at the Harbor");
      if (this.shipment.length && !navalRow(navy, 4).length)
        this.toast("Cargo ship lost · Restart the route at the Harbor");
      if (this.escort.length && !escort.length)
        this.toast("Escort sunk · Commission a replacement at the Harbor");
    }
    this.escort = escort;
    this.state = navy;
    this.age = age;
    this.view?.update(navy);
    const active = navy[0] === 0;
    this.shipment = navalRow(navy, 4);
    if (!active) this.combat = this.cargo = false;
    const link = document.getElementById("dispatch-sea");
    if (link) {
      const value = this.shipment.length
        ? "Harbor · " + shippingStatus(this.shipment) + " ↗"
        : "Harbor freight ↗";
      if (link.textContent !== value) link.textContent = value;
    }
    el("toggle").hidden = age < 1;
    if (age < 1 && !this.panel.hidden) this.show(false);
    const count = active
      ? navy[9] === 0
        ? "Sunk"
        : navy[10] + " / " + navy[11]
      : "+";
    if (el("count").textContent !== count) el("count").textContent = count;
    if (active && !this.ready && !this.panel.hidden)
      this.focus(navy[2], navy[3]);
    this.ready = active;
    if (!this.panel.hidden) this.draw();
  }
  frame(dt: number, t: number) {
    if (this.view) this.view.selected = this.selected;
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
      this.combat,
      this.tech,
      this.escort[1],
      this.escort[11],
      this.escort[13],
      Math.ceil(this.escort[9] * 100),
      Math.ceil(n[9] * 100),
      Math.ceil(sh[9] * 100),
      ...n.slice(10, 17),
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
      ? n[9] === 0
        ? "Transport sunk"
        : status + " · " + health(n) + " · " + n[10] + "/" + n[11] + " seats"
      : "100 wood · 40 stone";
    const button = (id: number, name: string, full = false) =>
      '<button data-action="' +
      id +
      '" ' +
      (full ? 'class="wide"' : "") +
      ">" +
      name +
      "</button>";
    if (active && this.combat) {
      const e = this.escort,
        built = !!e.length,
        research = knows(this.tech, 47),
        advanced = knows(this.tech, 48);
      const tier = built ? e[1] : advanced ? this.age : Math.min(2, this.age);
      el("name").textContent = escorts[tier];
      el("stats").textContent = built
        ? health(e) +
          " · " +
          (e[13] && e[11] === 1 ? "Sailing" : mission[e[11]])
        : research
          ? 90 +
            tier * 10 +
            " wood · " +
            (tier === 1
              ? "20 bronze"
              : tier <= 3
                ? "30 iron"
                : tier === 4
                  ? "35 gunpowder"
                  : "45 metal")
          : "Requires Boatbuilding";
      el("actions").innerHTML = this.aiming
        ? button(-1, "Cancel order", true)
        : (built
            ? button(34, "Find escort") +
              button(20, "Return home") +
              button(16, "Sail & hold") +
              button(17, "Patrol") +
              (n[9] > 0 ? button(18, "Guard transport", true) : "") +
              (sh.length ? button(19, "Guard cargo", true) : "")
            : research
              ? button(15, "Commission escort", true)
              : "") + button(33, "← Troops", true);
      el("help").textContent = this.aiming
        ? this.aim === 17
          ? "Choose open water. The ship patrols between this point and its berth."
          : "Choose a position on open water. The escort holds it and fires in range."
        : !research
          ? "Research Boatbuilding at the Academy. You can still ferry troops and supplies."
          : (built
              ? "Range " +
                e[10] +
                " · " +
                e[16] +
                " damage every " +
                Number(e[14].toFixed(2)) +
                "s. "
              : "") +
            (this.age >= 3 && !advanced
              ? "Research Shipwrights for heavier weapons."
              : tier === 6
                ? "Intercepts aircraft. Patrol or hold to shell the coast."
                : tier >= 4
                  ? "Patrol or hold to shell the coast."
                  : "Scouts the coast and attacks ships and nearby troops.") +
            " Right-click water to sail.";
      return;
    }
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
        ? shippingStatus(sh) + " · " + health(sh)
        : "120 wood · 60 stone";
      el("actions").innerHTML = this.aiming
        ? button(-1, "Cancel order", true)
        : (sh.length
            ? button(31, "Find ship") +
              button(32, "Find landing") +
              button(22, "Sail") +
              button(23, "Return home") +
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
          button(33, "Fleet →", true) +
          button(30, "← Troops", true);
      el("help").textContent = this.aiming
        ? this.aim === 22
          ? "Click open water. Cargo stays aboard until you resume service or return home."
          : "Click a separate beach near timber, ore or a working drill."
        : sh.length
          ? sh[16] +
            (sh[16] === 1 ? " delivery · " : " deliveries · ") +
            Math.floor(sh[14]) +
            " landed · " +
            sh[17] +
            " sent by rail. " +
            (sh[12] >= 8
              ? "Resume service to continue this route with the same cargo."
              : sh[12] === 5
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
        ? (n[9] === 0
            ? button(21, "Replace · 65 wood, 20 stone", true)
            : button(11, "Find boat") +
              button(12, "Find dock") +
              button(2, "Board selected", true) +
              button(3, "Land troops") +
              button(6, "Sail") +
              button(4, "Return home") +
              button(5, "Unload here") +
              button(9, (n[15] ? "✓ " : "") + "Return after landing", true)) +
          button(33, "Fleet →", true) +
          (this.age >= 2 ? button(30, "Cargo routes →", true) : "") +
          (n[9] > 0 ? button(7, "Stop") : "") +
          button(8, "Dismantle", n[9] === 0)
        : button(0, "Build near town", true) + button(1, "Choose beach", true);
    el("help").textContent =
      this.aim === 6
        ? "Click open water to sail. Escape cancels."
        : this.aiming
          ? "Click a clear beach. The gold ring snaps to shore. Right-click cancels."
          : active
            ? n[9] === 0
              ? "Your dock is still standing. A new transport launches at its berth."
              : this.age >= 2
                ? "Right-click water to sail. Land troops unloads on a beach. Two ranged passengers can fire from the deck."
                : "Right-click water to sail. Select troops and right-click the boat to board. Land troops unloads on arrival."
            : "Includes a " +
              boats[this.age].toLowerCase() +
              ". Choose the lagoon or the open sea. Boats stay in connected water.";
  }
}
