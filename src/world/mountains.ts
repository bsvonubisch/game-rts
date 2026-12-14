// The same rugged contour drives elevation, movement and the miniature map.
export type Range = { x: number; z: number; w: number; h: number };
export function spur(a: number, b: Range) {
  // Reflect each western ridge and fold central ranges around the midline.
  // The terrain, navigation mask and previews all use this contour.
  if (b.x < 0 || (b.x === 0 && Math.cos(a) < 0)) a = Math.PI - a;
  const k = b.h * 0.73 + b.z * 0.13;
  return (
    0.93 +
    0.095 * Math.sin(3 * a + k) +
    0.064 * Math.cos(5 * a - 0.7 * k) +
    0.042 * Math.sin(9 * a + k)
  );
}
export function flank(b: Range, x: number, z: number) {
  const u = (x - b.x) / b.w,
    v = (z - b.z) / b.h;
  return (Math.hypot(u, v) - spur(Math.atan2(v, u), b)) * Math.min(b.w, b.h);
}
export function elevation(b: Range, x: number, z: number) {
  const d = -flank(b, x, z);
  if (d <= 0) return 0;
  // Stagger the peaks along a tilted spine and carve angular gullies into it.
  const along = z - b.z,
    across = x - b.x;
  const spine =
    across +
    0.16 * along +
    2.4 * Math.sin(z * 0.29) +
    0.85 * Math.cos(x * 0.4 + z * 0.51);
  const crest =
    1 -
    0.27 * Math.abs(Math.sin(z * 0.23 + x * 0.08)) -
    0.14 * Math.abs(Math.cos(x * 0.36 - z * 0.16));
  const size = Math.min(b.w, b.h);
  const bulk = Math.max(0, 1 - Math.abs(spine) / size);
  const shelf = Math.min(1, d / 4);
  // Small folded ridgelines break up the sides without changing the pass.
  const ledges =
    1.3 * Math.abs(Math.sin(x * 0.43 + z * 0.28 + Math.sin(z * 0.63))) +
    0.64 * Math.abs(Math.cos(z * 0.93 - x * 0.42 + Math.sin(x * 0.5)));
  return shelf * (d * crest + bulk * 3.5 + 2.45 - ledges);
}
export function mountainHeight(ranges: Range[], x: number, z: number) {
  for (const b of ranges) {
    if (Math.abs(x - b.x) < b.w * 1.17 && Math.abs(z - b.z) < b.h * 1.17)
      return elevation(b, x, z);
  }
  return 0;
}
// Bake the rock layers into the terrain once. Both zoom levels use this atlas.
export function paintMountains(
  ctx: CanvasRenderingContext2D,
  ranges: Range[],
  scale: number,
  pixel: (n: number) => number,
) {
  for (const b of ranges) {
    const l = Math.floor(pixel(b.x - b.w * 1.18)),
      top = Math.floor(pixel(b.z - b.h * 1.18));
    const w = Math.ceil(b.w * 2.36 * scale),
      h = Math.ceil(b.h * 2.36 * scale);
    const tile = ctx.getImageData(l, top, w, h);
    const relief = new Float32Array(w * h);
    for (let i = 0; i < relief.length; i++) {
      const px = l + (i % w),
        pz = top + Math.floor(i / w);
      relief[i] = elevation(
        b,
        (px - pixel(0)) / scale,
        (pz - pixel(0)) / scale,
      );
    }
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const x = (col + l - pixel(0)) / scale,
          z = (row + top - pixel(0)) / scale;
        const at = row * w + col,
          y = relief[at];
        if (!y) continue;
        const v =
          Math.sin(x * 0.72 + z) +
          0.45 * Math.sin(x * 3 - z * 1.6) +
          0.25 * Math.cos(z * 5 + x * 2.3);
        // Exposed cliffs shed snow. Lighting the same relief as the ground
        // mesh keeps the creases visible at the tactical zoom level.
        const dx = (relief[at + 1] - relief[at - 1]) * scale * 0.5,
          dz = (relief[at + w] - relief[at - w]) * scale * 0.5;
        const slope = Math.hypot(dx, dz);
        const frost = y + v * 1.06 - Math.max(0, slope - 1.25) * 1.6;
        const rgb =
          frost > 10.7
            ? [234, 231, 211]
            : frost > 8.8
              ? [187, 178, 151]
              : frost > 6
                ? [141, 132, 117]
                : frost > 2.7
                  ? [107, 100, 87]
                  : [105, 119, 70];
        const shadow =
          (33 * (0.6 * dz - 0.8 * dx)) / (1 + slope) +
          6 * v +
          5 * Math.cos(y * 3 + x * 0.35) +
          4 * Math.sin(at * 53.79);
        const a = Math.min(1, y * 0.85);
        for (let j = 0; j < 3; j++) {
          const i = 4 * (row * w + col) + j;
          tile.data[i] += a * (rgb[j] + shadow - tile.data[i]);
        }
      }
    ctx.putImageData(tile, l, top);
  }
}
