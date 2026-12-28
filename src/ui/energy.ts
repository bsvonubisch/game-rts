import { OilHistory } from "./oil-history";
import { drillCoverage } from "../game/influence";
import { knows } from "../game/technologies";
import { hudIcon } from "./hud-icons";

export function powerFactor(kind: number, g: number[]) {
  return [22, 26, 33].includes(kind)
    ? (g[7] ?? 1)
    : [15, 17, 18].includes(kind)
      ? (g[8] ?? 1)
      : 1;
}

export function powerPreview(kind: number, demand: number, g: number[]) {
  if (kind === 32) return "Adds 24 MW · Up to 60 MW with oil";
  if (!demand) return "";
  const spare = g[1] - g[2] - demand;
  return (
    demand +
    " MW · " +
    (spare < -0.01
      ? Math.ceil(-spare) + " MW short on current grid"
      : Math.floor(spare + 0.01) + " MW left")
  );
}
export function serviceStatus(
  kind: number,
  demand: number,
  g: number[],
  complete: boolean,
) {
  if (!complete) return demand + " MW when complete";
  const service = [34, 35, 36].includes(kind)
    ? g[21] < 1
      ? "Emergency backup"
      : "Online"
    : Math.round(powerFactor(kind, g) * 100) + "% production";
  return demand + " MW · " + service;
}

export function drillPreview(
  buildings: Float32Array,
  report: Float32Array,
  x: number,
  z: number,
  offshore: boolean,
  coastal: boolean,
) {
  const { gap, stop } = drillCoverage(buildings, report, x, z);
  const title = offshore ? "Offshore rig" : "Land drill";
  if (gap === 0)
    return (
      title +
      " · " +
      (offshore ? "2.4" : "1.2") +
      " oil/s with " +
      stop +
      " pickup"
    );
  const note =
    gap < Infinity
      ? "Move " + gap + " closer to " + stop + " for double output"
      : "Add rail pickup for double output";
  return (
    title +
    " · " +
    (offshore ? "1.2" : "0.6") +
    " oil/s · " +
    note +
    (!offshore && coastal ? " · Face rear to sea for a rig" : "")
  );
}
export function drillStatus(offshore: boolean, rail: Float32Array, id: number) {
  const at = id * 4,
    rate = offshore ? "1.2" : "0.6";
  const name = offshore ? "Offshore rig" : "Oil drill";
  return (
    name +
    " · +" +
    rate +
    " oil/s" +
    (rail[at] === 19
      ? " + " +
        rate +
        "/s by rail · " +
        Math.floor(rail[at + 1]) +
        " / 36 waiting"
      : " · Double collection near a pickup depot or siding")
  );
}

