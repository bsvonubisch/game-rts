import { guardColor } from "../game/influence";
import { unitLabel, guardReach } from "../game/roster";
export class TowerPanel {
  private rows: { label: HTMLElement; button: HTMLButtonElement }[] = [];
  constructor(release: (id?: number) => void) {
    const host = document.getElementById("tower-slots")!;
    for (let slot = 0; slot < 4; slot++) {
      const row = document.createElement("div"),
        label = document.createElement("span"),
        button = document.createElement("button");
      row.className = "tower-slot";
      button.onclick = () => {
        if (button.dataset.unit !== undefined)
          release(Number(button.dataset.unit));
      };
      row.append(label, button);
      host.append(row);
      this.rows.push({ label, button });
    }
    document.getElementById("tower-release-all")!.onclick = () => release();
  }
  update(
    id: number,
    tower: Float32Array,
    details: Float32Array,
    health: Float32Array,
    age: number,
    keep: boolean,
  ) {
    let occupied = 0,
      reserved = 0;
    this.rows.forEach(({ label, button }, slot) => {
      const unit = tower[id * 8 + slot * 2] ?? -1,
        inside = tower[id * 8 + slot * 2 + 1] === 1;
      const kind = unit >= 0 ? details[unit * 5] : undefined;
      const name = kind === undefined ? undefined : unitLabel(kind, age, 0);
      label.parentElement!.classList.toggle("hidden", keep && !name);
      button.hidden = !name;
      if (kind === undefined || !name) {
        label.style.borderLeft = "";
        label.style.paddingLeft = "";
        label.textContent = `Slot ${slot + 1} · Empty`;
        button.removeAttribute("aria-label");
        delete button.dataset.unit;
        return;
      }

      label.style.borderLeft = age >= 6 ? "3px solid " + guardColor(kind) : "";
      label.style.paddingLeft = age >= 6 ? "7px" : "";
      reserved++;
      if (inside) occupied++;
      label.textContent = `${name}${age >= 6 ? "" : " " + (unit + 1)} · ${Math.ceil(health[unit * 4])}/${health[unit * 4 + 1]} HP${age >= 6 ? " · Range " + guardReach(kind, age) : ""}${inside ? "" : " · Approaching"}`;
      button.dataset.unit = String(unit);
      button.textContent = inside ? "Release" : "Cancel";
      button.setAttribute(
        "aria-label",
        `${inside ? "Release" : "Cancel entry for"} ${name.toLowerCase()} ${unit + 1}`,
      );
    });
    document.getElementById("tower-count")!.textContent =
      `${occupied} / 4${reserved > occupied ? ` · ${reserved - occupied} approaching` : ""}`;
    document.getElementById("tower-range-preview")!.hidden = occupied > 0;
    const release = document.getElementById(
      "tower-release-all",
    ) as HTMLButtonElement;
    release.disabled = reserved === 0;
    release.classList.toggle("hidden", keep && !reserved);
  }
}
