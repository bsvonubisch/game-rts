import { coverage, type Zone } from "../game/influence";

// Distances include completed sites outside the ring to help with relocation.
export function showCoverage(
  el: HTMLElement,
  zones: Zone[],
  buildings: Float32Array,
  x: number,
  z: number,
  trainState: number,
) {
  if (el.childElementCount !== zones.length) {
    el.replaceChildren(...zones.map(() => document.createElement("div")));
  }
  zones.forEach((zone, i) => {
    const row = el.children[i] as HTMLElement;
    const { ids, nearest } = coverage(zone, buildings, x, z);
    const distance = isFinite(nearest)
      ? Math.ceil(nearest * 10) / 10 + " / " + zone.radius
      : "";
    // Active lines do not require both services at both ends.
    let detail = distance
      ? distance + " · Out of range"
      : "None within " + zone.radius;
    if (ids.length) detail = ids.length + " in range · " + distance;
    else if (zone.label === "Pickup" && trainState === 13)
      detail = "At the other depot";
    else if (zone.label === "Storage" && trainState >= 9 && trainState <= 12)
      detail = "At the receiving depot";
    const text = zone.label + " · " + detail;
    if (row.textContent !== text) {
      row.style.setProperty("--zone", zone.color);
      row.textContent = text;
    }
  });
}
