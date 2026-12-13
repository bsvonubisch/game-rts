import { catalog } from "./support/roster.mjs";
import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const {
  AGES,
  ageCostLabel,
  BUILDINGS,
  buildingLabel,
  buildingAge,
  buildPrice,
  recruits,
  producerFor,
  retired,
  requiredProject,
  unitLabel,
  recruitCost,
  projects,
} = catalog;
const resources = [
  "wood",
  "stone",
  "bronze",
  "iron",
  "gunpowder",
  "sulfur",
  "refined metal",
  "coal",
];
// Checked against each unlock word in tests/era-roster.test.mjs.
export const buildingProjects = new Map([
  [16, 0],
  [22, 21],
  [24, 28],
  [25, 27],
  [26, 31],
  [28, 26],
  [29, 26],
]);
export function ageGuide() {
  const rows = [
    "# First Dawn · Age reference",
    "",
    "[Play First Dawn](https://bsvonubisch.github.io/game-rts/) · [Player guide](gameplay.md)",
    "",
    "The building tables show new choices only. Existing buildings upgrade automatically and keep their jobs. Unit tables show everyone you can train in that age. Costs and times are base values before bonuses or staffing delays. Reserve one housing place per order.",
    "",
    "Your only Stone Age rider starts on the map. The first trainable mounted unit is the Bronze chariot. Research stays available in later ages. Modern medicine renames the clinic and healer to Hospital and Field medic.",
  ];
  for (const [age, a] of AGES.entries()) {
    rows.push("", "## " + a.symbol + " · " + a.name, "");
    if (a.seconds)
      rows.push(
        "**Advance to the " +
          AGES[age + 1].name +
          "** · " +
          ageCostLabel(age) +
          " · " +
          a.seconds +
          " seconds at " +
          buildingLabel(4, age) +
          ".",
        "",
      );
    rows.push(
      "| New building | Build cost | Requirement |",
      "| --- | --- | --- |",
    );
    for (const [k] of BUILDINGS.entries()) {
      if (buildingAge(k) !== age) continue;
      const project = buildingProjects.get(k);
      const rule =
        k === 7
          ? "Complete the government hall"
          : k === 3
            ? "Suitable water crossing"
            : project === undefined
              ? "—"
              : projects[project][0];
      rows.push(
        "| " +
          buildingLabel(k, age) +
          " | " +
          buildPrice(k) +
          " | " +
          rule +
          " |",
      );
    }
    rows.push(
      "",
      "| Unit | Train at | Cost | Base time | Research |",
      "| --- | --- | --- | --- | --- |",
    );
    for (const [k, r] of recruits.entries()) {
      if (age < r.age || retired(k, age)) continue;
      const need = new Set([
        requiredProject(k),
        producerFor(k, age) === 22 ? 21 : 0,
      ]);
      const tech =
        [...need]
          .filter(Boolean)
          .map((id) => projects[id][0])
          .join(" + ") || "—";
      const price = recruitCost(k, age)
        .flatMap((n, i) => (n ? [n + " " + resources[i]] : []))
        .join(" · ");
      rows.push(
        "| " +
          unitLabel(k, age) +
          " | " +
          buildingLabel(producerFor(k, age), age) +
          " | " +
          price +
          " | " +
          r.seconds +
          " s | " +
          tech +
          " |",
      );
    }
    if (age) {
      rows.push(
        "",
        "| New research | Effect | Base time |",
        "| --- | --- | --- |",
      );
      for (const [name, effect, seconds, , start] of projects)
        if (start === age)
          rows.push("| " + name + " | " + effect + " | " + seconds + " s |");
    }
  }
  return rows.join("\n") + "\n";
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeFile("docs/age-reference.md", ageGuide());
