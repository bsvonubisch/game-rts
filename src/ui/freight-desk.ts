import { GOODS, TRADE_LOTS, IMPORT_LOTS } from "../game/buildings";
import { knows } from "../game/technologies";
import {
  coastalRoute,
  freightPier,
  atPier,
  coastProgress,
} from "../game/coastal";
import { hudIcon } from "./hud-icons";
import { trainStatus } from "./workplace-panel";

const el = (name: string) => document.getElementById("dispatch-" + name)!;
const quantity = (n: number) => Math.floor(n).toLocaleString("en-US");
const good = (id: number, n: number) =>
  hudIcon(GOODS[id].toLowerCase()) +
  quantity(n) +
  " " +
  GOODS[id].toLowerCase();
const wait = (v: number) => Math.ceil(v) + "s";
function status(r: number[], compact = false) {
  switch (r[5]) {
    case 1:
      return (compact ? "In " : "Departure in ") + wait(r[8]);
    case 2:
      return compact ? "Paused" : "Departures paused";
    case 3:
      return compact
        ? "Stock"
        : "Waiting for surplus " + GOODS[r[1]].toLowerCase();
    case 4:
      return compact ? "Fuel" : "Waiting for 2 coal or 8 oil";
    case 5:
      return compact ? "Repair" : "Repair terminal to 50%";
    case 6:
      return compact ? "Track" : "Restore track within 10";
    case 7:
      if (compact)
        return (
          (atPier(r[7]) ? "Pier " : r[7] < 0.5 ? "↗ " : "↙ ") +
          wait((1 - r[7]) * r[9])
        );
      return (
        (atPier(r[7])
          ? "Exchanging cargo"
          : r[7] < 0.5
            ? "Outbound"
            : "Inbound") +
        " · " +
        wait((1 - r[7]) * r[9]) +
        " to arrival"
      );
    default:
      return compact ? "Link" : "Connect to the freight pier";
  }
}
function suggestion(stock: number[], age: number) {
  const from = [0, 1, 2, 7].sort(
    (a, b) => (stock[b] ?? 0) / TRADE_LOTS[b] - (stock[a] ?? 0) / TRADE_LOTS[a],
  )[0];
  const to = [age === 5 ? 3 : 6, 3, 7, 5, 6]
    .filter((i) => i !== from)
    .sort(
      (a, b) =>
        (stock[a] ?? 0) / IMPORT_LOTS[a] - (stock[b] ?? 0) / IMPORT_LOTS[b],
    )[0];
  return {
    from,
    to,
    reserve: Math.min(300, Math.floor((stock[from] ?? 0) / 2)),
  };
}
export class FreightDesk {
  private dialog = document.querySelector<HTMLDialogElement>("#dispatch")!;
  private selected = -1;
  private site = -1;
  private report: number[] = [];
  private stock: number[] = [];
  private age = 0;
  private tech = 0;
  private power = 0;
  private oil = 0;
  private coalFirst = false;
  private express = false;
  private tankers: Float32Array = new Float32Array();
  private paused = false;
  private data: Float32Array = new Float32Array();
  private rail: Float32Array = new Float32Array();
  private from: HTMLSelectElement;
  private to: HTMLSelectElement;
  private keep: HTMLInputElement;
  private signature = "";
  constructor(
    private send: (command: object) => void,
    private focus: (x: number, z: number) => void,
    private east: boolean,
    private follow: (site: number | "pier", label: string) => void,
  ) {
    this.dialog.innerHTML = `
    <div class="dispatch-frame">
    <header><div><div class="dispatch-kicker">Railway authority</div><h2 id="dispatch-heading">Freight desk</h2></div>
    <button id="dispatch-close" aria-label="Close freight desk">×</button></header>
    <div class="dispatch-journey">
      <div class="dispatch-endpoints"><button id="dispatch-home" title="Focus terminal">Your terminal ↗</button><span><span id="dispatch-state"></span> <button id="dispatch-coastal-follow" hidden>Follow</button></span><button id="dispatch-coast" title="Focus pier">Freight pier ↗</button></div>
      <div id="dispatch-line"><i></i>
      <button id="dispatch-engine" aria-label="Drag to freight pier or confirm below"><svg viewBox="0 0 74 34" fill="currentColor"><path d="M1 22h23V9H1zM28 22V5h-2V2h19v3h-2v5h15V5h-2V2h9v3h-2v5l5 4v8h-2l6 5H30v-4z"/><path d="M31 6h9v7h-9zM3 12h19v7H3z" fill="#264145"/><g stroke="#edc678" fill="#263335" stroke-width="2"><circle cx="7" cy="26" r="4"/><circle cx="19" cy="26" r="4"/><circle cx="36" cy="26" r="6"/><circle cx="52" cy="26" r="6"/><circle cx="65" cy="27" r="4"/></g></svg></button>
      </div>
      <div id="dispatch-geometry"></div>
    </div>
    <div class="dispatch-grid"><section>
      <h3>Coastal contract</h3>
      <div class="dispatch-pair"><label>Export<select id="dispatch-from"></select></label><button id="dispatch-swap" title="Swap goods" aria-label="Swap goods">⇄</button><label>Import<select id="dispatch-to"></select></label></div>
      <label class="dispatch-reserve">Keep in stock<input type="number" step="1" min="0" max="999999" id="dispatch-keep"/></label>
      <div id="dispatch-preview"></div>
      <div id="dispatch-advice"></div>
      <div class="dispatch-actions"><button id="dispatch-start"></button><button id="dispatch-pause"></button></div>
    </section><section>
      <h3>Shipping ledger</h3>
      <div id="dispatch-ledger"></div>
      <h3>Local freight</h3><div id="dispatch-local"></div>
    </section></div>
    <button id="dispatch-sea">Harbor freight ↗</button>
    <footer id="dispatch-foot"></footer>
    </div>`;
    this.from = el("from") as HTMLSelectElement;
    this.to = el("to") as HTMLSelectElement;
    this.keep = el("keep") as HTMLInputElement;
    for (const input of [this.from, this.to]) {
      GOODS.forEach((g, i) => input.add(new Option(g, String(i))));
      input.onchange = () => {
        if (this.from.value === this.to.value)
          (input === this.from ? this.to : this.from).value = String(
            (Number(input.value) + 1) % GOODS.length,
          );
        this.draw();
      };
    }
    this.keep.oninput = () => this.draw();
    el("swap").onclick = () => {
      [this.from.value, this.to.value] = [this.to.value, this.from.value];
      this.draw();
    };
    el("close").onclick = () => this.dialog.close();
    el("open").onclick = () => this.open(this.selected);
    el("badge").innerHTML = `<span class="supply-heading">Freight</span>
      <span class="supply-value">${hudIcon("freight")}<b id="dispatch-clock"></b></span>`;
    el("badge").onclick = () =>
      this.open(this.report[0] >= 0 ? this.report[0] : this.first());
    el("home").onclick = () => {
      this.dialog.close();
      this.focus(this.data[4 * this.site + 1], this.data[4 * this.site + 2]);
    };
    el("coast").onclick = () => {
      const p = freightPier(this.east);
      this.dialog.close();
      this.focus(p.x, p.z);
    };
    el("coastal-follow").onclick = () => {
      this.dialog.close();
      this.follow("pier", "Coastal train");
    };
    el("local").onclick = (event) => {
      const follow = (event.target as Element).closest<HTMLButtonElement>(
        "[data-follow]",
      );
      if (follow) {
        this.dialog.close();
        this.follow(
          Number(follow.dataset.follow),
          "Line " + follow.dataset.line,
        );
        return;
      }
      const row = (event.target as Element).closest<HTMLButtonElement>(
        "button[data-station]",
      );
      if (!row) return;
      const at = Number(row.dataset.station) * 4;
      this.dialog.close();
      this.focus(this.data[at + 1], this.data[at + 2]);
    };
    el("start").onclick = () => this.order(0);
    el("pause").onclick = () => this.order(this.report[4] ? 1 : 2);
    const engine = el("engine"),
      line = el("line");
    engine.onpointerdown = (e) => {
      if (this.report[0] === this.site) return;
      engine.setPointerCapture(e.pointerId);
      engine.classList.add("dragging");
    };
    engine.onpointermove = (e) => {
      if (!engine.hasPointerCapture(e.pointerId)) return;
      const r = line.getBoundingClientRect();
      engine.style.left =
        Math.max(0, Math.min(100, ((e.clientX - r.left) * 100) / r.width)) +
        "%";
    };
    engine.onpointerup = () => {
      engine.classList.remove("dragging");
      if (parseFloat(engine.style.left) > 85) el("start").click();
      this.draw();
    };
    engine.onlostpointercapture = () => {
      engine.classList.remove("dragging");
      this.draw();
    };
  }
  private first() {
    for (let i = 0; i < this.data.length; i += 4)
      if (this.data[i] === 28 && this.data[i + 3] >= 1) return i / 4;
    return -1;
  }
  select(id: number) {
    this.selected = id;
    el("open").hidden = id < 0;
  }
  private order(mode: number) {
    this.send({
      type: "shipping",
      mode,
      building: this.site,
      from: Number(this.from.value),
      to: Number(this.to.value),
      reserve: mode ? 0 : this.keep.valueAsNumber,
    });
  }
  private open(site: number) {
    if (site < 0) return;
    this.site = site;
    const r = this.report,
      active = r[0] >= 0;
    const { from, to, reserve } = suggestion(this.stock, this.age);
    this.from.value = String(active ? r[1] : from);
    this.to.value = String(active ? r[2] : to);
    this.keep.value = String(active ? r[3] : reserve);
    const route = coastalRoute(this.data, site, this.east);
    el("geometry").textContent =
      Math.round(route.distance) +
      " units · " +
      route.turns +
      " turns · " +
      (route.tunnels
        ? route.tunnels + (route.tunnels === 1 ? " tunnel" : " tunnels")
        : "Clear approach") +
      " · Crew included";
    this.dialog.showModal();
    this.draw();
  }
  update(
    r: number[],
    age: number,
    data: Float32Array,
    rail: Float32Array,
    stock: number[],
    power: number[],
    tankers: Float32Array,
    paused: boolean,
    tech: number,
  ) {
    this.data = data;
    this.rail = rail;
    this.report = r;
    this.stock = stock;
    this.oil = power[0] ?? 0;
    this.tankers = tankers;
    this.age = age;
    this.paused = paused;
    this.tech = tech;
    this.coalFirst = power[14] === 4;
    this.power = power[19] ?? 0;
    this.express = power[14] === 3 && !!power[20];
    const badge = el("badge");
    const show = age >= 5 && (r[0] >= 0 || this.first() >= 0);
    badge.hidden = !show;
    if (
      !show ||
      (this.dialog.open &&
        (data[this.site * 4] !== 28 || data[this.site * 4 + 3] < 1))
    ) {
      if (this.dialog.open) this.dialog.close();
      this.signature = "";
      return;
    }
    const label = r[0] >= 0 ? status(r) : "Open freight desk";
    if (label !== this.signature) {
      this.signature = label;
      badge.title = "Freight desk · " + label;
      badge.setAttribute("aria-label", badge.title);
      el("clock").textContent = r[0] >= 0 ? status(r, true) : "Link";
      badge.classList.toggle("held", [3, 4, 5, 6].includes(r[5]));
    }
    if (this.dialog.open) this.draw();
  }
  private localLines() {
    const routes: string[] = [];
    let works = 0,
      sidings = 0;
    for (let i = 0; i < this.rail.length; i += 4) {
      const state = this.rail[i];
      if (state === 18) sidings++;
      if (state === 14 || state === 19) works++;
      if (
        this.data[i] !== 28 ||
        this.data[i + 3] < 1 ||
        !((state >= 9 && state <= 12) || state === 17)
      )
        continue;
      const loads = this.rail[i + 1];
      let tank = 0;
      for (let j = 0; j < this.tankers.length; j += 7)
        if (this.tankers[j] === i / 4) tank = this.tankers[j + 1];
      const freight = [
        loads ? loads + " loads" : "",
        tank ? Math.round(tank) + " oil" : "",
      ]
        .filter(Boolean)
        .join(" + ");
      const label =
        state === 9
          ? "Awaiting goods"
          : state === 10
            ? "Loading" + (freight ? " · " + freight : " tanker")
            : state === 11
              ? "Hauling · " + freight
              : state === 12
                ? "Returning"
                : "Interrupted";
      routes.push(
        `<div class="dispatch-service"><button data-station="${i / 4}" title="Focus pickup depot"><span>Line ${routes.length + 1} ↗</span><span>${label}</span><b>${quantity(this.rail[i + 3])} delivered</b></button>${state === 17 ? "" : `<button data-follow="${i / 4}" data-line="${routes.length + 1}" aria-label="Follow line ${routes.length + 1}">Follow</button>`}</div>`,
      );
    }
    const selected = this.rail[this.site * 4];
    if (!routes.length || selected < 9 || selected === 16) {
      return `<b>${trainStatus(this.rail, this.site, this.age, this.tech)}</b><p>For local deliveries, staff two depots. Keep track within 10 and storage within 18 of the far depot.</p>`;
    }
    return `<div class="dispatch-lines">${routes.join("")}</div><small>${works} pickup ${works === 1 ? "site" : "sites"} · ${sidings} ${sidings === 1 ? "siding" : "sidings"} · ${this.age < 6 ? "6 oil or 1 coal per trip" : "2 MW per depot"}</small>`;
  }
  private draw() {
    const r = this.report,
      active = r[0] === this.site,
      exists = r[0] >= 0,
      loaded = r[6] > 0,
      modern = this.age === 6;
    const from = Number(this.from.value),
      to = Number(this.to.value),
      reserve = this.keep.valueAsNumber;
    const valid =
      Number.isInteger(reserve) && reserve >= 0 && reserve <= 999999;
    const fee = active ? 0 : 120;
    const coalForTrip = 2 + (from === 7 ? reserve + TRADE_LOTS[7] : 0);
    const oilFired =
      !modern &&
      this.oil >= 8 &&
      (!this.coalFirst || this.stock[7] < coalForTrip);
    const maxLots = this.express ? 12 : 10;
    const coal = modern || oilFired ? 0 : 2;
    const overhead =
      from === 7 ? coal : from === 0 ? fee : from === 1 ? fee / 2 : 0;
    const surplus = (this.stock[from] ?? 0) - reserve - overhead;
    const lots = valid
      ? Math.max(0, Math.min(maxLots, Math.floor(surplus / TRADE_LOTS[from])))
      : 0;
    const unchanged =
      active && from === r[1] && to === r[2] && reserve === r[3];
    const travel = this.express
      ? 15
      : modern
        ? 30 - this.power * 12
        : oilFired
          ? 20
          : 24;
    const disabled = this.paused
      ? "Resume the match to issue orders."
      : !knows(this.tech, 26)
        ? "Research Railway engineering at the academy."
        : !valid
          ? "Choose a whole number between 0 and 999,999."
          : loaded
            ? "Cargo is committed. Edit after arrival."
            : fee && (this.stock[0] < 120 || this.stock[1] < 60)
              ? "Link needs 120 wood and 60 stone."
              : "";
    const text = (key: string, value: string) => {
      const e = el(key);
      if (e.textContent !== value) e.textContent = value;
    };
    const html = (key: string, value: string) => {
      const e = el(key);
      if (e.dataset.html !== value) {
        e.dataset.html = value;
        e.innerHTML = value;
      }
    };
    el("coastal-follow").hidden = !active || !loaded;
    text("state", active ? status(r) : "Drag the train to the pier");
    const engine = el("engine");
    if (!engine.classList.contains("dragging")) {
      engine.style.left =
        (active && loaded ? 100 * coastProgress(r[7]) : 0) + "%";
      engine.classList.toggle("back", active && r[7] >= 0.5);
    }
    text(
      "start",
      active
        ? unchanged
          ? "Contract saved"
          : "Save changes"
        : exists
          ? "Move link here"
          : "Connect pier",
    );
    (el("start") as HTMLButtonElement).disabled = !!disabled || unchanged;
    el("pause").hidden = !active;
    (el("pause") as HTMLButtonElement).disabled = this.paused;
    text("pause", r[4] ? "Pause trips" : "Resume trips");
    html(
      "preview",
      `<small>Next load at current stock · ${quantity(this.stock[from] ?? 0)} held</small><strong>${good(from, lots * TRADE_LOTS[from])} <span>→</span> ${good(to, lots * IMPORT_LOTS[to])}</strong>`,
    );
    text(
      "advice",
      disabled ||
        (!lots
          ? "Keep gathering. The train needs " +
            TRADE_LOTS[from] +
            " " +
            GOODS[from].toLowerCase() +
            " above reserve."
          : this.stock[7] < coal
            ? "Add 2 coal or 8 oil to dispatch."
            : !active
              ? "120 wood + 60 stone · First arrival in " +
                wait(Math.max(4, r[8] || 0) + travel) +
                (exists ? ". Replaces the other depot’s link." : "")
              : r[11]
                ? "Keep a working track within 10 of the terminal."
                : "An independent line with its own crew."),
    );
    html(
      "ledger",
      exists
        ? `<b>${loaded ? "Shipment in transit" : !r[4] ? "Contract paused" : "Standing order"}${active ? "" : " · Other depot"}</b><p>${loaded ? good(r[1], r[6] * TRADE_LOTS[r[1]]) + " → " + good(r[2], r[6] * IMPORT_LOTS[r[2]]) : good(r[1], TRADE_LOTS[r[1]]) + " → " + good(r[2], IMPORT_LOTS[r[2]]) + " per lot"}${r[6] && !r[4] ? " · Final trip" : ""}</p><small>${quantity(r[10])} lots total · Last delivery in the past minute</small><p>${r[15] ? "+" + good(r[13], r[15]) + " &nbsp; −" + good(r[12], r[14]) : r[10] ? "No recent arrivals" : "Awaiting first train"}</p>`
        : `<p>One terminal opens the island to trade. No second station or staff assignment needed.</p><small>Up to ${maxLots} lots every minute</small><p>${good(from, maxLots * TRADE_LOTS[from])} → ${good(to, maxLots * IMPORT_LOTS[to])}</p>`,
    );
    html("local", this.localLines());
    text(
      "foot",
      (modern
        ? (this.express ? "Express · " : "Electric · ") +
          Math.round(this.power * 100) +
          "% grid · Backup included"
        : oilFired
          ? "Next trip · 8 oil"
          : "Next trip · 2 coal") +
        " · " +
        wait(travel) +
        " round trip · One coastal contract · " +
        maxLots +
        " lots per minute",
    );
  }
}
