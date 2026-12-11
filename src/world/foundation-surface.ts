import type { BuildingSite } from "./building-ground";

export const FOUNDATION_STYLES = [
  "Packed earth",
  "Clay with brick edging",
  "Fitted stone",
] as const;

// Shares the terrain atlas: opaque foundations are painted AFTER every road.
// The lip stays inside the flat part of building-ground's terrain treatment.
const LIP = 0.4;
export class FoundationSurface {
  private patterns: HTMLCanvasElement[];
  constructor() {
    this.patterns = FOUNDATION_STYLES.map((_, age) => this.pattern(age));
  }
  private pattern(age: number) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 128;
    const c = tile.getContext("2d")!;
    let seed = 1931 + age;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    };
    c.fillStyle = ["#96714c", "#c49573", "#738480"][age];
    c.fillRect(0, 0, 128, 128);
    if (age === 2) {
      // Cool square courtyard flags contrast with the warm staggered road cobbles.
      for (let row = 0; row < 10; row++)
        for (let col = 0; col < 10; col++) {
          const x = col * 12.8,
            y = row * 12.8;
          c.fillStyle = ["#9caaa8", "#aab4af", "#8e9d9a", "#b3bdb5"][
            Math.floor(random() * 4)
          ];
          c.fillRect(x + 0.45, y + 0.45, 11.9, 11.9);
          c.fillStyle = "#d8ceb155";
          c.fillRect(x + 0.45, y + 0.45, 11.9, 0.45);
        }
    }
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = i % 2 ? "#efdab026" : "#65503a20";
      c.fillRect(
        random() * 128,
        random() * 128,
        0.6 + random(),
        0.5 + random(),
      );
    }
    if (age < 2)
      for (let i = 0; i < 55; i++) {
        c.fillStyle = i % 3 ? "#d3ba9380" : "#806b4e60";
        c.beginPath();
        c.ellipse(
          random() * 128,
          random() * 128,
          0.6 + random(),
          0.5,
          random() * 3,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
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
      const h = site.half + LIP;
      c.save();
      c.globalAlpha = 1;
      c.translate((site.x + 56) * scale, (site.z + 56) * scale);
      c.rotate(-site.rotation);
      c.scale(scale, scale);
      // Chamfered corners soften the clay patch without shrinking its footprint.
      const corner = age === 0 ? 0.28 : 0.12;
      c.beginPath();
      c.moveTo(-h + corner, -h);
      c.lineTo(h - corner, -h);
      c.lineTo(h, -h + corner);
      c.lineTo(h, h - corner);
      c.lineTo(h - corner, h);
      c.lineTo(-h + corner, h);
      c.lineTo(-h, h - corner);
      c.lineTo(-h, -h + corner);
      c.closePath();
      c.fillStyle = pattern;
      c.fill();
      if (age > 0) {
        // Flush edging leaves the doorway and walkable approach unobstructed.
        const step = age === 1 ? 0.52 : 0.62,
          width = age === 1 ? 0.2 : 0.26;
        for (let side = 0; side < 4; side++) {
          c.save();
          c.rotate((side * Math.PI) / 2);
          for (let x = -h + 0.16, n = 0; x < h - 0.2; x += step, n++) {
            c.fillStyle =
              age === 1
                ? n % 2
                  ? "#995b44"
                  : "#b47656"
                : n % 2
                  ? "#82948f"
                  : "#b3bfba";
            c.fillRect(
              x,
              -h + 0.04,
              Math.min(step - 0.035, h - 0.16 - x),
              width,
            );
          }
          c.restore();
        }
      } else {
        c.strokeStyle = "#876d4e60";
        c.lineWidth = 0.055;
        c.stroke();
      }
      c.restore();
    }
  }
}
