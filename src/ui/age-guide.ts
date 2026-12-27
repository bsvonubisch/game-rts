import { AGES, ageCostLabel } from "../game/ages";
import {
  BUILDINGS,
  buildingLabel,
  buildingAge,
  decoration,
} from "../game/buildings";
import { projects, knows } from "../game/technologies";
import {
  recruits,
  producerFor,
  unitLabel,
  requiredProject,
  buildIds,
} from "../game/roster";
import { hudIcon } from "./hud-icons";
import { portrait } from "./recruitment";
import { missingStock } from "./action-feedback";

const priorities = [
  "Send workers to wood and stone. Build a hut for room, a training ground for defenders and a government hall to advance.",
  "Mine bronze. Build an academy and train a researcher. Brace spears against chariots and send chariots around the enemy line to hit archers.",
  "Start a stone mine and upgrade it for bronze and iron. Carts free miners from carrying loads. Send rams to gates with an infantry escort.",
  "Group foresters around the sawmill. Give trebuchets a screen of pikemen. Research Timber framing for two more beds per house.",
  "Supply the powder mill with sulfur and the smelter with iron. You need refined metal for Industrial. Research Artillery to replace losses.",
  "Mine coal. Research Petroleum drilling to fuel faster trains. Connect a drill to a pickup depot or siding to collect twice as much oil. Research Steam power for vehicles, then Railway engineering. Open a depot to exchange surplus goods at the freight pier. Keep metal and coal in reserve for Modern.",
  "Supply power stations with oil. Click the power readout to prioritize rail, industry or research. Research Grid control for a surplus oil boost. Defenses stay online. Scout cars reveal hidden snipers. Escort tanks with flak infantry and use RPGs against enemy vehicles.",
];
const path: Record<number, number> = {
  37: 45,
  16: 0,
  22: 21,
  24: 28,
  25: 27,
  26: 31,
  28: 26,
  29: 26,
};
const upgrades = [
  "Warriors protect archers. Keep your founding rider away from spears.",
  "Your rider becomes a charioteer. Archers gain reach.",
  "Chariots become cavalry. Send spears to intercept enemy cavalry.",
  "Archers become crossbowmen. Rams become trebuchets.",
  "Crossbowmen become musketeers. Trebuchets become cannons.",
  "Cavalry become scouts and carts become tractors. Cannons become field artillery.",
  "Guards become snipers, tractors become trucks and heavy artillery becomes tanks.",
];
export function useDiscovery(id: number, age: number) {
  const site = Object.keys(path)
    .map(Number)
    .find((k) => path[k] === id);
  if (site !== undefined)
    return (
      "Select a worker to build " +
      buildingLabel(site, age) +
      (site === 28 ? " and open its freight desk." : ".")
    );
  const unit = recruits.findIndex(
    (_, k) => requiredProject(k) === id && id !== 0,
  );
  return unit >= 0
    ? "Train " +
        unitLabel(unit, age) +
        " at " +
        buildingLabel(producerFor(unit, age), age) +
        "."
    : projects[id][1] + " · Applied automatically";
}

export function ageGuide(openHall: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>("#age-book")!;
  const control = document.getElementById("age-name")!;
  const tabs = document.getElementById("book-tabs")!;
  const content = document.getElementById("book-page")!;
  const progress = document.getElementById("book-progress")!;
  const go = document.getElementById("book-hall")!;
  let age = 0,
    tech = 0,
    page = 0,
    previous = "",
    latest = -1;
  const buttons = AGES.map((a, i) => {
    const tab = document.createElement("button");
    tab.textContent = a.symbol + " " + a.name.replace(" Age", "");
    tab.onclick = () => show(i);
    tabs.append(tab);
    return tab;
  });
  function show(n: number) {
    page = n;
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
    const label = (k: number) => buildingLabel(k, n, tech);
    const gate = (id: number | undefined) =>
      id === undefined || knows(tech, id)
        ? ""
        : " · Research " + projects[id][0];
    const sites = BUILDINGS.map((b, k) =>
      buildingAge(k) === n && !decoration(k)
        ? `<article>${hudIcon(buildIds[k])}<div><b>${label(k)}</b><small>${b.description}</small><em>${gate(path[k]).slice(3)}</em></div></article>`
        : "",
    ).join("");
    const roles = recruits
      .map((r, k) =>
        r.age === n
          ? `<article><img src="${portrait(n, k)}" alt=""><div><b>${unitLabel(k, n, tech)}</b><small>${label(producerFor(k, n))}${gate(requiredProject(k) || undefined)}</small></div></article>`
          : "",
      )
      .join("");
    content.innerHTML = `<h2>${AGES[n].name}</h2><p>${priorities[n]}</p><p>${upgrades[n]}</p>
    <div class="book-columns"><section><h3>New buildings</h3>${sites}</section><section><h3>New recruits</h3>${roles}
    ${n ? `<h3>Research</h3>${projects.map(([name, benefit, , , from], i) => (from === n ? `<details><summary>${knows(tech, i) ? "✓ " : ""}${name}</summary><small>${benefit}</small></details>` : "")).join("")}` : ""}
    </section></div>`;
    content.scrollTop = 0;
  }
  function open() {
    control.classList.remove("new-age");
    show(age);
    dialog.showModal();
  }
  control.onclick = open;
  document.getElementById("guide-book-open")!.onclick = () => {
    document.getElementById("close-guide")!.click();
    open();
  };
  document.getElementById("academy-help")!.onclick = open;
  document.getElementById("hall-help")!.onclick = open;
  document.getElementById("book-close")!.onclick = () => dialog.close();
  go.onclick = () => {
    dialog.close();
    openHall();
  };
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  return (
    now: number,
    mask: number,
    stock: number[],
    hall: boolean,
    advancing: boolean,
  ) => {
    if (now !== age || mask !== tech) {
      latest =
        now === age
          ? projects.findIndex((_, i) => knows(mask, i) && !knows(tech, i))
          : -1;
      age = now;
      tech = mask;
      control.classList.add("new-age");
      if (dialog.open) show(page);
    }
    const final = age === AGES.length - 1;
    const action = final
      ? "Modern is the final age."
      : advancing
        ? "Your town is advancing. Paid orders carry over."
        : !hall
          ? "Build " + buildingLabel(4, age) + " with a worker."
          : (missingStock(AGES[age].cost, stock) || "Ready.") +
            " Select " +
            buildingLabel(4, age) +
            " → Advance to " +
            AGES[age + 1].name +
            ".";
    const text =
      (latest >= 0
        ? projects[latest][0] + " · " + useDiscovery(latest, age) + " "
        : "") + action;
    if (text !== previous) {
      previous = text;
      control.title = "Age guide · " + text;
      progress.textContent = text;
      go.hidden = !hall || final;
      go.textContent = "Find " + buildingLabel(4, age);
      const help = document.getElementById("academy-help")!;
      help.textContent = final
        ? "View discoveries and counters"
        : "Advance at " + buildingLabel(4, age) + " · View steps";
      help.title = action;
      document.getElementById("book-price")!.textContent =
        final || advancing ? "" : "Next age · " + ageCostLabel(age);
    }
  };
}