const percent = (n: number) => Math.round(n * 100) + "%";
const whole = (n: number) => Math.floor(n + 0.001);
export function energyDisplay(
  focus: (site: number) => void,
  setPolicy: (mode: number) => void,
) {
  const hud = document.getElementById("energy")!,
    oilButton = document.getElementById("info-oil")!,
    summary = document.getElementById("grid-toggle")!,
    info = document.getElementById("grid-panel")!;
  oilButton.insertAdjacentHTML("afterbegin", hudIcon("well"));
  summary.innerHTML = `
    <span class="supply-stat" id="grid-power" data-grid="power">
      <span class="supply-heading"><span id="grid-power-label">Power</span><i id="grid-mode" hidden></i></span>
      <span class="supply-value">${hudIcon("power")}<b id="grid-mw"></b><span class="mw-unit">MW</span></span>
    </span>`;
  info.innerHTML = `<section data-grid="power">
    <div class="grid-row"><h3>City grid</h3><b id="grid-balance"></b></div>
    <div class="grid-bar"><i id="grid-supply"></i></div>
    <div class="grid-sectors">
      <span>Vehicles & aircraft</span><span id="grid-mw1"></span><strong id="grid-vehicles"></strong>
      <span>Research & refining</span><span id="grid-mw2"></span><strong id="grid-works"></strong>
      <span>Rail traction</span><span id="grid-mw3"></span><strong id="grid-rail"></strong>
      <span>Defense & radar</span><span id="grid-mw0"></span><strong id="grid-backup"></strong>
    </div>
    <h3 class="grid-legend">Power priority</h3>
    <div class="grid-switch" role="group" aria-label="Power priority">
      <button data-policy="0">Even</button>
      <button data-policy="1">Vehicles</button>
      <button data-policy="2">Research</button>
      <button data-policy="3">Rail</button>
    </div>
    <small id="grid-policy"></small>
    </section>
    <section data-grid="steam">
      <div class="grid-row"><h3>Locomotive fuel</h3></div>
      <div class="grid-switch" role="group" aria-label="Locomotive fuel">
        <button data-policy="0">Oil first</button>
        <button data-policy="4">Coal first</button>
      </div>
      <small id="grid-steam"></small>
    </section>
    <section>
      <div class="grid-row"><h3>Oil reserve</h3><b id="grid-reserve"></b></div>
      <div class="grid-bar"><i id="grid-oil"></i></div>
      <div id="grid-history" hidden title="Net change in stored oil over the last minute. Gold dots mark tanker deliveries.">
        <svg viewBox="0 0 160 28" aria-hidden="true">
          <path d="M5 0v28M42.5 0v28M80 0v28M117.5 0v28M155 0v28" stroke="#f8e6c11f"/>
          <path id="grid-curve" stroke="#94d3cf" stroke-width="1.7" fill="none"/>
          <path id="grid-arrivals" stroke="#ffcd69" stroke-linecap="round" stroke-width="4" fill="none"/>
        </svg>
        <span id="grid-net"></span>
      </div>
      <div class="grid-row"><span>Direct supply</span><strong id="grid-output"></strong></div>
      <div class="grid-row"><span id="grid-use-label"></span><strong id="grid-burn"></strong></div>
      <div class="grid-row" hidden id="grid-time"><span>Reserve lasts</span><strong id="grid-life"></strong></div>
      <div class="grid-row" id="grid-spill"><span>Spill</span><strong id="grid-leak"></strong></div>
    </section>
    <section>
      <div class="grid-row"><h3>Tank wagons</h3><b id="grid-pickups"></b></div>
      <div class="grid-cargo">
        <div><span>At drills</span><strong id="grid-loading"></strong></div>
        <div><span>In transit</span><strong id="grid-cargo"></strong></div>
        <div><span>Delivered</span><strong id="grid-delivered"></strong></div>
      </div>
    </section>
    <p id="grid-hint"></p>
    <nav><button id="grid-drill"></button><button id="grid-plant" data-grid="power">Station ↗</button><button id="grid-desk">Freight ↗</button></nav>`;
  const el = (id: string) => document.getElementById("grid-" + id)!;
  const text = (key: string, value: string) => {
    const target = el(key);
    if (target.textContent !== value) target.textContent = value;
  };
  const switches = Array.from(
    info.querySelectorAll<HTMLButtonElement>("[data-policy]"),
  );
  for (const button of switches)
    button.onclick = () => setPolicy(Number(button.dataset.policy));
  let wells: number[] = [],
    plants: number[] = [],
    last = -1;
  function jump(list: number[]) {
    if (!list.length) return;
    last = list[(list.indexOf(last) + 1) % list.length];
    if (info.matches(":popover-open")) info.hidePopover();
    focus(last);
  }
  el("drill").onclick = () => jump(wells);
  el("plant").onclick = () => jump(plants);
  el("desk").onclick = () => {
    if (info.matches(":popover-open")) info.hidePopover();
    document.getElementById("dispatch-badge")!.click();
  };
  const history = new OilHistory();
  let modern: boolean | undefined;
  return (
    age: number,
    grid: number[],
    tech: number,
    sites: Float32Array,
    hp: Float32Array,
    paused: boolean,
    tick: number,
  ) => {
    if (!tick) history.clear();
    hud.hidden = age < 5;
    oilButton.classList.toggle("hidden", age < 5);
    if (age < 5) {
      if (info.matches(":popover-open")) info.hidePopover();
      return;
    }
    const [
      oil,
      supply,
      load,
      output,
      used,
      leaks,
      count,
      rate,
      normal,
      pumping,
      delivered,
      spent,
      cargo,
      connected,
      policy,
      defense,
      vehicles,
      labs,
      rail,
      traction,
      boosting,
      security,
    ] = grid;
    if (rate === undefined) return;
    const electric = age >= 6;
    if (modern !== electric) {
      modern = age >= 6;
      hud.classList.toggle("industrial", !modern);
    }
    const short = modern && supply + 0.01 < load;
    hud.classList.toggle("short", short);
    oilButton.classList.toggle("leaking", leaks > 0);
    text("power-label", short ? "Low power" : "Power");
    text("mw", whole(supply) + "/" + load);
    text("stock", String(whole(oil)));
    const priority =
      ["", "Vehicles", "Research", "Rail", "Coal first"][policy] ?? "";
    hud.classList.toggle("boosting", !!boosting);
    const oilTip =
      (leaks ? "Oil spill" : "Oil") +
      " · " +
      whole(oil) +
      " / 240 · " +
      (modern ? "Fuel and deliveries" : "Locomotive fuel");
    if (oilButton.title !== oilTip) {
      oilButton.title = oilTip;
      oilButton.setAttribute("aria-label", oilTip);
    }
    const tip =
      whole(supply) +
      " MW available / " +
      load +
      " MW needed" +
      (priority ? " · " + priority + (boosting ? " +20%" : "") : "");
    if (summary.title !== tip) {
      summary.title = tip;
      summary.setAttribute("aria-label", "Energy details · " + tip);
    }
    el("mode").hidden = !policy || !modern;
    text("mode", priority + (boosting ? " +" : ""));
    history.record(tick, oil, delivered);
    if (!info.matches(":popover-open")) return;
    const chart = history.chart();
    if (chart !== undefined) {
      el("history").hidden = !chart;
      if (chart) {
        const { delta, path, arrivals, seconds } = chart;
        el("curve").setAttribute("d", path);
        el("arrivals").setAttribute("d", arrivals);
        el("net").classList.toggle("falling", delta < 0);
        text(
          "net",
          (delta > 0 ? "+" : "") + delta.toFixed(1) + " oil · " + seconds + "s",
        );
      }
    }
    for (const button of switches) {
      const mode = Number(button.dataset.policy);
      const enabled = mode === policy;
      const state = String(enabled);
      if (button.getAttribute("aria-pressed") !== state)
        button.setAttribute("aria-pressed", state);
      const disabled = paused;
      if (button.disabled !== disabled) button.disabled = disabled;
    }
    wells = [];
    plants = [];
    let depot = false;
    for (let i = 0; i < sites.length; i += 4) {
      if (sites[i + 3] < 1 || hp[i / 2] <= 0) continue;
      if (sites[i] === 37) {
        if (hp[i / 2] < hp[i / 2 + 1] / 2) wells.unshift(i / 4);
        else wells.push(i / 4);
      }
      if (sites[i] === 32) plants.push(i / 4);
      if (sites[i] === 28) depot = true;
    }
    const gap = supply - load;
    text(
      "balance",
      gap < -0.01 ? Math.ceil(-gap) + " MW short" : whole(gap) + " MW spare",
    );
    el("supply").style.width = percent(Math.min(1, supply / Math.max(1, load)));
    const sectors = [defense, vehicles, labs, rail];
    sectors.forEach((v, i) => {
      text("mw" + i, v + " MW");
      el("mw" + i).classList.toggle("favored", i > 0 && i === policy);
    });
    text("backup", defense ? (security < 1 ? "Backup" : "Online") : "—");
    text(
      "rail",
      rail
        ? percent(policy === 3 && boosting ? 1.2 : (5 + traction * 4) / 9)
        : "—",
    );
    const goal = [
      "",
      "Vehicle plants, yards and airports",
      "Laboratories and refineries",
      "Freight trains",
    ][policy];
    const hintPolicy = paused
      ? "Resume play to change priority."
      : !policy
        ? "Share shortages evenly. Choose a priority to supply that sector first."
        : !sectors[policy]
          ? "No matching buildings yet. Power is shared evenly."
          : short
            ? goal + " draw power first. Defenses have backup."
            : !knows(tech, 37)
              ? goal + " get first call. Research Grid control for a boost."
              : boosting
                ? (policy === 3
                    ? "Express freight · 12 lots every minute."
                    : "Priority sector runs 20% faster.") +
                  " Uses 0.8 oil/s extra down to 12 oil."
                : "At 48 oil, surplus fuel adds 20% speed until reserves reach 12. Choose Even to save fuel.";
    text("policy", hintPolicy);
    text(
      "steam",
      paused
        ? "Resume play to switch fuel."
        : policy === 4
          ? "Use 1 coal locally and 2 at the pier. Switch to oil if coal is scarce."
          : "Use 6 oil locally and 8 at the pier. Switch to coal if oil is scarce.",
    );
    text("vehicles", vehicles ? percent(rate) : "—");
    text("works", labs ? percent(normal) : "—");
    // Turning off the boost automatically at 12 oil preserves that reserve.
    // Show time until supply falls below demand, excluding future arrivals.
    const extra = boosting ? 0.8 : 0;
    const drain = used - extra + leaks - output;
    const baseStock = boosting ? Math.min(12, oil) : oil;
    const seconds =
      drain > 0.01
        ? baseStock / drain + (oil - baseStock) / (drain + extra)
        : 0;
    el("time").hidden = !modern || oil < 1 || drain <= 0.01;
    text("life", drain > 0.01 ? Math.floor(seconds) + "s without rail" : "—");
    text("reserve", whole(oil) + " / 240");
    el("oil").style.width = percent(oil / 240);
    text("output", "+" + output.toFixed(1) + "/s");
    text("use-label", modern ? "Power stations" : "Steam fuel used");
    text("burn", modern ? "−" + used.toFixed(1) + "/s" : whole(spent) + " oil");
    el("spill").hidden = !leaks;
    text("leak", "−" + leaks + "/s");
    text("pickups", connected + " / " + wells.length + " linked");
    text("loading", "+" + pumping.toFixed(1) + "/s");
    text("cargo", cargo.toFixed(1) + " oil");
    text("delivered", whole(delivered) + " oil");
    text("drill", leaks ? "Find leak ↗" : "Drill ↗");
    el("drill").hidden = !wells.length;
    el("plant").hidden = !plants.length;
    el("desk").hidden = !depot;
    const hint = leaks
      ? "Repair leaking drills to 50% health to stop the spill."
      : !knows(tech, 45)
        ? "Research Petroleum drilling, then select a worker to build an oil drill."
        : !wells.length
          ? "Build an oil drill near a freight line to fuel trains and stations."
          : modern && !count
            ? "Build a power station. Production continues on backup."
            : modern && count * 60 < load
              ? "Add a station. Each supplies 24 MW, rising to 60 MW with oil."
              : connected < wells.length
                ? "Double collection within 28 of a staffed pickup depot or 14 of a connected siding."
                : short
                  ? "Waiting for a tanker. An extra drill gives continuous supply."
                  : !modern
                    ? "Oil cuts the pier trip from 24 to 20 seconds. Choose coal first to save oil for Modern power stations."
                    : oil >= 239
                      ? "Reserve full. Tankers collect again when there’s room."
                      : "Tankers refuel the grid on arrival. Direct supply continues if a line breaks.";
    text("hint", hint);
  };
}
