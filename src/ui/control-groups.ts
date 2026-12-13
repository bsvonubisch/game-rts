import { portrait } from "./recruitment";
import { buildingIcon } from "./hud-icons";

export type ControlGroup = { type: "units" | "buildings"; ids: number[] };
type Controls = {
  selection: () => ControlGroup;
  recall: (group: ControlGroup) => boolean;
  focus: () => void;
  notify: (message: string) => void;
  age: () => number;
  unit: (id: number) => number | undefined;
  building: (id: number) => number | undefined;
  unitName: (kind: number) => string;
  buildingName: (kind: number) => string;
};

// Use up to three silhouettes, with the most numerous kind in front.
export function groupPicture(counts: number[], age: number, buildings = false) {
  const kinds = counts
    .map((_, k) => k)
    .filter((k) => counts[k])
    .sort((a, b) => counts[b] - counts[a]);
  const total = counts.reduce((a, b) => a + b, 0);
  const front = kinds[0];
  const lineup =
    total === 1
      ? [front]
      : total === 2
        ? [kinds[1] ?? front, front]
        : [
            kinds[1] ?? front,
            kinds[2] ?? (counts[front] > 1 ? front : kinds[1]),
            front,
          ];
  return lineup
    .map((k) =>
      buildings
        ? buildingIcon(k)
        : `<img alt="" draggable="false" src="${portrait(age, k)}">`,
    )
    .join("");
}

