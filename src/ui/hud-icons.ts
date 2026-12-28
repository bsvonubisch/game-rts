import { BUILDINGS, STATUE_BRONZE, buildPrice } from "../game/buildings";
import { buildIds } from "../game/roster";
// One lightweight SVG vocabulary, shared by stocks, worker roles and dev grants.
const shapes: Record<string, string> = {
  metal:
    '<path fill="#576979" d="M1 15h22l-1 6H2z"/><path fill="#a2c3d7" d="M5 10h14l4 5H1z"/><path fill="#ddeafa" d="M6 4h12l3 5H3z"/><path fill="#7394a9" d="M3 9h18v3H3z"/>',
  smelter:
    '<path fill="#c88356" d="M5 2h6l1 7h6l3 12H2z"/><path fill="#593b36" d="M6 21v-5a5 5 0 0 1 10 0v5z"/><path fill="#ffd367" d="M8 21l2-7 2 3 2-1v5z"/>',
  flag: '<path stroke="#dbb882" stroke-width="2" d="M5 2v20"/><path fill="#69c8b3" d="M6 4q6-4 15 0v10q-8-4-15 0z"/><path fill="#f3c363" d="M13 5l3 3-3 3-3-3z"/>',
  statue:
    '<circle cx="12" cy="5" r="4" fill="#d29557"/><path fill="#bf804a" d="M9 8h6l5 4-4 3H8l-4-3z"/><path fill="#cfc8ad" d="M6 16h12v3h3v3H3v-3h3z"/>',
  garden:
    '<path fill="#79b473" d="M12 22q-9-1-10-9 7 0 10 6 2-6 10-6-2 8-10 9"/><path fill="#f39084" d="M12 4c5-7 10 3 5 4 5 6-4 8-5 4-4 6-10 0-5-4-7-3 0-10 5-4"/><circle fill="#fcd58a" cx="12" cy="8" r="3"/>',
  gunpowder:
    '<ellipse cx="12" cy="19" rx="8" ry="3" fill="#60422e"/><path fill="#9d6841" d="M5 5h14l1 7-1 7H5l-1-7z"/><path d="M4 8q8 3 16 0M4 16q8 3 16 0" fill="none" stroke="#dac69d" stroke-width="2"/><ellipse cx="12" cy="5" rx="7" ry="3" fill="#d5aa64"/><ellipse cx="12" cy="5" rx="5.4" ry="2" fill="#383940"/><path fill="#ffdb83" d="m12 9 2.5 4-2.5 3-2.5-3z"/>',
  book: '<path fill="#f3d9ac" d="M1 4q6-2 10 2v15q-4-4-10-2zm22 0q-6-2-10 2v15q4-4 10-2z"/><path d="M4 8l4 1m-4 2 4 1m8-3 4-1m-4 4 4-1" stroke="#996338" stroke-width="1.3"/><path fill="#df874d" d="M17 3.9h3v7l-1.5-1.5-1.5 1.5z"/>',
  academy:
    '<path fill="#61ad9f" d="M5 10a7 7 0 0 1 14 0z"/><path fill="#f3d9ac" d="M1 10h22v3H1zM3 14h3v6H3zm7 0h4v6h-4zm8 0h3v6h-3zM1 20h22v2H1z"/><circle fill="#f2bc57" cx="12" cy="2" r="2"/>',
  refinery:
    '<path fill="#94ac70" d="M2 12 12 4l10 8v9H2z"/><path fill="#f3d16a" d="m12 9 4 5-4 5-4-5z"/><path d="M5 8V3h3v3" fill="#d99369"/>',
  trade:
    '<path fill="#ba8b5a" d="M3 9h2v13H3zm16 0h2v13h-2zM3 15h18v6H3z"/><path fill="#e6cda5" d="M4 2h16l3 9H1z"/><path fill="#d97855" d="m4 2-3 9h4l2-9zm6 0-1 9h6l-1-9zm7 0 2 9h4l-3-9z"/>',
  unstaffed:
    '<g fill="currentColor"><circle cx="8" cy="7" r="4.3"/><path d="M1 21v-2a7 6.5 0 0 1 14 0v2zM17 4h4l-.6 10h-2.8z"/><circle cx="19" cy="18.5" r="2.1"/></g>',
  healing: '<path fill="currentColor" d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z"/>',
  healer:
    '<path fill="#f3e5b7" d="M3 9h18v13H3z"/><path fill="#4a9b88" d="M1 10 12 1l11 9zM10 11h4v3h3v3h-3v3h-4v-3H7v-3h3z"/>',
  wall: '<path fill="#bab2a0" d="M2 5h5v4h3V5h4v4h3V5h5v16H2z"/><path stroke="#756957" d="M2 12h20M2 17h20M8 12v5m8-5v5m-4 0v4"/>',
  gate: '<path fill="#b9af97" d="M2 4h5v4h3V4h4v4h3V4h5v17h-6v-6a4 4 0 0 0-8 0v6H2z"/><path stroke="#ac774a" stroke-width="2" d="M10 21v-8m4 8v-8"/>',
  keep: '<path fill="#d0b894" d="M1 4h3v3h2V4h3v6h6V4h3v3h2V4h3v18h-8v-6a3 3 0 0 0-6 0v6H1z"/><path fill="#4aa093" d="M7 6l5-6 5 6z"/><path fill="#ead092" d="M10 6h4v4h-4z"/>',
  sawmill:
    '<path fill="#bc8a50" d="M8 11h8l3 11H5z"/><path fill="#f3ddb0" d="M10 10 1 6l3-4 8 7 5-9 4 3-8 8 10 4-3 4-8-7-5 9-4-3z"/><circle cx="12" cy="11" r="2" fill="#62472f"/>',
  workshop:
    '<path fill="#c98555" d="M1 8 12 2l11 6v3H1z"/><path stroke="#d4b68b" stroke-width="2" d="M5 10v12m14 0V10"/><circle cx="12" cy="17" r="4" fill="none" stroke="#dac683" stroke-width="2"/>',
  forester:
    '<path fill="#b08b58" d="M5 9h3v13H5zm10 3h3v10h-3z"/><path fill="#90b375" d="M6 1 0 10h3l-3 6h13l-3-6h2z"/><path fill="#c2ce78" d="m17 4-6 10h2l-3 4h13l-3-4h3z"/>',
  mine: '<path fill="#99998e" d="M1 21 5 7l7-5 7 5 4 14z"/><path fill="#242920" d="M6 21V10h12v11z"/><path stroke="#d4ab71" stroke-width="2.4" d="M4 10h16M6 10v12m12-12v12"/>',
  repair:
    '<path fill="#d5c9ab" d="M16 2a6 6 0 0 0-5 8L2 19l3 3 9-9a6 6 0 0 0 8-7l-4 4-4-4 4-4z"/><circle cx="5" cy="19" r="1" fill="#617c6a"/>',
  house:
    '<path fill="#d5b278" d="M4 11h16v11H4z"/><path fill="#d6a64c" d="m2 12 10-10 10 10z"/><path fill="#574633" d="M10 15h5v7h-5z"/>',
  store:
    '<path fill="#b58c5b" d="M3 9h18v13H3z"/><path fill="#e2b15a" d="m1 9 11-7 11 7z"/><path fill="#514435" d="M8 13h8v9H8z"/><path stroke="#efd4a2" d="M4 12h3m10 0h3M4 16h3m10 0h3"/>',
  training:
    '<path stroke="#ba8c58" stroke-width="2" d="M5 22V2m15 20V4"/><path fill="#5aaf9a" d="M6 3h12l-3 5 3 4H6z"/><path stroke="#dfc38d" d="m18 5 2-3 2 3"/>',
  bridge:
    '<path fill="none" stroke="#b8905c" stroke-width="3" d="M2 14q10-14 20 0M3 8v12m18-12v12M8 6v12m8-12v12"/><path stroke="#71b8b2" stroke-width="2" d="M1 22h22"/>',
  government:
    '<path fill="#d6b17c" d="M3 14h18v8H3zM6 8h12v6H6zM9 2h6v6H9z"/><path fill="#4c8f82" d="M10 15h4v7h-4z"/>',
  tower:
    '<path fill="#d6b17c" d="m2 7 10-6 10 6z"/><path stroke="#bc915f" stroke-width="2" d="M6 7v16M18 7v16M4 13h16M6 14l12 8M18 14 6 22"/><path stroke="#e1bf83" d="M5 10h14"/>',
  construction:
    '<path fill="#c79a5e" d="m4 21-2-2L14 7l3 3z"/><path fill="#d3cbc0" d="m9 6 5-5 9 9-5 5z"/>',
  wood: '<path fill="#a77849" d="m4 8 12-4 5 4v10l-12 4-5-4z"/><path fill="#d5b17b" d="m4 8 5 4v10l-5-4z"/><path fill="none" stroke="#64472f" d="m9 12 12-4M7 10v9m6-10v9m4-10v9"/>',
  stone:
    '<path fill="#a8aaa4" d="m3 17 3-10 10-3 6 9-5 8H8z"/><path fill="#d7d2be" d="m6 7 10-3-3 10-10 4z"/><path fill="#797d78" d="m13 14 9-1-5 8H8z"/>',
  fountain:
    '<path stroke="#78c5d9" stroke-width="2" d="M5 15Q4 4 12 9Q20 4 19 15M12 9V2"/><path fill="#d3ba90" d="M6 9h12l-4 4v4h8l-3 5H5l-3-5h8v-4z"/>',
  torchbearer:
    '<circle cx="11" cy="7" r="3" fill="#eadabc"/><path fill="#d6c6ab" d="M6 19l2-9h6l6-6v4l-5 5 1 6zM4 20h15v3H4z"/><path fill="#ffb745" d="M17 5l2-5 2 5z"/>',
  track:
    '<path stroke="#b48b69" stroke-width="3" d="M3 4h18M3 12h18M3 20h18"/><path stroke="#d7dbcd" stroke-width="3" d="M7 1v22M17 1v22"/>',
  freight:
    '<path fill="#ecc072" d="M4 3h16v13H4z"/><path fill="#fbe1a6" d="M6 1h12v3H6zM2 17h20v2H2zM5 19h3l-2 4H2zm11 0h3l3 4h-4z"/><path fill="#324549" d="M6 5h12v6H6z"/><path stroke="#ecc072" stroke-width="1.5" d="M12 4v7"/><g fill="#4a3729"><circle cx="7" cy="14" r="1.5"/><circle cx="17" cy="14" r="1.5"/></g>',
  depot:
    '<path fill="#648a62" d="M3 20V4h12v5h5v11z"/><path fill="#f3b659" d="M5 6h7v4H5z"/><g fill="#9b6b46"><circle cx="7" cy="19" r="4"/><circle cx="17" cy="19" r="4"/></g>',
  telegraph:
    '<path stroke="#bc9565" stroke-width="3" d="M12 2v20M3 5h18M5 10h14"/>',
  apartment:
    '<path fill="#be7854" d="M3 3h18v19H3z"/><path stroke="#ffe0a2" stroke-width="3" d="M6 7h4m4 0h4M6 12h4m4 0h4M6 17h4m4 0h4"/>',
  yard: '<path stroke="#e0aa46" stroke-width="3" d="M7 22V2M2 5h20M19 5v10"/>',
  warehouse:
    '<path fill="#a87350" d="M2 22V8l10-6 10 6v14z"/><path fill="#f3ce94" d="M5 11h6v5H5zm8 0h6v5h-6z"/>',
  coal: '<path fill="#343340" stroke="#a49e94" d="M2 18 5 8l8-5 8 6 1 8-7 4H6z"/><path fill="#696873" d="m5 8 8-5 8 6-10 4z"/>',
  factory:
    '<path fill="#cb8356" d="M2 21V10l7-5v5l7-5v6h2V2h4v19z"/><path fill="#344350" d="M5 14h4v4H5zm7 0h4v4h-4z"/>',
  icbm: '<path d="M5 11 15 2h7v7L12 19 5 11Z" fill="#efeacf"/><path fill="#d66042" d="M15 2h7v7ZM5 11l-4 4 6-1 4 4-1 5 4-5Z"/><circle cx="15" cy="9" r="2" fill="#478789"/><path stroke="#eab353" stroke-width="2" d="m3 21 4-4"/>',
  aa: '<path fill="#317683" stroke="#a9ece7" stroke-width="2" d="m12 2 9 4v6q-1 6-9 10-8-4-9-10V6Z"/><path d="m5 13 7-6 7 6-7-2Z" fill="#ffdb88"/>',
  radar:
    '<circle cx="12" cy="12" r="10" stroke="#9dd4c4" fill="#275951"/><circle cx="12" cy="12" r="6" stroke="#81bbaf" fill="none"/><path d="M12 12 13 2a10 10 0 0 1 8 6Z" fill="#acedb5"/><circle cx="7" cy="14" r="1.8" fill="#ffcf79"/>',
  airport:
    '<path fill="#90d5d3" stroke="#f4f3d9" stroke-linejoin="round" d="M12 1q2 0 2 7l9 5v2l-9-2v6l3 2v2l-5-1-5 1v-2l3-2v-6l-9 2v-2l9-5q0-7 2-7Z"/>',
  well: '<path fill="#8fbbbe" stroke="#d4e6d4" d="M12 1C9 6 4 11 4 15a8 8 0 0 0 16 0c0-4-5-9-8-14Z"/><path stroke="#203537" fill="none" stroke-width="2" d="M8 13q-2 5 4 6"/>',
  power:
    '<path fill="#f3bf52" stroke="#fff1bc" d="M14 1 4 14h7l-2 9 11-14h-8z"/>',
  colliery:
    '<path fill="#686668" stroke="#e0b376" stroke-width="2" d="M3 22 8 4h8l5 18M6 11h12M6 17h12"/>',
  sulfur:
    '<path fill="#f3c939" d="M1 17 6 6l4 4 5-8 7 11-2 7H4z"/><path fill="#fff496" d="m6 6 2 9-7 2zm9-4-1 13-4-5z"/><path fill="#b68e2b" d="m8 15 6 0 8-2-2 7H4z"/>',
  iron: '<path fill="#788682" d="m3 14 4-8h11l4 8-3 6H5z"/><path fill="#bac6bb" d="m7 6 11 0 2 7H5z"/><path fill="#485b58" d="M5 13h14l3 1-3 6H5z"/>',
  stable:
    '<path fill="#b28a5d" d="M3 9h18v13H3z"/><path fill="#d5b985" d="m1 9 11-7 11 7z"/><path fill="#4a4935" d="M7 22V12l4-3 6 4-2 3-3-1v7z"/>',
  bronze:
    '<path fill="#bc7d3e" d="m3 14 4-8h11l4 8-3 6H5z"/><path fill="#e2b86b" d="m7 6 11 0 2 7H5z"/><path fill="#875a32" d="m5 13 14 0 3 1-3 6H5z"/><path fill="none" stroke="#f1cd83" d="M8 9h8"/>',
  population:
    '<g fill="#d8c49b"><circle cx="9" cy="7" r="3"/><path d="M3 20v-6a6 6 0 0 1 12 0v6z"/></g><g fill="#7fb7a5"><circle cx="18" cy="8" r="2.5"/><path d="M16 12a5 5 0 0 1 7 5v3h-7z"/></g>',
  housing:
    '<path fill="#d7ba84" d="M4 10h16v12H4z"/><path fill="#bc8150" d="m2 11 10-9 10 9z"/><path fill="#534b35" d="M10 15h5v7h-5z"/><path fill="#eee0bf" d="M6 13h3v3H6z"/>',
  idle: '<circle cx="12" cy="12" r="9" fill="none" stroke="#d5bd85" stroke-width="2"/><path d="M12 6v7l4 2" fill="none" stroke="#d5bd85" stroke-width="2" stroke-linecap="round"/>',
};
export function hudIcon(kind: string) {
  return `<svg class="hud-icon icon-${kind}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${shapes[kind] || ""}</svg>`;
}
export function buildingIcon(kind: number) {
  return hudIcon(kind === 0 ? "house" : kind === 1 ? "store" : buildIds[kind]);
}
export function decorateHUD() {
  const secondary = document.getElementById("building-secondary")!;
  document
    .getElementById("building-details")!
    .insertBefore(document.getElementById("training-panel")!, secondary);
  secondary.append(
    document.querySelector(".rally-controls")!,
    document.getElementById("building-storage")!,
    document.getElementById("building-focus")!,
  );
  for (const kind of [
    "wood",
    "stone",
    "bronze",
    "iron",
    "coal",
    "sulfur",
    "gunpowder",
    "metal",
    "population",
    "housing",
    "idle",
  ]) {
    for (const id of [
      `info-${kind}`,
      `cycle-${kind}`,
      `dev-${kind}`,
      kind === "housing" ? "housing-summary" : "",
    ]) {
      const el = document.getElementById(id);
      if (el) el.insertAdjacentHTML("afterbegin", hudIcon(kind));
    }
    const stock = document.getElementById(`building-stored-${kind}`);
    stock?.insertAdjacentHTML("beforebegin", hudIcon(kind));
  }
  const dock = document.querySelector(".hud")!;
  dock.prepend(document.getElementById("guide")!);
  for (const [id, icon] of [
    ["task-build", "construction"],
    ["task-repair", ""],
    ["task-wood", ""],
    ["task-stone", "stone"],
    ["task-bronze", "bronze"],
    ["task-iron", "iron"],
    ["task-coal", "coal"],
    ["task-sulfur", "sulfur"],
  ]) {
    const button = document.getElementById(id)!;
    if (icon) button.insertAdjacentHTML("afterbegin", hudIcon(icon));
    button.insertAdjacentHTML(
      "beforeend",
      `<strong class="task-count" id="${id}-count" aria-label="0 workers assigned">0</strong>`,
    );
  }
  const buildings = document.querySelector(".building-buttons")!;
  for (const [group, kinds] of [
    ["Settlement", [0, 1, 3, 4, 9, 15, 24, 25]],
    ["Economy", [7, 8, 14, 17, 18, 16, 22, 26, 27, 33]],
    ["Energy", [23, 37, 32]],
    ["Railway", [28, 29]],
    ["Army", [2, 6, 12, 13, 34, 35]],
    ["Fortifications", [10, 11, 5, 36]],
    ["Decorations", [19, 20, 21, 30, 31]],
  ] as const) {
    const heading = document.createElement("span");
    heading.className = "build-group";
    heading.dataset.group = kinds.join(",");
    heading.textContent = group;
    buildings.append(heading);
    for (const kind of kinds) {
      const id = buildIds[kind],
        { wood, stone } = BUILDINGS[kind];
      const button = document.getElementById("build-" + id)!;
      button.querySelector(".building-icon")?.remove();
      button.insertAdjacentHTML("afterbegin", buildingIcon(kind));
      button.querySelector("small")!.innerHTML = [
        ["wood", wood],
        ["stone", stone],
        ["bronze", kind === 20 ? STATUE_BRONZE : 0],
      ]
        .filter(([, n]) => n)
        .map(([k, n]) => `<span>${hudIcon(String(k))}${n}</span>`)
        .join("");
      button
        .querySelector("small")!
        .setAttribute("aria-label", buildPrice(kind));
      button.title = BUILDINGS[kind].description;
      buildings.append(button);
    }
  }
}
