import { AGES } from "../game/ages";
import { ironTown, validLayout, type Layout } from "../game/layout";

const key = "first-dawn.layout.v1";
const describe = (layout: Layout) =>
  `${AGES[layout.age].name} · ${layout.buildings.length} structures`;

export function setupLayoutControls(
  capture: () => Layout,
  apply: (l: Layout, matchRival: boolean, staffed: boolean) => void,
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
      () => apply(layout, match.checked, staff.checked),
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
  button("dev-town").onclick = () => start(ironTown);
  window.addEventListener("storage", refresh);
  refresh();
}
