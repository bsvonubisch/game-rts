export class TowerPanel {
  private rows: { label: HTMLElement; button: HTMLButtonElement }[] = [];
  constructor(release: (id?: number) => void) {
    const host = document.getElementById("tower-slots")!;
    for (let slot = 0; slot < 4; slot++) {
      const row = document.createElement("div"),
        label = document.createElement("span"),
        button = document.createElement("button");
      row.className = "tower-slot";
      button.onclick = () => release(Number(button.dataset.unit));
      row.append(label, button);
      host.append(row);
      this.rows.push({ label, button });
    }
    document.getElementById("tower-release-all")!.onclick = () => release();
  }
  update(
    id: number,
    tower: Float32Array,
    health: Float32Array,
    age: number,
    keep: boolean,
  ) {
    let occupied = 0,
      reserved = 0;
    this.rows.forEach(({ label, button }, slot) => {
      const unit = tower[id * 8 + slot * 2] ?? -1,
        inside = tower[id * 8 + slot * 2 + 1] === 1;
      label.parentElement!.classList.toggle("hidden", keep && unit < 0);
      if (unit >= 0) {
        reserved++;
        if (inside) occupied++;
        label.textContent = `${age === 5 ? "Rifle infantry" : age >= 4 ? "Musketeer" : age >= 3 ? "Crossbow" : "Archer"} ${unit + 1} · ${Math.ceil(health[unit * 4])}/${health[unit * 4 + 1]} HP${inside ? "" : " · Approaching"}`;
      } else label.textContent = `Slot ${slot + 1} · Empty`;
      button.hidden = unit < 0;
      button.dataset.unit = String(unit);
      button.textContent = inside ? "Release" : "Cancel";
      button.setAttribute(
        "aria-label",
        `${inside ? "Release" : "Cancel entry for"} ${age === 5 ? "rifle infantry" : age >= 4 ? "musketeer" : age >= 3 ? "crossbow unit" : "archer"} ${unit + 1}`,
      );
    });
    document.getElementById("tower-count")!.textContent =
      `${occupied} / 4${reserved > occupied ? ` · ${reserved - occupied} approaching` : ""}`;
    const release = document.getElementById(
      "tower-release-all",
    ) as HTMLButtonElement;
    release.disabled = reserved === 0;
    release.classList.toggle("hidden", keep && !reserved);
  }
}
