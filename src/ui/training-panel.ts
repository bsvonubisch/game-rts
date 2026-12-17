import { housingHint } from "./action-feedback";
import {
  fleetLimit,
  producerFor,
  recruits,
  retired,
  unitLocked,
} from "../game/roster";
import {
  productionRate,
  queueTime,
  updateRecruitButton,
  updateRecruitQueue,
} from "./recruitment";
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

interface QueueState {
  fleet?: Map<number, number>;
  producers: number[];
  completed: number[];
  power: number;
  b: { kind: number; id: number; progress: number };
  training: Float32Array;
  trainingIds: Uint32Array;
  stock: number[];
  tech: number;
  age: number;
  available: number;
  reserved: number;
  space: number;
  paused: boolean;
  unitName: (kind: number) => string;
}
export function showQueue({
  fleet,
  producers,
  completed,
  power,
  stock,
  b,
  training,
  trainingIds,
  tech,
  age,
  available,
  reserved,
  space,
  paused,
  unitName,
}: QueueState) {
  const at = b.id * 7,
    count = training[at] || 0,
    kind = training[at + 2],
    time = training[at + 1] || 0,
    duration = recruits[kind]?.seconds ?? 8;
  const queue = Array.from({ length: count }, (_, i) => training[at + 2 + i]);
  const rate = (k: number) => productionRate(k, tech) * power;
  const estimate = queueTime(queue, time, tech, power);
  $("training-status").textContent =
    b.kind === 6 && age === 0
      ? "Mounted recruitment unlocks in the Bronze Age."
      : b.progress < 1
        ? "Complete construction to recruit."
        : available === 0 && count
          ? "Waiting for housing · Complete another house"
          : count
            ? `${paused ? "Paused · " : ""}${unitName(kind)} · ${Math.floor((time / duration) * 100)}%${time >= duration ? " · Clear the exit" : " · " + estimate.next + "s left"}`
            : space === 0
              ? "Housing full · Complete another house"
              : "Ready to train";
  if (power < 1)
    $("training-status").textContent +=
      " · Low power " + Math.round(power * 100) + "%";
  else if (power > 1)
    $("training-status").textContent +=
      " · Power +" + Math.round((power - 1) * 100) + "%";
  $("training-fill").style.width = (count ? (time / duration) * 100 : 0) + "%";
  $("training-fill").parentElement!.setAttribute(
    "aria-valuenow",
    String(count ? Math.floor((time / duration) * 100) : 0),
  );
  updateRecruitQueue(
    $("training-queue"),
    queue,
    age,
    unitName,
    Array.from(trainingIds.slice(b.id * 5, b.id * 5 + count)),
    paused,
  );
  $("training-queue").closest(".recruit-queue")!.classList.remove("hidden");
  const eta = $("queue-time");
  eta.textContent =
    count && estimate.total && available > 0
      ? (paused ? "Paused · " : "") + estimate.total + "s total"
      : "";
  $("queue-count").textContent = `${count} / 5`;
  const group = producers.length > 1;
  const open = completed.filter((id) => training[id * 7] < 5).length;
  $("group-production").hidden = !group;
  if (group)
    $("group-production").textContent =
      `${open} of ${producers.length} ready · One per building`;
  $("queue-label").textContent = group ? "This building" : "Training queue";
  const reason = paused
    ? "Game paused"
    : !completed.length
      ? "Complete construction first"
      : !open
        ? "Training queue full. Wait or cancel a queued unit"
        : space === 0
          ? housingHint
          : reserved >= 512
            ? "Unit limit reached"
            : "";
  for (const [kind, r] of recruits.entries()) {
    const button = $<HTMLButtonElement>("train-" + r.id);
    const enabled =
      b.kind === producerFor(kind, age) && age >= r.age && !retired(kind, age);
    button.classList.toggle("hidden", !enabled);
    const capacity = fleetLimit(kind);
    const used = fleet?.get(kind) ?? 0;
    const free = capacity - used;
    if (enabled)
      updateRecruitButton(
        button,
        kind,
        age,
        unitName(kind) +
          (Number.isFinite(capacity) ? " · " + used + "/" + capacity : ""),
        stock,
        free <= 0
          ? "Fleet full · Includes queued aircraft at all airports"
          : reason || unitLocked(kind, tech, age),
        rate(kind),
        tech,
        group
          ? {
              total: producers.length,
              limit: Math.min(open, space, 512 - reserved, free),
            }
          : undefined,
      );
  }
  $<HTMLButtonElement>("cancel-training").disabled = paused || !count;
}
