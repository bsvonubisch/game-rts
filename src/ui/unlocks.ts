import { buildIds, recruits, unitLabel } from "../game/roster";
import { portrait } from "./recruitment";
import { hudIcon } from "./hud-icons";
import { GUNPOWDER_BUILDINGS } from "../game/ages";
import { BUILDINGS } from "../game/buildings";

let last = "";
export function updateUnlocks(
  age: number,
  mask: number,
  name: (k: number) => string,
) {
  const key = age + ":" + mask;
  if (key === last) return;
  last = key;
  for (const id of ["info-gunpowder", "powder-storage", "dev-gunpowder"])
    document.getElementById(id)!.classList.toggle("hidden", age < 4);
  document.body.classList.toggle("trade-age", age >= 4);
  for (const [k, id] of buildIds.entries()) {
    const button = document.getElementById("build-" + id)!;
    button.classList.toggle("hidden", !(mask & (1 << k)));
    button.querySelector("strong")!.textContent = name(k);
    if ([2, 5, 12, 13].includes(k))
      button.title =
        age < 4
          ? BUILDINGS[k].description
          : k === 12
            ? "Train siege units, including field cannons."
            : k === 2
              ? "Recruit warriors, pikemen and musketeers."
              : "Station up to four musketeers. Range 20.";
  }
  for (const heading of Array.from(
    document.querySelectorAll<HTMLElement>(".build-group"),
  )) {
    heading.classList.toggle(
      "hidden",
      age === 0 ||
        !heading.dataset.group!.split(",").some((k) => mask & (1 << Number(k))),
    );
  }
  for (const id of ["dev-unit", "dev-enemy-kind"]) {
    const menu = document.getElementById(id) as HTMLSelectElement;
    for (const option of Array.from(menu.options)) {
      const k = Number(option.value);
      option.hidden = option.disabled =
        age < (id === "dev-enemy-kind" && k === 8 ? 2 : recruits[k].age);
      if (id === "dev-unit") option.textContent = unitLabel(k, age);
    }
    if (menu.selectedOptions[0]?.disabled) menu.selectedIndex = 0;
  }
  const next = document.getElementById("age-unlocks")!;
  const buildings = [
    [6, 5, 9],
    [8, 10, 11, 12],
    [13, 14],
    [15, 16],
  ][age];
  const units = recruits.flatMap((r, k) => (r.age === age + 1 ? [k] : []));
  const producer = (k: number) =>
    age === 3
      ? GUNPOWDER_BUILDINGS[recruits[k].producer]
      : BUILDINGS[recruits[k].producer].name;
  next.innerHTML = !buildings
    ? ""
    : `<strong>New buildings</strong><div class="next-sites">${buildings.map((k) => `<span>${hudIcon(buildIds[k])}${BUILDINGS[k].name}</span>`).join("")}</div><strong>New recruits</strong><div class="next-units">${units.map((k) => `<span title="Trained at ${producer(k)}"><img src="${portrait(age + 1, k)}" alt="">${unitLabel(k, age + 1)}<small>${producer(k)}</small></span>`).join("")}</div><p>${age === 0 ? "Your rider gains armor and archers become crossbow units." : age === 1 ? "Armored riders become chariots. Workers can gather iron." : age === 3 ? "Crossbows become musketeers. Towers become bastions and siege workshops become foundries. Trade bronze for gunpowder." : "Spearmen become pikemen. Assign sawyers to boost nearby lodges."}</p>`;
}
