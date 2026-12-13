import { spur } from "./mountains";
import type { Battlefield } from "./battlefields";
import { HALF_MAP } from "./map-size";

// Opposite winding cuts the island out of the surrounding sea. The channel
// winds with the sea so its two mouths stay filled where the paths overlap.
export function traceWater(
  ctx: CanvasRenderingContext2D,
  field: Battlefield,
  px: (x: number) => number,
  pz: (z: number) => number,
  margin = 0,
) {
  ctx.beginPath();
  const corner = HALF_MAP + 1;
  ctx.rect(
    px(-corner),
    pz(-corner),
    px(corner) - px(-corner),
    pz(corner) - pz(-corner),
  );
  const steps = margin ? 1536 : 384;
  for (let i = steps; i >= 0; i--) {
    const p = field.shore(i / steps, margin);
    if (i === steps) ctx.moveTo(px(p.x), pz(p.z));
    else ctx.lineTo(px(p.x), pz(p.z));
  }
  ctx.closePath();
  if (field.kind === "plains") return;
  for (const side of [1, -1]) {
    for (let i = 0; i <= steps; i++) {
      const z =
        field.min +
        (field.max - field.min) * (side === 1 ? i / steps : 1 - i / steps);
      const x = field.center(z) + side * (field.width(z) + margin);
      if (i === 0 && side === 1) ctx.moveTo(px(x), pz(z));
      else ctx.lineTo(px(x), pz(z));
    }
  }
  ctx.closePath();
}

export function sampleBank(
  field: Battlefield,
  along: number,
  side: number,
  inset: number,
) {
  if (field.kind === "plains" || along < 0.65)
    return field.shore(field.kind === "plains" ? along : along / 0.65, inset);
  const z = field.min + ((along - 0.65) / 0.35) * (field.max - field.min);
  return { x: field.center(z) + side * (field.width(z) + inset), z };
}

export function traceRidges(
  ctx: CanvasRenderingContext2D,
  field: Battlefield,
  px: (x: number) => number,
  pz: (z: number) => number,
) {
  ctx.beginPath();
  for (const b of field.ridges) {
    for (let i = 0; i < 64; i++) {
      const a = (i * Math.PI) / 32,
        r = spur(a, b);
      const x = px(b.x + b.w * r * Math.cos(a)),
        z = pz(b.z + b.h * r * Math.sin(a));
      if (i) ctx.lineTo(x, z);
      else ctx.moveTo(x, z);
    }
    ctx.closePath();
  }
}
