// Standalone visual comparison. Never imported by the game or its worker.
import { hudIcon } from "./ui/hud-icons";
const concepts = {
  a: [
    "Foundry",
    "A single command deck with bronze trim. Orders stay in one place and the sides remain clear.",
  ],
  b: [
    "Almanac",
    "A light paper ledger with clay portraits. The selection and its actions share the right edge.",
  ],
  c: [
    "Signal",
    "A compact map and status strip. A command wheel opens by the selection when you need it.",
  ],
} as const;
type Style = keyof typeof concepts;
import { symbol } from "./ui/foundry-icons";
const face = (i: number) =>
  `<img alt="" src="../portraits/age-2-unit-${i}.png"/>`;
const supplies = [
  ["wood", "Wood", "1,240"],
  ["stone", "Stone", "860"],
  ["bronze", "Bronze", "315"],
  ["iron", "Iron", "480"],
  ["housing", "Housing", "78 / 96"],
];
const jobs = [
  ["build", "Build"],
  ["wood", "Cut wood"],
  ["ore", "Mine"],
  ["repair", "Repair"],
  ["stop", "Stop"],
];
const frame = document.getElementById("frame")!;
function render() {
  const style: Style =
    location.hash === "#b" ? "b" : location.hash === "#c" ? "c" : "a";
  const [name, caption] = concepts[style];
  document.querySelector("h1")!.textContent = name;
  document.querySelector("p")!.textContent = caption;
  for (const a of Array.from(document.querySelectorAll("nav a")))
    a.setAttribute(
      "aria-current",
      String(a.getAttribute("href") === "#" + style),
    );
  frame.className = style;
  frame.innerHTML = `
    <div class="age"><div class="crest">${symbol("dawn")}</div><div><small>First Dawn</small><strong>Iron Age</strong></div><b>III</b></div>
    <div class="supplies">${supplies.map(([icon, label, count]) => `<div>${hudIcon(icon)}<div><small>${label}</small><strong>${count}</strong></div></div>`).join("")}</div>
    <div class="tools"><div>${symbol("people")}32${symbol("down")}</div><div class="idle">${symbol("clock")}3 <span>idle</span></div>${symbol("pause")}${symbol("menu")}</div>
    <div class="map"><img src="iron-minimap.png" alt=""/><div><span>Splitwater</span><em>N ↑</em></div></div>
    <div class="pin"><i></i></div>
    <div class="hud">
      <div class="profile"><div class="face">${face(1)}</div><div class="stats"><small>Ironhold &nbsp;·&nbsp; Civilian</small><h2>Worker</h2><div class="health"><i></i>60 / 60</div><div class="activity">${symbol("clock")} Awaiting orders</div></div></div>
      <div class="command"><h3>Assign work</h3><div class="jobs">${jobs.map(([id, text], i) => `<div class="job j${i}">${symbol(id)}<span>${text}</span></div>`).join("")}</div></div>
    </div>
    <div class="groups">${[3, 2, 1].map((id, i) => `<div class="g g${i}">${face(id)}<b>${i + 1}</b><span>${[8, 4, 6][i]}</span></div>`).join("")}<div class="add">+</div></div>
    <div class="log">${hudIcon("house")}<div><small>Just now</small>House completed</div></div>
    <div class="bottom"><span>60 FPS</span><b>Developer tools &nbsp;⌃</b></div>
    <div class="cursor"><svg viewBox="0 0 24 30" width="21"><path d="M2 2 21 17l-9 1-5 8z" fill="#ffffec" stroke="#1b2425" stroke-width="2"/></svg></div>
  `;
}
function fit() {
  frame.style.transform =
    "scale(" + frame.parentElement!.clientWidth / 1600 + ")";
}
addEventListener("resize", fit);
addEventListener("hashchange", render);
window.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  location.hash = ["a", "b", "c"][
    (3 +
      ["a", "b", "c"].indexOf(frame.className) +
      (event.key === "ArrowLeft" ? -1 : 1)) %
      3
  ];
});
render();
fit();
