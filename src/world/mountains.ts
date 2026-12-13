// The same rugged contour drives elevation, movement and the miniature map.
export type Range = { x: number; z: number; w: number; h: number };
export function spur(a: number, b: Range) {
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
    0.18 * Math.abs(Math.sin(z * 0.23 + x * 0.08)) -
    0.1 * Math.abs(Math.cos(x * 0.36 - z * 0.16));
  const size = Math.min(b.w, b.h);
  const bulk = Math.max(0, 1 - Math.abs(spine) / size);
  const shelf = Math.min(1, d / 4);
  return (
    shelf * (d * 0.94 * crest + bulk * 3.1 + 1.6) +
    0.27 * Math.sin(d * 1.7) * shelf
  );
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
    for (let row = 0; row < h; row++)
      for (let col = 0; col < w; col++) {
        const x = (col + l - pixel(0)) / scale,
          z = (row + top - pixel(0)) / scale;
        const y = elevation(b, x, z);
        if (!y) continue;
        const v =
          Math.sin(x * 0.72 + z) +
          0.45 * Math.sin(x * 3 - z * 1.6) +
          0.18 * Math.cos(z * 5);
        const frost = y + v * 1.22;
        const rgb =
          frost > 12
            ? [234, 231, 211]
            : frost > 9.6
              ? [187, 178, 151]
              : frost > 6
                ? [136, 129, 114]
                : frost > 2.7
                  ? [114, 105, 90]
                  : [105, 119, 70];
        const shadow =
          7 * v + 6 * Math.cos(3 * y + x * 0.35) + 4 * Math.sin(z * 12 + x * 9);
        const a = Math.min(1, y * 0.85);
        for (let j = 0; j < 3; j++) {
          const i = 4 * (row * w + col) + j;
          tile.data[i] += a * (rgb[j] + shadow - tile.data[i]);
        }
      }
    ctx.putImageData(tile, l, top);
  }
}
