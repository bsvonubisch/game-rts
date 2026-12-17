import {
  BUILDINGS,
  buildingLabel,
  hasBuilding,
  mineSummary,
} from "../game/buildings";
import { rivalUnit, rivalNames } from "../game/rival";
import { homeCapacity, projects } from "../game/technologies";
import {
  retired,
  productionSummary,
  buildIds,
  unitLocked,
  producerFor,
  recruits,
  unitLabel,
} from "../game/roster";
import { portrait } from "./recruitment";
import { hudIcon } from "./hud-icons";
import { AGES } from "../game/ages";

let last = "";
export function updateUnlocks(
  age: number,
  mask: readonly number[],
  name: (k: number) => string,
  tech: number,
  rivalAge: number,
  ages: number[] = [],
) {
  const key = age + ":" + mask + ":" + tech + ":" + rivalAge + ":" + ages;
  if (key === last) return;
  last = key;
  document.getElementById("rival-era")!.textContent =
    "Rival · " + AGES[rivalAge].name;
  document.getElementById("dev-match-rival")!.textContent =
    rivalAge >= age ? "Complete rival town" : "Match my age";
  document
    .getElementById("dev-advance-rival")!
    .classList.toggle("hidden", rivalAge === AGES.length - 1);
  if (ages.length > 1) {
    const live = ages.filter((a) => a >= 0);
    document.getElementById("rival-era")!.textContent = ages
      .map((a, i) => rivalNames[i] + " · " + (AGES[a]?.name ?? "Defeated"))
      .join(" / ");
    const advance = document.getElementById("dev-advance-rival")!;
    advance.textContent = "Advance all rivals";
    advance.title = "Advance each surviving town by one age";
    advance.classList.toggle(
      "hidden",
      live.every((a) => a === AGES.length - 1),
    );
    const match = document.getElementById("dev-match-rival")!;
    match.textContent = live.some((a) => a < age)
      ? "Match all to my age"
      : "Develop all rivals";
    match.title = "Develop each surviving town up to your age";
  }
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
  document.body.classList.toggle("industrial", age >= 5);
  document.body.classList.toggle("trade-age", age >= 4);
  for (const [k, id] of buildIds.entries()) {
    const button = document.getElementById("build-" + id)!;
    button.classList.toggle("hidden", !hasBuilding(mask, k));
    if (!hasBuilding(mask, k)) continue;
    button.querySelector("strong")!.textContent = name(k);
    if (k === 8) button.title = mineSummary(age);
    if (k === 22)
      button.title =
        age >= 6
          ? "Build freight trucks, armored carriers and tanks at a Vehicle plant."
          : BUILDINGS[k].description;
    if (k === 0)
      button.title = `${name(k)} · Housing for ${homeCapacity(tech)} people`;
    if ([2, 5, 6, 12, 13].includes(k))
      button.title = productionSummary(k, age, tech);
    if (k === 9 && age >= 5)
      button.title =
        name(9) +
        " · Train " +
        unitLabel(5, age, tech).toLowerCase() +
        " units";
    if (k === 19 || k === 21) button.title = name(k);
  }
  for (const heading of Array.from(
    document.querySelectorAll<HTMLElement>(".build-group"),
  )) {
    heading.classList.toggle(
      "hidden",
      age === 0 ||
        !heading.dataset
          .group!.split(",")
          .some((k) => hasBuilding(mask, Number(k))),
    );
  }
  for (const id of ["dev-unit", "dev-enemy-kind"]) {
    const menu = document.getElementById(id) as HTMLSelectElement;
    for (const option of Array.from(menu.options)) {
      const k = Number(option.value);
      option.hidden = option.disabled =
        age < (id === "dev-enemy-kind" && k === 8 ? 2 : recruits[k].age) ||
        (id === "dev-unit" && (retired(k, age) || !!unitLocked(k, tech, age)));
      if (id === "dev-unit") option.textContent = unitLabel(k, age, tech);
      else if (k !== 8)
        option.textContent =
          "Enemy " + unitLabel(rivalUnit(k, rivalAge), rivalAge).toLowerCase();
    }
    if (menu.selectedOptions[0]?.disabled)
      menu.selectedIndex = Array.from(menu.options).findIndex(
        (o) => !o.disabled,
      );
  }
  const next = document.getElementById("age-unlocks")!;
  if (age === 5) {
    next.innerHTML =
      "<strong>Electric power</strong><p>Build power stations to supply the whole city. Research Petroleum drilling to fuel them with oil. Research Mobile air defense to train flak infantry at the City barracks. Build an ICBM silo and anti-air towers. Rifle infantry upgrade to machine gun infantry and Industrial guards become snipers that stay hidden while stationary. Tractors become freight trucks. Field artillery becomes rocket trucks. Carriers escort infantry, tanks replace heavy artillery and scout cars reveal hidden snipers within 18 units. The City barracks also trains RPG infantry. Build an Airport for drones, two strike planes and a transport helicopter. Paid orders carry over. Research Grid control and Container shipping at the Research campus.</p>";
    return;
  }
  if (age === 4) {
    next.innerHTML = `<strong>Steam &amp; steel</strong><p>Build a Radar station to reveal the whole map. Unlock coal mining and ${projects.filter((p) => p[4] === 5).length} research projects. Refine iron at a smelter or import metal. Rifle infantry and guards defend the city. Cavalry and cuirassiers become mounted scouts. Freight wagons become tractors. Paid orders convert too. Research Steam power for new tractors. Build new vehicles in the Factory and Construction Yard.</p>`;
    return;
  }
  const buildings = [
    [6, 5, 9, 15, 19, 20, 21],
    [8, 10, 11, 12],
    [13, 14],
    [16, 17, 18],
  ][age];
  const units = recruits.flatMap((r, k) => (r.age === age + 1 ? [k] : []));
  const producer = (k: number) =>
    buildingLabel(producerFor(k, age + 1), age + 1, tech);
  next.innerHTML = !buildings
    ? ""
    : `<strong>New buildings</strong><div class="next-sites">${buildings.map((k) => `<span>${hudIcon(buildIds[k])}${buildingLabel(k, age + 1, tech)}</span>`).join("")}</div><strong>New recruits</strong><div class="next-units">${units.map((k) => `<span title="Trained at ${producer(k)}"><img src="${portrait(age + 1, k)}" alt="">${unitLabel(k, age + 1)}<small>${producer(k)}</small></span>`).join("")}</div><p>${age === 0 ? "Build an academy to research forestry, masonry and medicine. Your rider becomes a charioteer. Archers gain reach." : age === 1 ? "Research mining, carts and repairs at the academy. Chariots become Iron cavalry. Workers can gather iron." : age === 3 ? "Crossbows become musketeers. Pikemen replace men-at-arms. Existing and queued trebuchets become cannons. Research Artillery for new cannons. Refine sulfur in a powder mill. Train researchers at the academy to unlock the Trading post, engineers and cannons." : "Academies can improve housing, training and research speed. Spearmen become pikemen. Archers gain crossbows. Light cavalry and trebuchets replace Iron cavalry and rams."}</p>`;
}
