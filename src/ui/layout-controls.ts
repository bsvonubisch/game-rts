import { towns, townLayout } from "../game/town-presets";
import { hudIcon } from "./hud-icons";
import {
  battlefield,
  maps,
  mapKinds,
  type MapKind,
} from "../world/battlefields";
import { mapSeed, mapKind } from "../world/river";
import { AGES } from "../game/ages";
import { paintBattlefield } from "./map-preview";
import {
  ironTown,
  layoutOnMap,
  validLayout,
  type Layout,
} from "../game/layout";

const key = "first-dawn.layout.v1";
const describe = (layout: Layout) =>
  `${maps[layout.map ?? "river"].name} · ${AGES[layout.age].name} · ${layout.buildings.length} structures`;

const pending = "first-dawn.pending-valley";
type Apply = (l: Layout, matchRival: boolean, staffed: boolean) => void;

export function changeValley(map: MapKind, seed: number, raids: boolean) {
  const url = new URL(location.href);
  url.searchParams.delete("demo");
  url.searchParams.set("map", map);
  url.searchParams.set("seed", String(seed));
  url.searchParams.set("raids", raids ? "on" : "off");
  location.replace(url);
}

// Terrain meshes are built once at startup. Carry an explicitly confirmed
// load across the reload when the saved town belongs to another battlefield.
export function restoreValley(apply: Apply) {
  try {
    const data = sessionStorage.getItem(pending);
    if (!data) return;
    sessionStorage.removeItem(pending);
    const { layout, match, staff } = JSON.parse(data);
    if (
      validLayout(layout) &&
      (layout.seed ?? 0) === mapSeed &&
      (layout.map ?? "river") === mapKind
    )
      apply(layout, match, staff);
  } catch {
    /* Standard play still works without browser storage. */
  }
}

export function readLayout() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (data?.map === "lake") data.map = "coast";
    if (validLayout(data)) return data;
  } catch {
    /* Storage can be disabled or contain an invalid older save. */
  }
}

const node = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => node<HTMLButtonElement>(id);

function confirmLayout(
  message: string,
  action: string,
  run: () => void,
  loading = false,
) {
  const dialog = node<HTMLDialogElement>("layout-confirm");
  node("layout-heading").textContent = loading
    ? "Load settlement"
    : "Replace saved layout?";
  for (const id of ["layout-rival", "layout-staff", "layout-battlefield"])
    node(id).hidden = !loading;
  node<HTMLInputElement>("layout-with-staff").checked = true;
  node<HTMLInputElement>("layout-match-rival").checked = true;
  dialog.querySelector("p")!.textContent = message;
  const accept = button("layout-accept");
  accept.textContent = action;
  accept.disabled = false;
  dialog.returnValue = "";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes") run();
  };
  dialog.showModal();
}

// Hand the exact preview to the next page, without writing the player's save.
export function startLayout(
  layout: Layout,
  raids: boolean,
  match: boolean,
  staff: boolean,
) {
  try {
    sessionStorage.setItem(pending, JSON.stringify({ layout, match, staff }));
    changeValley(layout.map ?? "river", layout.seed ?? 0, raids);
    return true;
  } catch {
    return false;
  }
}

