import type { planLine } from "../game/walls";
export function describeLine(
  tool: number,
  plan: ReturnType<typeof planLine> & { freeSlots: number; added: number },
) {
  const summary = [];
  for (const [kind, label] of [
    [29, "track section"],
    [10, "wall"],
    [11, "gate"],
    [5, "tower"],
  ] as const) {
    const count = plan.pieces.filter((p) => p.kind === kind).length;
    if (count) summary.push(count + " " + label + (count === 1 ? "" : "s"));
  }
  const upgrade = plan.pieces.some((p) => p.replace >= 0);
  const caption = summary.length
    ? (upgrade ? "Replace · " : "") + summary.join(" + ")
    : "Connected";
  const tip =
    plan.problem ||
    (plan.bent
      ? "Tab to switch corner"
      : tool === 29
        ? "Connect staffed depots · End within 10 of each station"
        : tool === 5
          ? "Drag a tower pair · Click a wall to upgrade"
          : tool === 11
            ? "Drag a gated wall · Click a wall to upgrade"
            : "Drag between towers, forts or walls · Click a gate to close it");
  const slots =
    plan.added > plan.freeSlots
      ? `${plan.freeSlots} slots free`
      : `${plan.freeSlots - plan.added} slots left after placement`;
  return `<strong>${caption}</strong> <span>${plan.wood} wood · ${plan.stone} stone · ${slots}</span><small>${tip} · Shift to repeat · Esc to cancel</small>`;
}
