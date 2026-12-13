import { unitLabel } from "../game/roster";
import { portrait } from "./recruitment";

const seats = 4;
export const infantry = (kind: number) => [3, 4, 5, 10, 19].includes(kind);
export function manifest(data: Int32Array, car: number) {
  const ids: number[] = [];
  for (let i = 0; i < data.length; i += 2) if (data[i] === car) ids.push(i / 2);
  return ids;
}
// Group occupied seats by unit type. A reservation affects free space, but
// the passenger only appears in this list once the unit is inside.
export function showCarrierHint(
  hint: HTMLElement,
  car: number,
  data: Int32Array,
  details: Float32Array,
  tech: number,
  boarding: boolean,
) {
  const ids = manifest(data, car);
  const open = seats - ids.length;
  const types = ids
    .filter((id) => data[id * 2 + 1] === 1)
    .map((id) => details[id * 5]);
  const pending = ids.length - types.length;
  // Pointer moves reposition the same tooltip. Reuse its portraits until
  // the roster or available action changes.
  const key = [details[car * 5], boarding, tech, pending, ...types].join(",");
  if (hint.firstElementChild?.getAttribute("data-manifest") === key)
    return open;

  const box = document.createElement("div");
  box.className = "carrier-hint";
  box.dataset.manifest = key;
  const header = document.createElement("strong");
  const count = document.createElement("span");
  count.textContent = types.length + " / " + seats + " aboard";
  header.append(unitLabel(details[car * 5], 6, tech), count);
  box.append(header);
  for (const kind of new Set(types)) {
    const row = document.createElement("div");
    const img = new Image();
    img.src = portrait(6, kind);
    img.alt = "";
    const amount = document.createElement("span");
    amount.textContent = "×" + types.filter((k) => k === kind).length;
    row.append(img, unitLabel(kind, 6, tech), amount);
    box.append(row);
  }
  const notes = [];
  if (pending) notes.push(pending + " boarding");
  if (boarding) {
    if (open)
      notes.push(
        "Right-click to board",
        open + (open === 1 ? " seat free" : " seats free"),
      );
    else notes.push(pending ? "All seats reserved" : "Full");
  }
  if (notes.length) {
    const note = document.createElement("div");
    note.className = "carrier-action";
    note.textContent = notes.join(" · ");
    box.append(note);
  }
  hint.replaceChildren(box);
  return open;
}

export class TransportPanel {
  private panel = document.getElementById("passenger-panel")!;
  private title = document.getElementById("passenger-count")!;
  private status = document.getElementById("passenger-status")!;
  private list = document.getElementById("passengers")!;
  private here = document.getElementById("unload-here") as HTMLButtonElement;
  private there = document.getElementById("unload-at") as HTMLButtonElement;
  private car = -1;
  private key = "";
  constructor(
    private release: (car: number, unit?: number) => void,
    choose: (car: number) => void,
  ) {
    this.here.onclick = () => release(this.car);
    this.there.onclick = () => choose(this.car);
  }
  update(
    car: number,
    data: Int32Array,
    details: Float32Array,
    tech: number,
    aiming: boolean,
  ) {
    this.panel.hidden = car < 0;
    this.car = car;
    if (car < 0) return;
    const ids = manifest(data, car);
    const seated = ids.filter((i) => data[i * 2 + 1] === 1).length;
    const dropping = data[car * 2 + 1] === 2;
    const key = [
      car,
      details[car * 5],
      aiming,
      dropping,
      tech,
      ...ids.flatMap((i) => [i, details[i * 5], data[i * 2 + 1]]),
    ].join(",");
    if (key === this.key) return;
    this.key = key;
    this.title.textContent = seated + " / " + seats + " aboard";
    this.status.textContent = aiming
      ? "Click a drop-off point · Esc to cancel"
      : dropping
        ? "Unloading on arrival"
        : ids.length > seated
          ? "Waiting for " + (ids.length - seated) + " to board"
          : seated
            ? details[car * 5] === 21
              ? "Unload on clear land to deploy these troops."
              : "Passengers fire automatically in range."
            : details[car * 5] === 21
              ? "Board from the helipad or open ground."
              : "Select infantry and right-click this carrier.";
    this.list.replaceChildren();
    for (const id of ids) {
      const inside = data[id * 2 + 1] === 1,
        kind = details[id * 5],
        name = unitLabel(kind, 6, tech);
      const row = document.createElement("li"),
        img = new Image(),
        label = document.createElement("span"),
        button = document.createElement("button");
      img.src = portrait(6, kind);
      img.alt = "";
      label.textContent = name;
      button.type = "button";
      button.textContent = inside ? "Unload" : "Cancel";
      button.setAttribute(
        "aria-label",
        button.textContent + " " + name + " " + (id + 1),
      );
      button.onclick = () => this.release(car, id);
      row.append(img, label, button);
      this.list.append(row);
    }
    this.here.disabled = !ids.length;
    this.there.disabled = !ids.length;
    this.there.textContent = aiming
      ? "Cancel"
      : dropping
        ? "Change destination"
        : "Unload at…";
  }
}
