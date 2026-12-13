import type { Battlefield } from "./battlefields";

// Trace the same shoreline on the terrain atlas, minimap and map picker.
export function traceWater(
  ctx: CanvasRenderingContext2D,
  field: Battlefield,
  px: (x: number) => number,
  pz: (z: number) => number,
  margin = 0,
) {
  ctx.beginPath();
  if (!field.hasWater) return;
  const steps = Math.ceil((field.max - field.min) / (margin ? 0.4 : 1));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= steps; i++) {
      const along =
        field.min +
        (field.max - field.min) * (side < 0 ? i / steps : 1 - i / steps);
      const edge =
        field.width(along) +
        margin +
        (margin
          ? 0.13 * Math.sin(along * 1.6) + 0.11 * Math.sin(along * 3.1 + side)
          : 0);
      const p = field.point(field.center(along) + side * edge, along);
      ctx.lineTo(px(p.x), pz(p.z));
    }
  }
  ctx.closePath();
}
