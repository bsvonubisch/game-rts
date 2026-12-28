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
  // Oil and power share a dashboard. Anchor it to the control that opened it.
  const anchors = new Map<HTMLElement, HTMLButtonElement>();
  for (const trigger of Array.from(
    document.querySelectorAll<HTMLButtonElement>("[popovertarget]"),
  )) {
    if (trigger.closest("#worker-panel")) continue;
    const menu = document.getElementById(
      trigger.getAttribute("popovertarget")!,
    )!;
    trigger.addEventListener("click", () => anchors.set(menu, trigger));
    menu.addEventListener("beforetoggle", (e) => {
      trigger.setAttribute(
        "aria-expanded",
        String((e as ToggleEvent).newState === "open"),
      );
    });
    if (anchors.has(menu)) continue;
    anchors.set(menu, trigger);
    const stock = menu.classList.contains("stock-list");
    const top = !!trigger.closest(".topbar");
    if (stock) setupStockList(trigger, menu);
    const position = () => {
      if (!menu.matches(":popover-open")) return;
      const anchor = visibleAnchor(anchors.get(menu)!).getBoundingClientRect();
      const edge = trigger
        .closest(".topbar, .dev-bar, #group-dock")!
        .getBoundingClientRect();
      const left =
        stock || menu.id === "grid-panel"
          ? anchor.left + (anchor.width - menu.offsetWidth) / 2
          : top
            ? anchor.right - menu.offsetWidth
            : anchor.left;
      menu.style.left =
        Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, left)) + "px";
      menu.style.top =
        (top ? edge.bottom + 6 : edge.top - menu.offsetHeight - 6) + "px";
    };
    menu.addEventListener("beforetoggle", (e) => {
      const opening = (e as ToggleEvent).newState === "open";
      if (opening && top && !stock) closeEconomyInfo();
    });
    menu.addEventListener("toggle", position);
    new ResizeObserver(position).observe(menu);
    window.addEventListener("resize", position);
    menu.addEventListener("click", (e) => {
      if (
        e.target instanceof Element &&
        e.target.closest("button:enabled") &&
        menu.matches(":popover-open") &&
        menu.id !== "stock-menu" &&
        menu.id !== "grid-panel"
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
        const button =
          anchors.get(open) ??
          document.querySelector<HTMLButtonElement>(
            '[popovertarget="' + open.id + '"]',
          );
        if (button) visibleAnchor(button).focus({ preventScroll: true });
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

function visibleAnchor(button: HTMLButtonElement) {
  return button.offsetWidth
    ? button
    : (button
        .closest(".stock-group")
        ?.querySelector<HTMLButtonElement>(".stock-heading") ?? button);
}

// Mirror the visible counters only while open. Both views use the original
// economy detail actions and preserve the current game selection on hover.
function setupStockList(trigger: HTMLButtonElement, menu: HTMLElement) {
  const group = trigger.parentElement!;
  const rows = Array.from(
    group.querySelectorAll<HTMLButtonElement>(".stat-button"),
    (source) => {
      const row = document.createElement("button");
      const amount = document.createElement("strong");
      row.append(
        source.querySelector(".hud-icon")!.cloneNode(true),
        source.querySelector("small")!.textContent!,
        amount,
      );
      row.onclick = () => source.click();
      menu.append(row);
      return { row, source, amount, count: source.querySelector("strong")! };
    },
  );
  const sync = () => {
    for (const { row, source, amount, count } of rows) {
      row.hidden = source.classList.contains("hidden");
      if (amount.textContent !== count.textContent)
        amount.textContent = count.textContent;
    }
  };
  const observer = new MutationObserver(sync);
  let hover = false;
  let timer = 0;
  menu.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState === "open") {
      sync();
      observer.observe(group.querySelector(".stock-strip")!, {
        subtree: true,
        childList: true,
        attributeFilter: ["class"],
      });
    } else {
      observer.disconnect();
      hover = false;
    }
  });
  trigger.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!trigger.matches(":hover") || menu.matches(":popover-open")) return;
      menu.showPopover();
      hover = true;
    }, 160);
  });
  trigger.addEventListener("click", (e) => {
    clearTimeout(timer);
    if (hover) {
      e.preventDefault();
      hover = false;
    }
  });
  menu.addEventListener("pointerenter", () => clearTimeout(timer));
  group.addEventListener("pointerleave", () => {
    clearTimeout(timer);
    if (hover)
      timer = window.setTimeout(() => {
        if (hover && !group.matches(":hover,:focus-within")) menu.hidePopover();
      }, 220);
  });
}
