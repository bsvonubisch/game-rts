import { hudIcon } from "./hud-icons";

// Native popovers dismiss on outside clicks and keep menus above the
// battlefield without being clipped by a narrow toolbar.
export function setupToolbars(closeEconomyInfo: () => void) {
  for (const [id, icon] of [
    ["workers-toggle", "population"],
    ["cycle-all", "population"],
    ["cycle-build", "construction"],
    ["cycle-repair", "repair"],
  ]) {
    document
      .getElementById(id)!
      .insertAdjacentHTML("afterbegin", hudIcon(icon));
  }
  for (const trigger of Array.from(
    document.querySelectorAll<HTMLButtonElement>("[popovertarget]"),
  )) {
    if (trigger.closest("#worker-panel")) continue;
    const menu = document.getElementById(
      trigger.getAttribute("popovertarget")!,
    )!;
    const top = menu.id === "workers-menu";
    const position = () => {
      if (!menu.matches(":popover-open")) return;
      const anchor = trigger.getBoundingClientRect();
      const edge = trigger
        .closest(".topbar, .dev-bar, #group-dock")!
        .getBoundingClientRect();
      const left = top ? anchor.right - menu.offsetWidth : anchor.left;
      menu.style.left =
        Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, left)) + "px";
      menu.style.top =
        (top ? edge.bottom + 6 : edge.top - menu.offsetHeight - 6) + "px";
    };
    menu.addEventListener("beforetoggle", (e) => {
      const opening = (e as ToggleEvent).newState === "open";
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening && top) closeEconomyInfo();
    });
    menu.addEventListener("toggle", position);
    new ResizeObserver(position).observe(menu);
    window.addEventListener("resize", position);
    menu.addEventListener("click", (e) => {
      if (
        e.target instanceof Element &&
        e.target.closest("button:enabled") &&
        menu.id !== "stock-menu"
      )
        menu.hidePopover();
    });
  }
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        const open = document.querySelector<HTMLElement>(
          ".toolbar-menu:popover-open, #group-picker:popover-open, .order-book:popover-open",
        );
        if (!open) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        open.hidePopover();
        document
          .querySelector<HTMLButtonElement>('[popovertarget="' + open.id + '"]')
          ?.focus({ preventScroll: true });
      }
      if (
        (event.key === " " || event.key === "Enter") &&
        event.target instanceof Element &&
        event.target.closest("[popovertarget],.toolbar-menu")
      )
        event.stopImmediatePropagation();
    },
    true,
  );
}
