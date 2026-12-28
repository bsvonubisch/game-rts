type Rect = { left: number; top: number; right: number; bottom: number };
type Point = { x: number; y: number; z: number };
const intersects = (a: Rect, b: Rect) =>
  a.left < b.right + 6 &&
  a.right > b.left - 6 &&
  a.top < b.bottom + 6 &&
  a.bottom > b.top - 6;

/** Shared screen-space policy for world labels and hover tips. Panels own their
 * screen area. World anchors are hidden there, while cursor tips move beside it. */
export class OverlayLayout {
  private blockers: Rect[] = [];
  private right = innerWidth - 12;
  private sizes = new WeakMap<
    HTMLElement,
    { key: string; width: number; height: number }
  >();
  private measured = false;
  // A camera looking away from town often has no labels in view. Defer
  // measuring the HUD until a visible label actually needs clearance.
  beginFrame() {
    this.measured = false;
  }
  private measure() {
    this.measured = true;
    this.blockers.length = 0;
    this.right = innerWidth - 12;
    const dock = document.querySelector<HTMLElement>(".hud");
    if (dock && getComputedStyle(dock).pointerEvents !== "none") {
      const rect = dock.getBoundingClientRect();
      this.blockers.push(rect);
      if (!dock.classList.contains("unit-deck")) this.right = rect.left - 10;
    }
    for (const selector of [
      ".topbar",
      "#grid-panel:popover-open",
      ".order-book:popover-open",
      ".dev-bar",
      "#group-dock:not([hidden])",
      ".minimap-panel",
      "#economy-info",
      "#sound-panel",
      "#toast.visible",
      "#attack-notice:not([hidden])",
      "#loss-feed:not([hidden])",
    ]) {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el || el.hidden) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height) this.blockers.push(rect);
    }
  }
  world(el: HTMLElement, p: Point, eligible = true) {
    if (
      !eligible ||
      p.z < 0 ||
      p.z > 1 ||
      p.x < 8 ||
      p.x > innerWidth - 8 ||
      p.y < 96 ||
      p.y > innerHeight - 52
    ) {
      if (!el.hidden) el.hidden = true;
      return;
    }
    if (!this.measured) this.measure();
    const key =
      innerWidth +
      ":" +
      innerHeight +
      ":" +
      el.className +
      ":" +
      el.textContent;
    let size = this.sizes.get(el);
    if (!size || size.key !== key) {
      el.hidden = false;
      size = { key, width: el.offsetWidth, height: el.offsetHeight };
      this.sizes.set(el, size);
    }
    const rect = {
      left: p.x - size.width / 2,
      right: p.x + size.width / 2,
      top: p.y - size.height,
      bottom: p.y,
    };
    const hidden =
      rect.left < 8 ||
      rect.right > innerWidth - 8 ||
      rect.top < 96 ||
      this.blockers.some((b) => intersects(rect, b));
    if (el.hidden !== hidden) el.hidden = hidden;
    if (hidden) return;
    el.style.left = el.style.top = "0px";
    el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
  }
  tooltip(el: HTMLElement, x: number, y: number) {
    this.measure();
    if (
      this.blockers.some(
        (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
      )
    ) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.style.maxWidth = Math.max(80, Math.min(320, this.right - 24)) + "px";
    const width = el.offsetWidth,
      height = el.offsetHeight;
    const clampX = (v: number) => Math.max(12, Math.min(v, this.right - width));
    const clampY = (v: number) =>
      Math.max(100, Math.min(v, innerHeight - height - 60));
    for (const [left, top] of [
      [x + 15, y + 18],
      [x - width - 15, y + 18],
      [x + 15, y - height - 15],
      [x - width - 15, y - height - 15],
    ]) {
      const px = clampX(left),
        py = clampY(top),
        rect = { left: px, top: py, right: px + width, bottom: py + height };
      if (this.blockers.some((b) => intersects(rect, b))) continue;
      el.style.left = px + "px";
      el.style.top = py + "px";
      return;
    }
    el.hidden = true;
  }
}
