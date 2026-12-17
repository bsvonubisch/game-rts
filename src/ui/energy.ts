import { knows } from "../game/technologies";

export function powerFactor(kind: number, g: number[]) {
  return [22, 26, 33].includes(kind)
    ? (g[7] ?? 1)
    : [15, 17, 18].includes(kind)
      ? (g[8] ?? 1)
      : 1;
}

export function energyDisplay() {
  const hud = document.getElementById("energy")!,
    summary = hud.querySelector("summary")!,
    info = hud.querySelector("div")!;
  let previous = "";
  return (age: number, grid: number[], tech: number) => {
    hud.hidden = age < 5;
    if (age < 5) return;
    const [oil, supply, load, output, used, leaks, plants, rate, normal] = grid;
    if (rate === undefined) return;
    const short = supply + 0.01 < load,
      modern = age >= 6;
    const title =
      (modern
        ? (short ? "Low power · " : "⚡ ") +
          Math.floor(supply + 0.01) +
          " / " +
          load +
          " MW  ·  "
        : "") +
      (leaks ? "Spill · " : "") +
      "Oil " +
      Math.floor(oil);
    const hint = leaks
      ? "Repair the damaged well to at least 50% health to stop the spill."
      : !knows(tech, 45)
        ? "Research Petroleum drilling, then select a worker to build a well."
        : !output
          ? "Build an oil well. Place it inland or research Offshore platforms for coastal sites."
          : !modern
            ? "Keep a reserve for Modern power stations."
            : !plants
              ? "Build a power station. Production continues on backup."
              : load > plants * 60
                ? "Add a power station. Each station supplies up to 60 MW."
                : short
                  ? "Fuel is running low. Add an oil well."
                  : "Demand is covered. Extra oil goes to the reserve.";
    const detail = `<strong>${modern ? "City grid · " + plants + " station" + (plants === 1 ? "" : "s") : "Industrial reserve"}</strong>
    ${
      modern
        ? `<p>${Math.floor(supply + 0.01)} MW available · ${load} MW needed</p>
    <p>Vehicles & aircraft · ${Math.round(rate * 100)}%<br>Research & refining · ${Math.round(normal * 100)}%</p>`
        : ""
    }
    <p>Oil · ${Math.floor(oil)} / 240<br>Drilling +${output.toFixed(1)}/s · Fuel −${used.toFixed(1)}/s${leaks ? " · Spills −" + leaks + "/s" : ""}</p>
    <b>${hint}</b>${modern ? "<small>Defenses, repairs and basic training stay online.</small>" : ""}`;
    if (previous === detail + title) return;
    previous = detail + title;
    hud.classList.toggle("short", short || leaks > 0);
    summary.textContent = title;
    info.innerHTML = detail;
  };
}
