import { knows } from "../game/technologies";
import { hudIcon } from "./hud-icons";

export function powerFactor(kind: number, g: number[]) {
  return [22, 26, 33].includes(kind)
    ? (g[7] ?? 1)
    : [15, 17, 18].includes(kind)
      ? (g[8] ?? 1)
      : 1;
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
export function energyDisplay(focus: (site: number) => void) {
  const hud = document.querySelector<HTMLDetailsElement>("#energy")!,
    summary = hud.querySelector("summary")!,
    info = hud.querySelector("div")!;
  summary.innerHTML = `<span data-grid="power">${hudIcon("power")}<b id="grid-mw"></b></span><span>${hudIcon("well")}<b id="grid-stock"></b></span>`;
  info.innerHTML = `<section data-grid="power">
    <div class="grid-row"><h3>City grid</h3><b id="grid-balance"></b></div>
    <div class="grid-bar"><i id="grid-supply"></i></div>
    <div class="grid-row"><span>Vehicles & aircraft</span><strong id="grid-vehicles"></strong></div>
    <div class="grid-row"><span>Research & refining</span><strong id="grid-works"></strong></div>
    <small>Defenses and repairs have emergency backup.</small>
    </section>
    <section>
      <div class="grid-row"><h3>Oil reserve</h3><b id="grid-reserve"></b></div>
      <div class="grid-bar"><i id="grid-oil"></i></div>
      <div class="grid-row"><span>Direct supply</span><strong id="grid-output"></strong></div>
      <div class="grid-row"><span id="grid-use-label"></span><strong id="grid-burn"></strong></div>
      <div class="grid-row" id="grid-spill"><span>Spill</span><strong id="grid-leak"></strong></div>
    </section>
    <section>
      <div class="grid-row"><h3>Tank wagons</h3><b id="grid-pickups"></b></div>
      <div class="grid-row"><span>Loading at drills</span><strong id="grid-loading"></strong></div>
      <div class="grid-row"><span>In transit</span><strong id="grid-cargo"></strong></div>
      <div class="grid-row"><span>Delivered</span><strong id="grid-delivered"></strong></div>
    </section>
    <p id="grid-hint"></p>
    <nav><button id="grid-drill"></button><button id="grid-plant" data-grid="power">Station ↗</button><button id="grid-desk">Freight ↗</button></nav>`;
  const el = (id: string) => document.getElementById("grid-" + id)!;
  const text = (key: string, value: string) => {
    const target = el(key);
    if (target.textContent !== value) target.textContent = value;
  };
  let wells: number[] = [],
    plants: number[] = [],
    last = -1;
  function jump(list: number[]) {
    if (!list.length) return;
    last = list[(list.indexOf(last) + 1) % list.length];
    hud.open = false;
    focus(last);
  }
  el("drill").onclick = () => jump(wells);
  el("plant").onclick = () => jump(plants);
  el("desk").onclick = () => {
    hud.open = false;
    document.getElementById("dispatch-badge")!.click();
  };
  let modern: boolean | undefined;
  return (
    age: number,
    grid: number[],
    tech: number,
    sites: Float32Array,
    hp: Float32Array,
  ) => {
    hud.hidden = age < 5;
    if (age < 5) {
      hud.open = false;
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
    ] = grid;
    if (rate === undefined) return;
    if (modern !== age >= 6) {
      modern = age >= 6;
      hud.classList.toggle("industrial", !modern);
    }
    const short = modern && supply + 0.01 < load;
    hud.classList.toggle("short", short || leaks > 0);
    text("mw", (short ? "Low · " : "") + whole(supply) + " / " + load + " MW");
    text("stock", (leaks ? "Spill · " : "Oil ") + whole(oil));
    if (!hud.open) return;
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
    text("vehicles", percent(rate));
    text("works", percent(normal));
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
                    ? "Faster oil-fired trains use 6 oil locally or 8 to the pier. Coal takes over automatically."
                    : oil >= 239
                      ? "Reserve full. Tankers collect again when there’s room."
                      : "Tankers refuel the grid on arrival. Direct supply continues if a line breaks.";
    text("hint", hint);
  };
}
