import {
  battlefield,
  maps,
  mapKinds,
  type MapKind,
} from "../world/battlefields";
import { paintBattlefield } from "./map-preview";
import { townLayout, towns } from "../game/town-presets";
import { AGES } from "../game/ages";
import { layoutOnMap, type Layout } from "../game/layout";
import {
  changeValley,
  loadTown,
  readLayout,
  startLayout,
} from "./layout-controls";

import { colorPicker } from "./color-picker";
import { soloChoice, soloColors, palette } from "../game/colors";

const node = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

// A bare game link opens the skirmish screen. Existing scenario links
// (?seed, ?raids or ?fog) keep loading directly on Splitwater.
export function needsMapChoice() {
  const url = new URLSearchParams(location.search);
  return !["map", "seed", "raids", "fog"].some((k) => url.has(k));
}

export function chooseMap(
  initial: MapKind,
  raids: boolean,
  resume?: () => void,
) {
  const dialog = node<HTMLDialogElement>("map-picker");
  node<HTMLDetailsElement>("match-options").open = false;
  const colors = colorPicker(node("solo-colors"), soloChoice(), (id) => {
    const url = new URL(location.href);
    url.searchParams.set("color", String(id));
    history.replaceState(null, "", url);
    drawTiles();
    choose(selected);
  });
  const list = node("map-list"),
    preview = node<HTMLCanvasElement>("map-preview");
  const toggle = node<HTMLInputElement>("map-raids");
  const back = node("map-back");
  const town = node<HTMLSelectElement>("map-town");
  const staff = node<HTMLInputElement>("map-staff");
  const match = node<HTMLInputElement>("map-match");
  const start = node<HTMLButtonElement>("map-start");
  const brief = node("map-brief");
  town.options.length = 1;
  towns.forEach((t, i) =>
    town.add(new Option(AGES[i].name + " · " + t.name, t.id)),
  );
  town.selectedIndex = 0;
  staff.checked = true;
  match.checked = true;
  let plan: Layout | undefined;
  const tiles = new Map<MapKind, HTMLCanvasElement>();
  let selected = initial,
    seed = 0;
  const choose = (kind: MapKind) => {
    selected = kind;
    for (const tile of Array.from(list.querySelectorAll("button")))
      tile.setAttribute("aria-pressed", String(tile.dataset.map === kind));
    const field = battlefield(kind, seed);
    const age = town.selectedIndex - 1;
    const preset = towns[age];
    plan = preset ? layoutOnMap(townLayout(age), field) : undefined;
    node("map-town-options").hidden = !preset;
    start.disabled = !!preset && !plan;
    brief.classList.toggle("warning", start.disabled);
    brief.textContent = start.disabled
      ? preset.name +
        " needs more dry land. Choose another battlefield or a smaller town."
      : (preset?.feature ?? maps[kind].brief);
    preview.setAttribute(
      "aria-label",
      maps[kind].name + " starting positions and terrain",
    );
    const inks = soloColors(colors.value).map((i) => palette[i][2]);
    dialog.style.setProperty("--home", inks[0]);
    dialog.style.setProperty("--rival", inks[1]);
    dialog.style.setProperty("--third", inks[2]);
    dialog.style.setProperty("--fourth", inks[3]);
    paintBattlefield(preview, field, true, plan, match.checked, inks);
    dialog.dataset.players = String(field.rivals.length + 1);
  };
  match.onchange = () => choose(selected);
  town.onchange = () => choose(selected);
  function shuffle() {
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    drawTiles();
    choose(selected);
  }
  function drawTiles() {
    const inks = soloColors(colors.value).map((i) => palette[i][2]);
    for (const [kind, tile] of tiles)
      paintBattlefield(
        tile,
        battlefield(kind, seed),
        false,
        undefined,
        false,
        inks,
      );
  }
  list.replaceChildren();
  for (const kind of mapKinds) {
    const button = document.createElement("button");
    button.dataset.map = kind;
    button.innerHTML =
      '<canvas aria-hidden="true" width="172" height="172"></canvas><span><strong>' +
      maps[kind].name +
      "</strong><small>" +
      maps[kind].type +
      "</small></span>";
    button.onclick = () => choose(kind);
    list.append(button);
    tiles.set(kind, button.querySelector("canvas")!);
  }
  const saved = readLayout();
  const load = node("map-load");
  load.hidden = !saved || !!resume;
  load.onclick = () => {
    if (saved)
      loadTown(saved, toggle.checked, undefined, { kind: selected, seed });
  };
  toggle.checked = raids;
  node("map-warning").hidden = !resume;
  back.textContent = resume ? "Resume" : "Back";
  dialog.onclose = () => resume?.();
  back.onclick = () => dialog.close();
  start.onclick = () => {
    if (!plan) return changeValley(selected, seed, toggle.checked);
    if (!startLayout(plan, toggle.checked, match.checked, staff.checked)) {
      brief.textContent = "Enable browser storage to start with a town.";
      brief.classList.add("warning");
    }
  };
  node("map-reroll").onclick = shuffle;
  dialog.showModal();
  shuffle();
  list
    .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    ?.focus({ preventScroll: true });
}
