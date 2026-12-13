import { missingStock } from "./action-feedback";
import { WORKPLACE_SIZE } from "../game/buildings";
import { knows, trainingRate } from "../game/technologies";
import { recruits } from "../game/roster";
import { hudIcon } from "./hud-icons";

const resources = [
  "wood",
  "stone",
  "bronze",
  "iron",
  "gunpowder",
  "sulfur",
  "metal",
  "coal",
];
export const portrait = (age: number, kind: number) =>
  `portraits/age-${age}-unit-${kind}.png`;
// Matches simulation/training.rs. Browser checks compare the displayed price
// with the resources actually charged by the simulation.
export function recruitCost(kind: number, age: number, tech = 0) {
  const { wood, stone, metal } = recruits[kind];
  if (recruits[kind].fuel) {
    const percent =
      100 - (knows(tech, 25) ? 20 : 0) - (knows(tech, 35) ? 10 : 0);
    return [wood, 0, 0, 0, 0, 0, metal, recruits[kind].fuel!].map((n) =>
      Math.ceil((n * percent) / 100),
    );
  }
  const cost = [wood, stone, age === 1 ? metal : 0, age >= 2 ? metal : 0];
  if (age >= 4)
    cost.push(kind === 3 ? 5 : kind === 11 ? 20 : kind === 19 ? 15 : 0);
  return cost;
}
// Count workers who have reached a production station, excluding workers still en route.
export function activeCrew(
  building: number,
  id: number,
  workplaces: Float32Array,
  details: Float32Array,
) {
  if (building !== 22 && building !== 26) return 0;
  let crew = 0;
  for (let slot = 0; slot < (building === 22 ? 4 : 3); slot++) {
    const worker = workplaces[id * WORKPLACE_SIZE + 1 + 2 * slot];
    if (worker >= 0 && details[worker * 5 + 1] === 3) crew++;
  }
  return crew;
}
export function productionRate(
  kind: number,
  staff: number,
  tech: number,
  site = recruits[kind].producer,
) {
  const r = recruits[kind];
  let rate = trainingRate(tech);
  if (r.fuel) {
    if (site === 22 || site === 26) rate *= staff / (site === 22 ? 4 : 3);
    if (knows(tech, 24)) rate *= 1.3;
  } else if (knows(tech, 32) && [0, 2, 3, 4, 7, 8, 9, 11, 17].includes(kind))
    rate *= 1.25;
  return rate;
}
export function queueTime(
  kinds: number[],
  elapsed: number,
  crew: number,
  tech: number,
  power = 1,
  site?: number,
) {
  let next = 0,
    total = 0;
  for (const [i, k] of kinds.entries()) {
    const rate = productionRate(k, crew, tech, site) * power;
    if (!rate) return { next: 0, total: 0 };
    total += Math.max(0, recruits[k].seconds - (i ? 0 : elapsed)) / rate;
    if (!i) next = Math.ceil(total);
  }
  return { next, total: Math.ceil(total) };
}
export function updateRecruitButton(
  button: HTMLButtonElement,
  kind: number,
  age: number,
  name: string,
  stock: number[],
  reason: string,
  rate = 1,
  tech = 0,
  group?: { total: number; limit: number },
) {
  const price = recruitCost(kind, age, tech);
  const quantity = group
    ? Math.max(
        0,
        price.reduce(
          (n, value, i) =>
            value
              ? Math.min(n, Math.floor(((stock[i] ?? 0) + 0.001) / value))
              : n,
          group.limit,
        ),
      )
    : 1;
  const cost = price.map((v) => v * Math.max(1, quantity));
  const key = `${kind}:${age}:${tech}:${group?.total}:${quantity}:${cost.map((v, i) => stock[i] + 0.001 < v).join()}`;
  if (button.dataset.price !== key) {
    button.dataset.price = key;
    button.innerHTML = `<img class="recruit-portrait" src="${portrait(age, kind)}" alt="" width="256" height="192"><strong>${name}${group && quantity ? ` ×${quantity}` : ""}</strong><small>${cost.map((v, i) => (v ? `<span class="${stock[i] + 0.001 < v ? "missing" : ""}" title="${v} ${resources[i]}">${hudIcon(resources[i])}${v}</span>` : "")).join("")}</small>`;
  }
  const costText = cost
    .map((v, i) => (v ? `${v} ${resources[i]}` : ""))
    .filter(Boolean)
    .join(", ");
  const blocked = reason || missingStock(cost, stock);
  button.dataset.blocked = blocked;
  button.disabled = !!blocked;
  const hint =
    group && !blocked
      ? `Queue ${quantity} of ${group.total} · ${quantity < group.total ? (quantity < group.limit ? "Limited by resources" : "Check housing or available queues") + " · " : ""}`
      : "";
  button.title = `${hint}${blocked ? blocked + (blocked.endsWith(".") ? " " : ". ") : ""}Train ${name.toLowerCase()} · ${costText} · ${rate ? Math.ceil(recruits[kind].seconds / rate) + "s" : "Waiting for staff"} · ${Math.max(1, quantity)} housing`;
  button.setAttribute("aria-label", button.title);
}

export function updateRecruitQueue(
  container: HTMLElement,
  kinds: number[],
  age: number,
  name: (kind: number) => string,
  ids: number[],
  paused: boolean,
) {
  const key = `${age}:${kinds.join()}:${ids.join()}:${paused}`;
  if (container.dataset.queue === key) return;
  container.dataset.queue = key;
  container.innerHTML = Array.from({ length: 5 }, (_, i) =>
    i < kinds.length
      ? `<button type="button" class="queue-slot occupied" data-recruit="${ids[i]}" ${paused ? "disabled" : ""} title="${paused ? "Resume to cancel" : "Cancel"} ${name(kinds[i]).toLowerCase()} · Full refund${i === 0 ? " · Currently training" : ""}" aria-label="Cancel ${name(kinds[i]).toLowerCase()} in slot ${i + 1}, full refund"><img src="${portrait(age, kinds[i])}" alt=""><b>${i + 1}</b></button>`
      : '<span class="queue-slot" aria-hidden="true"></span>',
  ).join("");
  container.setAttribute(
    "aria-label",
    `${kinds.length} of 5 training slots occupied`,
  );
}
