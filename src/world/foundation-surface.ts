import { HALF_MAP } from "./map-size";
import type { BuildingSite } from "./building-ground";

export const FOUNDATION_STYLES = [
  "Packed earth",
  "Compacted clay",
  "Gravel and stone",
  "Sand and limestone",
  "Terracotta gravel",
  "Brick dust and cinders",
  "Cast concrete",
] as const;
const randomFrom = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
};

// Yard surfaces sit between the grass and the street network. There is no
// tiled perimeter or extra geometry. Irregular edges stay outside the footprint.
export class FoundationSurface {
  private patterns = FOUNDATION_STYLES.map((_, age) => this.pattern(age));
  private pattern(age: number) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 128;
    const c = tile.getContext("2d")!,
      random = randomFrom(1931 + age);
    c.fillStyle = [
      "#987653",
      "#ad8b68",
      "#9c9782",
      "#aa8969",
      "#b78d70",
      "#a6765e",
      "#b8b6a9",
    ][age];
    c.fillRect(0, 0, 128, 128);
    // Broad hand-pressed soil variation, with denser aggregate in later ages.
    for (let i = 0; i < 80; i++) {
      c.fillStyle = i % 2 ? "#e5c49418" : "#65563f12";
      c.beginPath();
      c.ellipse(
        random() * 128,
        random() * 128,
        3 + random() * 11,
        2 + random() * 5,
        random() * 3,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    for (let i = 0; i < 2000; i++) {
      c.fillStyle = i % 2 ? "#eddbad28" : "#65503a20";
      c.fillRect(
        random() * 128,
        random() * 128,
        0.5 + random(),
        0.5 + random(),
      );
    }
    for (let i = 0; i < [90, 170, 420, 340, 465, 560, 95][age]; i++) {
      const x = random() * 128,
        y = random() * 128,
        r = 0.5 + random() * (age === 2 ? 2 : 1.2);
      c.fillStyle = ["#c6ad85", "#927858", "#b3af9a", "#827d6a"][(i + age) % 4];
      c.globalAlpha = age === 2 ? 0.65 : 0.45;
      c.beginPath();
      c.ellipse(x, y, r, r * 0.65, random() * 3, 0, Math.PI * 2);
      c.fill();
    }
    // A few uneven stone fragments in the Iron yard, never a paving grid.
    if (age === 2)
      for (let i = 0; i < 20; i++) {
        const x = random() * 128,
          y = random() * 128,
          r = 2 + random() * 2.2;
        c.globalAlpha = 0.6;
        c.fillStyle = i % 2 ? "#bcb8a4" : "#8d8c79";
        c.beginPath();
        c.moveTo(x - r, y - r * 0.4);
        c.lineTo(x - r * 0.3, y - r * 0.8);
        c.lineTo(x + r, y - r * 0.3);
        c.lineTo(x + r * 0.7, y + r * 0.6);
        c.lineTo(x - r * 0.5, y + r * 0.7);
        c.closePath();
        c.fill();
      }
    c.globalAlpha = 1;
    return tile;
  }
  paint(
    c: CanvasRenderingContext2D,
    sites: readonly BuildingSite[],
    age: number,
    scale: number,
  ) {
    const pattern = c.createPattern(this.patterns[age], "repeat")!;
    pattern.setTransform(new DOMMatrix().scale(1 / scale));
    for (const site of sites) {
      const random = randomFrom(Math.round(site.x * 97 + site.z * 317) + 725),
        h = site.half,
        w = site.halfWidth ?? h;
      c.save();
      c.globalAlpha = 1;
      c.translate((site.x + HALF_MAP) * scale, (site.z + HALF_MAP) * scale);
      c.rotate(-site.rotation);
      c.scale(scale, scale);
      c.beginPath();
      // Ragged soil shoulders remain fully opaque across every buildable tile.
      // Small variations are stable as roads repaint and ages advance.
      for (let side = 0; side < 4; side++)
        for (let step = 0; step <= 8; step++) {
          const aHalf = side % 2 ? h : w,
            bHalf = side % 2 ? w : h,
            along = -aHalf - 0.15 + ((aHalf * 2 + 0.3) * step) / 8,
            across = -bHalf - 0.2 - random() * 0.22;
          const a = (side * Math.PI) / 2,
            x = along * Math.cos(a) - across * Math.sin(a),
            z = along * Math.sin(a) + across * Math.cos(a);
          if (side === 0 && step === 0) c.moveTo(x, z);
          else c.lineTo(x, z);
        }
      c.closePath();
      c.fillStyle = pattern;
      c.fill();
      c.restore();
    }
  }
}
