// The title is the drag handle. The map surface always controls the camera.
type Position = { x: number; y: number };
const key = "first-dawn.minimap.v1";

function savedPosition(): Position | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return p;
  } catch {
    // Storage is optional.
  }
  return null;
}

export function setupMinimapDrag() {
  const panel = document.querySelector<HTMLElement>(".minimap-panel")!;
  const handle = document.getElementById("minimap-handle")!;
  const dock = document.querySelector<HTMLElement>(".hud")!;
  const top = document.querySelector<HTMLElement>(".topbar")!;
  const bottom = document.querySelector<HTMLElement>(".dev-bar")!;
  const feed = document.getElementById("loss-feed")!;
  let preferred = savedPosition();
  let grab: (Position & { id: number }) | null = null;

  // A minimap parked in the lower left must stay clickable during a raid.
  function fitLossFeed() {
    if (feed.hidden) return;
    const map = panel.getBoundingClientRect();
    const overlap =
      map.left < feed.offsetWidth + 34 &&
      map.bottom > innerHeight - 70 - feed.offsetHeight;
    const above =
      map.top > top.getBoundingClientRect().bottom + feed.offsetHeight + 20;
    feed.style.left = overlap && !above ? map.right + 10 + "px" : "";
    feed.style.bottom =
      overlap && above ? innerHeight - map.top + 10 + "px" : "";
  }
  new ResizeObserver(fitLossFeed).observe(feed);

  function place(p: Position) {
    const right =
      dock.classList.contains("unit-deck") ||
      getComputedStyle(dock).pointerEvents === "none"
        ? innerWidth
        : dock.getBoundingClientRect().left;
    const minY = top.getBoundingClientRect().bottom + 8;
    const edge =
      dock.classList.contains("unit-deck") &&
      p.x + panel.offsetWidth > dock.getBoundingClientRect().left
        ? dock
        : bottom;
    const maxY = edge.getBoundingClientRect().top - panel.offsetHeight - 8;
    const x = Math.max(8, Math.min(p.x, right - panel.offsetWidth - 8));
    const y = Math.max(minY, Math.min(p.y, maxY));
    panel.style.left = x + "px";
    panel.style.top = y + "px";
    fitLossFeed();
    return { x, y };
  }
  function fit() {
    if (preferred) place(preferred);
    else fitLossFeed();
  }
  function save(p: Position | null) {
    preferred = p;
    try {
      if (p) localStorage.setItem(key, JSON.stringify(p));
      else localStorage.removeItem(key);
    } catch {
      // The panel still moves in private windows.
    }
  }
  function reset() {
    panel.style.left = panel.style.top = "";
    fitLossFeed();
    save(null);
  }
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || grab) return;
    e.preventDefault();
    const rect = panel.getBoundingClientRect();
    grab = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      id: e.pointerId,
    };
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (grab?.id !== e.pointerId) return;
    place({ x: e.clientX - grab.x, y: e.clientY - grab.y });
  });
  handle.addEventListener("pointerup", (e) => {
    if (grab?.id !== e.pointerId) return;
    save(place({ x: e.clientX - grab.x, y: e.clientY - grab.y }));
    grab = null;
  });
  handle.addEventListener("lostpointercapture", () => {
    if (!grab) return;
    grab = null;
    if (preferred) fit();
    else reset();
  });
  handle.addEventListener("dblclick", reset);
  handle.addEventListener("keydown", (e) => {
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (!dx && !dy && e.key !== "Home") return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Home") reset();
    else
      save(
        place({ x: panel.offsetLeft + dx * 16, y: panel.offsetTop + dy * 16 }),
      );
  });

  // Keep the preferred drop point when the selection dock temporarily opens.
  const observer = new MutationObserver(fit);
  for (const section of Array.from(dock.children))
    observer.observe(section, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", fit);
  fit();
}