export class ControlGroups {
  private picker = document.getElementById("group-picker")!;
  private saveButton = document.getElementById("save-group")!;
  private slots = new Map<string, ControlGroup>();
  private lastKey = "";
  private lastTime = 0;
  constructor(
    private bar: HTMLElement,
    private controls: Controls,
  ) {
    for (const key of "1234567890") {
      const button = document.createElement("button");
      button.textContent = key;
      button.dataset.key = key;
      button.onclick = () => this.save(key);
      this.picker.querySelector("div")!.append(button);
    }
    this.picker.addEventListener("beforetoggle", () => {
      this.picker.querySelectorAll("button").forEach((button) => {
        const key = button.dataset.key!;
        const group = this.slots.get(key);
        button.title = group
          ? `Replace group ${key} · ${group.ids.length} ${group.type}`
          : `Save group ${key}`;
        button.classList.toggle("occupied", !!group);
      });
    });
    bar.onclick = (e) => {
      const key = (e.target as Element).closest<HTMLElement>("[data-key]")
        ?.dataset.key;
      if (key) this.recall(key);
    };
    bar.oncontextmenu = (e) => {
      e.preventDefault();
      const key = (e.target as Element).closest<HTMLElement>("[data-key]")
        ?.dataset.key;
      if (key) this.remove(key);
    };
  }
  clear() {
    this.slots.clear();
    this.lastKey = "";
    this.bar.replaceChildren();
    this.bar.hidden = true;
  }
  handle(e: KeyboardEvent, bridgePreview: boolean) {
    const digit =
      /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1] ??
      (/^\d$/.test(e.key) ? e.key : "");
    const save = e.ctrlKey || e.metaKey || e.shiftKey;
    if (!digit || e.altKey || (digit === "0" && bridgePreview && !save))
      return false;
    e.preventDefault();
    if (e.repeat) return true;
    if (save) this.save(digit);
    else this.recall(digit);
    return true;
  }
  private save(digit: string) {
    this.picker.hidePopover();
    this.lastKey = "";
    const group = this.controls.selection();
    if (group.ids.length) {
      this.slots.set(digit, group);
      this.draw(digit, group);
      this.mark();
      this.controls.notify(`Group ${digit} saved`);
    } else if (this.slots.has(digit)) this.remove(digit);
    else this.controls.notify("Select units or buildings to save a group");
  }
  private recall(key: string) {
    const group = this.slots.get(key);
    if (!group || !this.controls.recall(group)) return;
    const now = performance.now();
    if (this.lastKey === key && now - this.lastTime < 380)
      this.controls.focus();
    this.lastKey = key;
    this.lastTime = now;
  }
  private remove(key: string) {
    this.slots.delete(key);
    this.bar.querySelector(`[data-key="${key}"]`)?.remove();
    this.bar.hidden = !this.slots.size;
    this.mark();
    this.controls.notify(`Group ${key} cleared`);
  }
  // Snapshot slots can be recycled. Remove casualties immediately, but retain
  // living passengers and garrisons so they rejoin when they come back out.
  sync(appearanceChanged: boolean) {
    let changed = false;
    for (const [key, group] of this.slots) {
      const kind =
        group.type === "units" ? this.controls.unit : this.controls.building;
      const ids = group.ids;
      if (ids.some((id) => kind(id) === undefined))
        group.ids = ids.filter((id) => kind(id) !== undefined);
      if (group.ids === ids && !appearanceChanged) continue;
      changed = true;
      if (!group.ids.length) {
        this.slots.delete(key);
        this.bar.querySelector(`[data-key="${key}"]`)?.remove();
        this.bar.hidden = !this.slots.size;
      } else this.draw(key, group);
    }
    if (changed) this.mark();
  }
  mark() {
    const selection = this.controls.selection();
    this.saveButton.hidden = !selection.ids.length;
    this.bar.parentElement!.hidden = this.saveButton.hidden && !this.slots.size;
    if (this.saveButton.hidden) this.picker.hidePopover();
    if (!this.slots.size) return;
    const ids = new Set(selection.ids);
    for (const [key, group] of this.slots) {
      const match =
        selection.type === group.type &&
        ids.size === group.ids.length &&
        group.ids.every((id) => ids.has(id));
      this.bar
        .querySelector(`[data-key="${key}"]`)!
        .setAttribute("aria-pressed", String(match));
    }
  }
  private draw(key: string, group: ControlGroup) {
    const buildings = group.type === "buildings";
    const count: number[] = [];
    for (const id of group.ids) {
      const k = buildings ? this.controls.building(id) : this.controls.unit(id);
      if (k !== undefined) count[k] = (count[k] ?? 0) + 1;
    }
    const label = count
      .flatMap((n, k) =>
        n
          ? [
              `${n} × ${buildings ? this.controls.buildingName(k) : this.controls.unitName(k)}`,
            ]
          : [],
      )
      .join(" · ");
    let button = this.bar.querySelector<HTMLButtonElement>(
      `[data-key="${key}"]`,
    );
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.dataset.key = key;
      button.style.order = key === "0" ? "10" : key;
      this.bar.append(button);
    }
    button.title = `Group ${key} · ${label}\nDouble-click to focus · Right-click to clear`;
    button.setAttribute("aria-label", `Group ${key} · ${label}`);
    button.setAttribute("aria-keyshortcuts", key);
    button.innerHTML = `<span class="group-picture" aria-hidden="true">${groupPicture(count, this.controls.age(), buildings)}</span><kbd>${key}</kbd><b>${group.ids.length}</b>`;
    this.bar.hidden = false;
  }
}

export function buildingTabs(
  bar: HTMLElement,
  ids: number[],
  active: number,
  site: (id: number) => { name: string; kind: number },
  choose: (id: number) => void,
) {
  bar.hidden = ids.length < 2;
  bar.replaceChildren();
  if (bar.hidden) return;
  for (const [index, id] of ids.entries()) {
    const b = site(id);
    const button = document.createElement("button");
    button.type = "button";
    button.title = b.name + " · Select in panel";
    button.setAttribute("aria-label", `${index + 1}. ${b.name}`);
    button.setAttribute("aria-pressed", String(id === active));
    button.innerHTML = buildingIcon(b.kind) + `<span>${index + 1}</span>`;
    button.onclick = () => choose(id);
    bar.append(button);
  }
}