// The same load controls work before the game starts and during a match.
// Only an explicit save can replace the original layout in local storage.
export function loadTown(
  saved: Layout,
  raids: boolean,
  apply?: Apply,
  preview?: { kind: MapKind; seed: number },
) {
  const original = saved.map ?? "river";
  const town = saved.preset ? towns[saved.age] : undefined;
  const placements = new Map<MapKind, Layout | undefined>();
  const list = node("layout-maps"),
    note = node("layout-note");
  let layout: Layout | undefined;
  function select(kind: MapKind) {
    for (const item of Array.from(list.querySelectorAll("button")))
      item.setAttribute("aria-pressed", String(item.dataset.map === kind));
    layout = town ? placements.get(kind) : layoutOnMap(saved, terrain(kind));
    button("layout-accept").disabled = !layout;
    note.classList.toggle("warning", !layout);
    note.textContent = !layout
      ? "No clear site away from water and mineral deposits. Choose another map or the saved terrain."
      : town
        ? town.feature
        : kind === original
          ? saved.version < 3 && original === "river"
            ? "Town fitted to the balanced river. Your saved layout stays unchanged."
            : "Original terrain and rally points. Supplies and queues reset."
          : "Town positioned clear of deposits. " +
            (kind === "river"
              ? "Includes the valley’s starting bridge."
              : "Bridges stay behind.") +
            " Your save is unchanged.";
  }
  function terrain(kind: MapKind) {
    const seed =
      town && kind === mapKind
        ? mapSeed
        : kind === original
          ? (saved.seed ?? 0)
          : (preview?.seed ?? (kind === mapKind ? mapSeed : (saved.seed ?? 0)));
    return battlefield(kind, seed);
  }
  list.replaceChildren();
  for (const kind of mapKinds) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.dataset.map = kind;
    const field = terrain(kind);
    if (town) {
      const placement = layoutOnMap(saved, field);
      placements.set(kind, placement);
      tile.disabled = !placement;
    }
    tile.innerHTML =
      '<canvas aria-hidden="true" width="172" height="172"></canvas><strong>' +
      maps[kind].name +
      "</strong><small>" +
      (tile.disabled
        ? "No clear site"
        : kind === original
          ? town
            ? "Home map"
            : "Saved map"
          : maps[kind].type) +
      "</small>";
    tile.onclick = () => select(kind);
    list.append(tile);
    paintBattlefield(
      tile.querySelector("canvas")!,
      field,
      false,
      placements.get(kind),
    );
  }
  confirmLayout(
    AGES[saved.age].name +
      " · " +
      saved.buildings.length +
      " structures" +
      (apply ? " · Replaces this match" : ""),
    town ? "Load town" : "Load layout",
    () => {
      if (!layout) return;
      const match = node<HTMLInputElement>("layout-match-rival").checked;
      const staff = node<HTMLInputElement>("layout-with-staff").checked;
      const seed = layout.seed ?? 0,
        map = layout.map ?? "river";
      if (apply && seed === mapSeed && map === mapKind)
        return apply(layout, match, staff);
      if (!startLayout(layout, raids, match, staff)) {
        node<HTMLDialogElement>("layout-confirm").showModal();
        note.textContent =
          "Enable browser storage to load a different battlefield.";
        note.classList.add("warning");
      }
    },
    true,
  );
  if (town) node("layout-heading").textContent = town.name;
  select(preview?.kind ?? (placements.get(mapKind) ? mapKind : original));
}

export function confirmReset(reset: () => void) {
  confirmLayout(
    "A new match clears your current town, army, supplies and queues. Your saved layout will stay available.",
    "Reset match",
    reset,
  );
  node("layout-heading").textContent = "Reset this match?";
}
export function setupLayoutControls(
  capture: () => Layout,
  apply: Apply,
  raids: () => boolean,
  toast: (message: string) => void,
) {
  const save = button("dev-save-layout"),
    load = button("dev-load-layout");
  function refresh() {
    const layout = readLayout();
    node("layout-saved").textContent = layout
      ? maps[layout.map ?? "river"].name +
        "\n" +
        AGES[layout.age].name +
        " · " +
        layout.buildings.length +
        " structures"
      : "No saved layout";
    load.disabled = !layout;
    load.title = layout
      ? describe(layout)
      : "Save a layout in this browser first";
  }
  save.onclick = () => {
    const layout = capture();
    if (!validLayout(layout))
      return toast(
        "A completed storehouse is needed to save a playable layout.",
      );
    const store = () => {
      try {
        localStorage.setItem(key, JSON.stringify(layout));
        refresh();
        toast(`Layout saved in this browser · ${describe(layout)}`);
      } catch {
        toast("This browser could not save the layout. Check site storage.");
      }
    };
    const old = readLayout();
    if (old)
      confirmLayout(
        `Replace your saved layout (${describe(old)}) with this town (${describe(layout)})?`,
        "Replace layout",
        store,
      );
    else store();
  };
  load.onclick = () => {
    const layout = readLayout();
    if (layout) loadTown(layout, raids(), apply);
    else {
      refresh();
      toast("No compatible layout found in this browser.");
    }
  };
  const icons = [
    "house",
    "academy",
    "mine",
    "keep",
    "smelter",
    "factory",
    "track",
  ];
  const list = node("town-list");
  list.replaceChildren();
  towns.forEach((town, age) => {
    const item = document.createElement("button");
    item.type = "button";
    item.id = "dev-" + town.id + "-city";
    item.title = town.feature;
    item.innerHTML =
      hudIcon(icons[age]) +
      "<strong>" +
      town.name +
      "<small>" +
      AGES[age].symbol +
      " · " +
      AGES[age].name +
      "</small></strong>";
    item.onclick = () => loadTown(townLayout(age), raids(), apply);
    list.append(item);
  });
  button("dev-town").onclick = () => loadTown(ironTown, raids(), apply);
  window.addEventListener("storage", refresh);
  refresh();
}
