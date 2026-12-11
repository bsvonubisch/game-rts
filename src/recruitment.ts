import { hudIcon } from "./hud-icons";

const resources = ["wood", "stone", "bronze", "iron"];
export const portrait = (age: number, kind: number) =>
  `portraits/age-${age}-unit-${kind}.png`;
// Matches simulation/training.rs. Browser checks compare the displayed price
// with the resources actually charged by the simulation.
export function recruitCost(kind: number, age: number) {
  const cost = [
    [20, 10, 0, 0],
    [30, 0, 0, 0],
    [40, 20, 0, 0],
    [30, 20, 0, 0],
  ][kind].slice();
  if (age > 0) cost[age + 1] = kind === 1 ? 5 : kind === 2 ? 20 : 10;
  return cost;
}
export function updateRecruitButton(
  button: HTMLButtonElement,
  kind: number,
  age: number,
  name: string,
  stock: number[],
  reason: string,
) {
  const cost = recruitCost(kind, age);
  const key = `${kind}:${age}:${cost.map((v, i) => stock[i] + 0.001 < v).join()}`;
  if (button.dataset.price !== key) {
    button.dataset.price = key;
    button.innerHTML = `<img class="recruit-portrait" src="${portrait(age, kind)}" alt="" width="256" height="192"><strong>${name}</strong><small>${cost.map((v, i) => (v ? `<span class="${stock[i] + 0.001 < v ? "missing" : ""}" title="${v} ${resources[i]}">${hudIcon(resources[i])}${v}</span>` : "")).join("")}</small>`;
  }
  const costText = cost
    .map((v, i) => (v ? `${v} ${resources[i]}` : ""))
    .filter(Boolean)
    .join(", ");
  const missing = cost
    .map((v, i) => (stock[i] + 0.001 < v ? resources[i] : ""))
    .filter(Boolean);
  const blocked =
    reason || (missing.length ? `Not enough ${missing.join(" or ")}` : "");
  button.disabled = !!blocked;
  button.title = `${blocked ? blocked + ". " : ""}Train ${name.toLowerCase()} · ${costText} · ${kind === 2 ? 14 : 8}s · 1 housing`;
  button.setAttribute("aria-label", button.title);
}

export function updateRecruitQueue(
  container: HTMLElement,
  kinds: number[],
  age: number,
  name: (kind: number) => string,
) {
  const key = `${age}:${kinds.join()}`;
  if (container.dataset.queue === key) return;
  container.dataset.queue = key;
  container.innerHTML = Array.from({ length: 5 }, (_, i) =>
    i < kinds.length
      ? `<span class="queue-slot occupied" title="${i === 0 ? "Training" : "Queued"}: ${name(kinds[i])}"><img src="${portrait(age, kinds[i])}" alt="${name(kinds[i])}"><b>${i + 1}</b></span>`
      : '<span class="queue-slot" aria-hidden="true"></span>',
  ).join("");
  container.setAttribute(
    "aria-label",
    `${kinds.length} of 5 training slots occupied`,
  );
}
