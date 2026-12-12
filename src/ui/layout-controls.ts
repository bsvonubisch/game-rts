import { mapSeed } from "../world/river";
import { AGES } from "../game/ages";
import { ironTown, validLayout, type Layout } from "../game/layout";

const key = "first-dawn.layout.v1";
const describe = (layout: Layout) =>
  `${AGES[layout.age].name} · ${layout.buildings.length} structures`;

const pending = "first-dawn.pending-valley";
type Apply = (l: Layout, matchRival: boolean, staffed: boolean) => void;

function changeValley(seed: number, raids?: boolean) {
  const url = new URL(location.href);
  url.searchParams.set("seed", String(seed));
  if (raids !== undefined) url.searchParams.set("raids", raids ? "on" : "off");
  location.replace(url);
}

// Terrain meshes are built once at startup. Carry an explicitly confirmed
// load across the reload when the saved river belongs to another valley.
export function restoreValley(apply: Apply) {
  try {
    const data = sessionStorage.getItem(pending);
    if (!data) return;
    sessionStorage.removeItem(pending);
    const { layout, match, staff } = JSON.parse(data);
    if (validLayout(layout) && (layout.seed ?? 0) === mapSeed)
      apply(layout, match, staff);
  } catch {
    /* Standard play still works without browser storage. */
  }
}

export function setupLayoutControls(
  capture: () => Layout,
  apply: Apply,
  raids: () => boolean,
  toast: (message: string) => void,
) {
  const button = (id: string) =>
    document.getElementById(id) as HTMLButtonElement;
  const save = button("dev-save-layout"),
    load = button("dev-load-layout");
  const read = () => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "null");
      if (validLayout(data)) return data;
    } catch {
      /* Storage can be disabled or contain an invalid older save. */
    }
  };
  function refresh() {
    const layout = read();
    load.disabled = !layout;
    load.title = layout
      ? describe(layout)
      : "Save a layout in this browser first";
  }
  const dialog = document.querySelector<HTMLDialogElement>("#layout-confirm")!;
  const match = document.querySelector<HTMLInputElement>(
    "#layout-match-rival",
  )!;
  const staff = document.querySelector<HTMLInputElement>("#layout-with-staff")!;
  function confirm(
    message: string,
    action: string,
    run: () => void,
    loading = false,
  ) {
    document.getElementById("layout-rival")!.hidden = !loading;
    document.getElementById("layout-staff")!.hidden = !loading;
    staff.checked = true;
    match.checked = false;
    dialog.querySelector("p")!.textContent = message;
    button("layout-accept").textContent = action;
    dialog.returnValue = "";
    dialog.onclose = () => {
      if (dialog.returnValue === "yes") run();
    };
    dialog.showModal();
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
    const old = read();
    if (old)
      confirm(
        `Replace your saved layout (${describe(old)}) with this town (${describe(layout)})?`,
        "Replace layout",
        store,
      );
    else store();
  };
  function start(layout: Layout) {
    confirm(
      `${describe(layout)}. Replace this match? Keeps buildings, progress, health and rally points. Supplies and queues reset.`,
      "Load layout",
      () => {
        const seed = layout.seed ?? 0;
        if (seed === mapSeed)
          return apply(layout, match.checked, staff.checked);
        try {
          sessionStorage.setItem(
            pending,
            JSON.stringify({
              layout,
              match: match.checked,
              staff: staff.checked,
            }),
          );
          changeValley(seed, raids());
        } catch {
          toast("Enable browser storage to load a different valley.");
        }
      },
      true,
    );
  }
  load.onclick = () => {
    const layout = read();
    if (layout) start(layout);
    else {
      refresh();
      toast("No compatible layout found in this browser.");
    }
  };
  button("dev-valley").onclick = () =>
    confirm(
      "Start over with a new river and two new shallows? Your saved layout will stay available.",
      "New valley",
      () =>
        changeValley(
          crypto.getRandomValues(new Uint32Array(1))[0] || 1,
          raids(),
        ),
    );
  button("dev-town").onclick = () => start(ironTown);
  window.addEventListener("storage", refresh);
  refresh();
}
