const ages = [
  [
    "stone",
    "I",
    "Stone",
    "Timber Village",
    "Follow the woodcutters home and see where the next trees are going to grow.",
    "Thatched huts and timber lodges beside a busy path",
  ],
  [
    "bronze",
    "II",
    "Bronze",
    "Copper Crossing",
    "Follow the bronze miners back to town, then choose your first project at the Academy.",
    "A road through sunbaked brick courtyards near the river",
  ],
  [
    "iron",
    "III",
    "Iron",
    "Ironhold",
    "Trace an ore delivery through the gates of a walled town.",
    "A stone gate and tiled roofs by a river crossing",
  ],
  [
    "medieval",
    "IV",
    "Medieval",
    "Millhaven",
    "Find the sawmill and see which foresters work faster around it.",
    "A hillside of workshops and gabled cottages",
  ],
  [
    "gunpowder",
    "V",
    "Gunpowder",
    "Foundry Town",
    "Trade for missing supplies and turn iron into metal to fund the next age.",
    "A busy lane between painted townhouses and a foundry",
  ],
  [
    "industrial",
    "VI",
    "Industrial",
    "Steam Junction",
    "Follow both freight lines and find the outlying mines served by tractors.",
    "Brick workshops and a steam train on the valley railway",
  ],
  [
    "rail",
    "VII",
    "Modern",
    "Rail City",
    "Follow a train through the industrial district and see how electricity keeps the city moving.",
    "Aerial view of electric rail, paved streets and the skyline of Rail City",
  ],
];
const $ = (selector) => document.querySelector(selector);
const nav = $("nav");
const thumbs = ages.map(([id, n, era]) => {
  const a = document.createElement("a");
  a.href = "#" + id;
  a.innerHTML =
    '<img alt="" src="age-' +
    id +
    '.jpg"/><span><b>' +
    n +
    "</b> " +
    era +
    "</span>";
  nav.append(a);
  return a;
});
let index;
function show() {
  index = Math.max(
    0,
    ages.findIndex(([id]) => "#" + id === location.hash),
  );
  const [id, n, era, name, copy, alt] = ages[index];
  document.title = name + " · First Dawn";
  $("#scene").src = "age-" + id + ".jpg";
  $("#scene").alt = alt;
  $("#age").textContent = n + " · " + era + " Age";
  $("h2").textContent = name;
  $("#description").textContent = copy;
  $("#play").href = "../?map=river&seed=17&raids=off&demo=" + id;
  thumbs.forEach((a, i) => a.setAttribute("aria-current", String(i === index)));
  if (nav.scrollWidth > nav.clientWidth)
    nav.scrollLeft =
      thumbs[index].offsetLeft -
      (nav.clientWidth - thumbs[index].clientWidth) / 2;
}
function change(step) {
  location.hash = ages[(index + step + ages.length) % ages.length][0];
}
$("#prev").onclick = () => change(-1);
$("#next").onclick = () => change(1);
window.addEventListener("hashchange", show);
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    change(e.key === "ArrowLeft" ? -1 : 1);
  }
});
let start;
$("#scene").addEventListener("touchstart", (e) => (start = e.touches[0]), {
  passive: true,
});
$("#scene").addEventListener("touchend", (e) => {
  if (!start) return;
  const end = e.changedTouches[0],
    dx = end.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(46, Math.abs(end.clientY - start.clientY)))
    change(dx < 0 ? 1 : -1);
  start = undefined;
});
show();
