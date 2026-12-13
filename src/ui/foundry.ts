import { symbol } from "./foundry-icons";

const byId = (id: string) => document.getElementById(id)!;

// Keep the actual order buttons in the books. Validation, costs, refunds
// and worker counts still come from the normal gameplay updates.
export function setupFoundry() {
  const deck = document.querySelector<HTMLElement>(".hud")!;
  const dev = byId("dev-toggle");
  const key = "first-dawn.tools";
  function showTools(open: boolean) {
    dev.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("show-tools", open);
  }
  try {
    showTools(localStorage.getItem(key) === "open");
  } catch {
    showTools(false);
  }
  dev.onclick = () => {
    const open = dev.getAttribute("aria-expanded") !== "true";
    showTools(open);
    try {
      localStorage.setItem(key, open ? "open" : "closed");
    } catch {
      /* Optional preference */
    }
  };
  for (const [id, icon] of [
    ["open-build", "build"],
    ["open-mine", "ore"],
    ["task-repair", "repair"],
    ["task-wood", "wood"],
    ["worker-stop", "stop"],
  ]) {
    byId(id).insertAdjacentHTML("afterbegin", symbol(icon));
  }
  for (const [id, trigger] of [
    ["building-book", "open-build"],
    ["mining-book", "open-mine"],
  ]) {
    const book = byId(id);
    const anchor = byId(trigger);
    const position = () => {
      if (!book.matches(":popover-open")) return;
      book.style.bottom =
        Math.ceil(innerHeight - deck.getBoundingClientRect().top + 8) + "px";
    };
    new ResizeObserver(position).observe(deck);
    window.addEventListener("resize", position);
    book.addEventListener("toggle", () => {
      anchor.setAttribute(
        "aria-expanded",
        String(book.matches(":popover-open")),
      );
      position();
    });
    book.addEventListener("click", (e) => {
      if (
        e.target instanceof Element &&
        e.target.closest(
          "button:enabled:is([id^='build-'],[id^='task-']):not([aria-disabled=true])",
        )
      )
        book.hidePopover();
    });
  }
  return (units: boolean, workers: number, combat: number, age: string) => {
    deck.classList.toggle("unit-deck", units);
    deck.classList.toggle("builders-only", !workers);
    byId("unit-role").textContent = combat
      ? "Army"
      : workers
        ? "Civilian"
        : "Support";
    byId("unit-age").textContent = age;
    byId("jobs-label").textContent = workers ? "Assign work" : "Construction";
    if (!units || combat || !workers)
      deck
        .querySelectorAll<HTMLElement>(".order-book:popover-open")
        .forEach((book) => book.hidePopover());
  };
}
