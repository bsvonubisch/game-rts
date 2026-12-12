import { buildIds, recruits, unitLabel } from "../game/roster";
import { portrait } from "./recruitment";
import { hudIcon } from "./hud-icons";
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
  for (const [k, id] of buildIds.entries()) {
    const button = document.getElementById("build-" + id)!;
    button.classList.toggle("hidden", !(mask & (1 << k)));
    button.querySelector("strong")!.textContent = name(k);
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
  ][age];
  const units = recruits.flatMap((r, k) => (r.age === age + 1 ? [k] : []));
  next.innerHTML = !buildings
    ? ""
    : `<strong>New buildings</strong><div class="next-sites">${buildings.map((k) => `<span>${hudIcon(buildIds[k])}${BUILDINGS[k].name}</span>`).join("")}</div><strong>New recruits</strong><div class="next-units">${units.map((k) => `<span title="Trained at ${BUILDINGS[recruits[k].producer].name}"><img src="${portrait(age + 1, k)}" alt="">${unitLabel(k, age + 1)}<small>${BUILDINGS[recruits[k].producer].name}</small></span>`).join("")}</div><p>${age === 0 ? "Your rider gains armor and archers become crossbow units." : age === 1 ? "Armored riders become chariots. Workers can gather iron." : "Spearmen become pikemen. Assign sawyers to boost nearby lodges."}</p>`;
}
