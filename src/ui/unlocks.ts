import { homeCapacity } from "../game/technologies";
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
  tech: number,
) {
  const key = age + ":" + mask + ":" + tech;
  if (key === last) return;
  last = key;
  for (const id of [
    "cycle-sulfur",
    "task-sulfur",
    "info-sulfur",
    "dev-sulfur",
    "sulfur-storage",
    "info-gunpowder",
    "powder-storage",
    "dev-gunpowder",
    "info-metal",
    "dev-metal",
    "metal-storage",
  ])
    document.getElementById(id)!.classList.toggle("hidden", age < 4);
  for (const id of [
    "cycle-coal",
    "info-coal",
    "coal-storage",
    "task-coal",
    "dev-coal",
  ])
    document.getElementById(id)!.classList.toggle("hidden", age < 5);
  document.body.classList.toggle("industrial", age === 5);
  document.body.classList.toggle("trade-age", age >= 4);
  for (const [k, id] of buildIds.entries()) {
    const button = document.getElementById("build-" + id)!;
    button.classList.toggle("hidden", !(mask & (1 << k)));
    button.querySelector("strong")!.textContent = name(k);
    if (k === 0)
      button.title = `${name(k)} · Housing for ${homeCapacity(tech)} people`;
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
        age < (id === "dev-enemy-kind" && k === 8 ? 2 : recruits[k].age) ||
        (id === "dev-unit" &&
          ((k === 10 && !(tech & 2)) || (k === 11 && !(tech & 4))));
      if (id === "dev-unit") option.textContent = unitLabel(k, age);
    }
    if (menu.selectedOptions[0]?.disabled) menu.selectedIndex = 0;
  }
  const next = document.getElementById("age-unlocks")!;
  if (age === 4) {
    next.innerHTML =
      "<strong>Steam &amp; steel</strong><p>Unlock coal mining and 16 Academy projects. Refine iron at a smelter or import metal. Your entire town upgrades, including paved streets and iron bridges.</p>";
    return;
  }
  const buildings = [
    [6, 5, 9, 15],
    [8, 10, 11, 12],
    [13, 14],
    [17, 18],
  ][age];
  const units = recruits.flatMap((r, k) => (r.age === age + 1 ? [k] : []));
  const producer = (k: number) =>
    age === 3
      ? GUNPOWDER_BUILDINGS[recruits[k].producer]
      : BUILDINGS[recruits[k].producer].name;
  next.innerHTML = !buildings
    ? ""
    : `<strong>New buildings</strong><div class="next-sites">${buildings.map((k) => `<span>${hudIcon(buildIds[k])}${BUILDINGS[k].name}</span>`).join("")}</div><strong>New recruits</strong><div class="next-units">${units.map((k) => `<span title="Trained at ${producer(k)}"><img src="${portrait(age + 1, k)}" alt="">${unitLabel(k, age + 1)}<small>${producer(k)}</small></span>`).join("")}</div><p>${age === 0 ? "Build an academy to research forestry, masonry and medicine. Your rider gains armor and archers become crossbow units." : age === 1 ? "Research mining, carts and repairs at the academy. Armored riders become chariots. Workers can gather iron." : age === 3 ? "Crossbows become musketeers. Towers become bastions and siege workshops become foundries. Refine sulfur in a powder mill. Train researchers at the academy to unlock trade, engineers and cannons." : "Academies can improve housing, training and research speed. Spearmen become pikemen."}</p>`;
}
