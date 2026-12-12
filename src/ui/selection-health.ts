export class SelectionHealth {
  private root = document.getElementById("unit-health")!;
  private key = "";
  update(
    ids: Set<number>,
    combat: Float32Array,
    healing: Uint8Array,
    paused: boolean,
  ) {
    let hp = 0,
      max = 0,
      recovering = 0,
      totalRate = 0,
      count = 0;
    for (const id of ids) {
      if (!(combat[id * 4] > 0)) continue;
      count++;
      hp += combat[id * 4];
      max += combat[id * 4 + 1];
      recovering += healing[id] > 0 ? 1 : 0;
      totalRate += healing[id] || 0;
    }
    this.root.hidden = !count;
    if (!count) {
      this.key = "";
      return;
    }
    const value = Math.floor(hp),
      percent = Math.round((hp / max) * 1000) / 10;
    const status =
      hp >= max
        ? "Full health"
        : paused
          ? "Recovery paused"
          : recovering
            ? count === 1
              ? `Healing · +${totalRate} HP/s`
              : `${recovering} healing · +${totalRate} HP/s total`
            : "Wounded";
    const key = [value, max, percent, status, count].join(",");
    if (key === this.key) return;
    this.key = key;
    document.getElementById("unit-health-label")!.textContent =
      count === 1 ? "Health" : "Group health";
    document.getElementById("unit-health-value")!.textContent =
      `${value} / ${max} HP`;
    const bar = document.getElementById("unit-health-bar")!;
    bar.setAttribute("aria-valuemax", String(max));
    bar.setAttribute("aria-valuenow", String(value));
    bar.setAttribute(
      "aria-label",
      count === 1 ? "Selected unit health" : "Selected group health",
    );
    document.getElementById("unit-health-fill")!.style.width = `${percent}%`;
    const label = document.getElementById("unit-health-status")!;
    label.textContent = status;
    label.classList.toggle("healing", !paused && recovering > 0);
    this.root.classList.toggle("damaged", hp / max < 0.65);
    this.root.classList.toggle("critical", hp / max < 0.3);
  }
}
