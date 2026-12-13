// The canvas fills the viewport. The top and bottom bars cover two of its
// edges, so listen across the window but ignore controls and captured drags.
export function trackEdgePan(canvas: () => HTMLCanvasElement) {
  const guide = document.getElementById("guide");
  const modal = document.querySelector<HTMLDialogElement>("#layout-confirm");
  const pan = { right: 0, forward: 0 };
  const clear = () => {
    pan.right = pan.forward = 0;
  };
  const band = 16;
  const strength = (distance: number) =>
    Math.min(1, Math.max(0, (band - distance) / 12));
  window.addEventListener(
    "pointermove",
    (event) => {
      const { clientX: x, clientY: y, target } = event;
      clear();
      if (
        event.pointerType !== "mouse" ||
        event.buttons ||
        !event.isPrimary ||
        x < 0 ||
        y < 0 ||
        x >= innerWidth ||
        y >= innerHeight
      )
        return;
      const dx = strength(innerWidth - 1 - x) - strength(x);
      const dy = strength(y) - strength(innerHeight - 1 - y);
      if (
        !(dx || dy) ||
        modal?.open ||
        (guide && !guide.classList.contains("hidden"))
      )
        return;
      if (
        target !== canvas() &&
        !(
          target instanceof Element &&
          target.closest(".topbar, .dev-bar") &&
          !target.closest(
            "button, select, input, label, a, [role=button], .toolbar-menu",
          )
        )
      )
        return;
      pan.right = dx;
      pan.forward = dy;
    },
    true,
  );
  window.addEventListener("pointerdown", clear, true);
  window.addEventListener("pointercancel", clear, true);
  document.documentElement.addEventListener("pointerleave", clear);
  window.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) clear();
  });
  window.addEventListener("blur", clear);
  window.addEventListener("resize", clear);
  document.addEventListener("visibilitychange", clear);
  return pan;
}
