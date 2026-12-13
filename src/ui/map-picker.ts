import {
  battlefield,
  maps,
  mapKinds,
  type MapKind,
} from "../world/battlefields";
import { paintBattlefield } from "./map-preview";
import { changeValley, loadTown, readLayout } from "./layout-controls";

const node = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

// A bare game link opens the skirmish screen. Existing scenario links
// (?seed, ?raids or ?fog) keep loading directly on the original valley.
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
  const list = node("map-list"),
    preview = node<HTMLCanvasElement>("map-preview");
  const toggle = node<HTMLInputElement>("map-raids");
  const back = node("map-back");
  const tiles = new Map<MapKind, HTMLCanvasElement>();
  let selected = initial,
    seed = 0;
  const choose = (kind: MapKind) => {
    selected = kind;
    for (const tile of Array.from(list.querySelectorAll("button")))
      tile.setAttribute("aria-pressed", String(tile.dataset.map === kind));
    node("map-brief").textContent = maps[kind].brief;
    preview.setAttribute(
      "aria-label",
      maps[kind].name + " starting positions and terrain",
    );
    paintBattlefield(preview, battlefield(kind, seed), true);
  };
  function shuffle() {
    seed = crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    for (const [kind, tile] of tiles)
      paintBattlefield(tile, battlefield(kind, seed), false);
    choose(selected);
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
  back.hidden = node("map-warning").hidden = !resume;
  dialog.oncancel = (e) => {
    if (!resume) e.preventDefault();
  };
  dialog.onclose = () => resume?.();
  back.onclick = () => dialog.close();
  node("map-start").onclick = () =>
    changeValley(selected, seed, toggle.checked);
  node("map-reroll").onclick = shuffle;
  dialog.showModal();
  shuffle();
  list
    .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    ?.focus({ preventScroll: true });
}
