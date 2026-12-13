import { GOODS } from "../game/buildings";
// Match the simulation's tolerance for fractional resources.
export const missingAmount = (cost: number, available = 0) =>
  Math.max(0, Math.ceil(cost - available - 0.001));

export function missingStock(
  cost: readonly number[],
  stock: readonly number[],
) {
  const amounts = cost.flatMap((n, i) => {
    const remaining = missingAmount(n, stock[i]);
    return remaining ? [remaining + " more " + GOODS[i].toLowerCase()] : [];
  });
  return amounts.length ? "Need " + amounts.join(", ") + "." : "";
}
export const housingHint =
  "Housing full. Finish a house or cancel a queued unit.";
const hints: Record<string, string> = {
  "cycle-build": "No workers are building.",
  "cycle-repair": "No workers are repairing.",
  "cycle-all": "Train workers at a storehouse.",
  "dev-spawn": housingHint,
  "dev-advance": "Modern is the last playable age.",
  "dev-load-layout": "Save a layout first.",
  "tower-release-all": "No units are stationed here.",
  "task-bronze": "Advance to Bronze to gather bronze.",
  "task-iron": "Advance to Iron to gather iron.",
  "clear-rally": "Set a rally point first.",
  "cancel-training": "The training queue is empty.",
  "demolish-building":
    "Keep one working storehouse. Finish another before demolishing this one.",
  "move-building": "Wait for the site to clear.",
  "trade-action": "This exchange is already running. Choose a different pair.",
  focus: "Select a unit or building first.",
};
export function actionFeedback(
  paused: () => boolean,
  notify: (message: string) => void,
) {
  // Native disabled controls suppress click events. Leave them disabled and
  // explain the attempted action on pointerdown, including nested portraits.
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || !e.isPrimary || !(e.target instanceof Element))
        return;
      const button = e.target.closest<HTMLButtonElement>("button:disabled");
      if (!button) return;
      const id = button.id;
      const reason =
        button.dataset.blocked ||
        hints[id] ||
        (id.startsWith("cycle-")
          ? id === "cycle-idle"
            ? "No idle workers."
            : "No workers gathering " + id.slice(6) + "."
          : id.startsWith("research-")
            ? "Already researched. Choose another technology."
            : button.title || "Select a unit to give this order.");
      notify(
        paused() && !id.startsWith("dev-")
          ? "Resume the game to issue orders."
          : reason,
      );
    },
    true,
  );
}
