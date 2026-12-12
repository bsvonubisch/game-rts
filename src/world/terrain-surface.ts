import { MAP_SIZE, HALF_MAP } from "./map-size";
import { smoothRoadNodes } from "./road-curves";
import { Scene } from "@babylonjs/core/scene";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Roads } from "./roads";
import { riverX, riverHalfWidth, resources } from "./world";
import { FoundationSurface, FOUNDATION_STYLES } from "./foundation-surface";
import type { BuildingSite } from "./building-ground";

const SIZE = 2048,
  SCALE = SIZE / MAP_SIZE;
const pixel = (v: number) => (v + HALF_MAP) * SCALE;
const canvas = (size: number) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
};
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

// One opaque, mipmapped terrain atlas. Paint only when roads change, never per
// frame. Road geometry stays on the terrain, so slopes/foundations cannot clip it.
export class TerrainSurface {
  readonly texture: DynamicTexture;
  private base = canvas(SIZE);
  private grassMask = canvas(SIZE / 4);
  private grassPixels = new Uint8ClampedArray(0);
  private patterns: HTMLCanvasElement[] = [];
  private age = 0;
  private lastPaintMs = 0;
  private roadNodes = 0;
  private foundations = new FoundationSurface();
  private sites: readonly BuildingSite[] = [];
  constructor(scene: Scene) {
    this.texture = new DynamicTexture(
      "detailed clay meadow and roads",
      { width: SIZE, height: SIZE },
      scene,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
    );
    this.texture.anisotropicFilteringLevel = 8;
    this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.paintMeadow();
    for (let age = 0; age < 6; age++) this.patterns.push(this.roadPattern(age));
  }
  setAge(age: number) {
    this.age = Math.min(5, age);
  }
  setSites(sites: readonly BuildingSite[]) {
    this.sites = sites;
  }
  hidesGrass(x: number, z: number) {
    const px = Math.floor(pixel(x) / 4),
      py = Math.floor(pixel(z) / 4),
      size = SIZE / 4;
    return (
      px >= 0 &&
      py >= 0 &&
      px < size &&
      py < size &&
      this.grassPixels[(py * size + px) * 4 + 3] > 0
    );
  }
  private paintMeadow() {
    const c = this.base.getContext("2d")!,
      rand = random(942);
    c.fillStyle = "#8b9b54";
    c.fillRect(0, 0, SIZE, SIZE);
    // Broad, restrained patches of clover, dry meadow and darker damp ground.
    for (let i = 0; i < 600; i++) {
      const x = rand() * SIZE,
        y = rand() * SIZE,
        r = (2 + rand() * 5) * SCALE;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(
        0,
        ["#55733e66", "#b0aa7066", "#a5ad6044", "#768d4544"][i % 4],
      );
      g.addColorStop(1, "#8b9b5400");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Broken silt shoulders follow the same river centerline as the water.
    for (const [width, color] of [
      [4.5, "#92916a"],
      [4.12, "#b4a17b"],
      [3.72, "#817d65"],
    ] as const) {
      c.beginPath();
      for (const side of [-1, 1])
        for (let i = 0; i <= MAP_SIZE / 0.4; i++) {
          const z = side === -1 ? -HALF_MAP + i * 0.4 : HALF_MAP - i * 0.4;
          const edge =
            riverHalfWidth(z) -
            3.6 +
            width +
            0.13 * Math.sin(z * 1.6) +
            0.11 * Math.sin(z * 3.1 + side);
          const x = pixel(riverX(z) + side * edge),
            y = pixel(z);
          if (side === -1 && i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    for (let i = 0; i < 6500; i++) {
      const z = rand() * MAP_SIZE - HALF_MAP,
        side = rand() < 0.5 ? -1 : 1,
        x = riverX(z) + side * (riverHalfWidth(z) - 0.08 + rand() * 0.95);
      c.fillStyle = ["#ded1aa60", "#6d725240", "#bbaa7f60"][i % 3];
      c.beginPath();
      c.ellipse(
        pixel(x),
        pixel(z),
        0.5 + rand() * 2,
        0.4 + rand(),
        rand() * 3,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    for (const node of resources) {
      const x = pixel(node.x),
        y = pixel(node.z),
        r = (node.kind === "tree" ? 2.4 : node.radius * 1.6) * SCALE,
        g = c.createRadialGradient(x, y, 0, x, y, r);
      const color =
        node.kind === "tree"
          ? "#685f3740"
          : node.kind === "bronze"
            ? "#a3876299"
            : node.kind === "sulfur"
              ? "#c59e4099"
              : node.kind === "iron"
                ? "#82827199"
                : "#aaa68d99";
      g.addColorStop(0, color);
      g.addColorStop(0.55, color);
      g.addColorStop(1, "#8b9b5400");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      if (node.kind !== "tree")
        for (let j = 0; j < 90; j++) {
          const a = rand() * 6.28,
            rr = Math.sqrt(rand()) * r;
          c.fillStyle = j % 2 ? "#c6c0a49a" : "#6e746480";
          c.beginPath();
          c.ellipse(
            x + Math.cos(a) * rr,
            y + Math.sin(a) * rr,
            0.8 + rand() * 2,
            0.5 + rand(),
            a,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
    }
    // Short, hand-marked blades and clay flecks are texture, not extra geometry.
    for (let i = 0; i < 100000; i++) {
      const x = rand() * SIZE,
        y = rand() * SIZE,
        wx = x / SCALE - HALF_MAP,
        wz = y / SCALE - HALF_MAP;
      if (Math.abs(wx - riverX(wz)) < riverHalfWidth(wz) + 0.4) continue;
      c.strokeStyle = ["#637d3b55", "#b3bb7955", "#d0c28a44", "#71864144"][
        i % 4
      ];
      c.lineWidth = 0.6 + rand() * 0.65;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x - 1, y - 2, x + rand() * 2 - 1, y - 2 - rand() * 3);
      c.stroke();
    }
    for (const tree of resources.filter((r) => r.kind === "tree")) {
      for (let i = 0; i < 28; i++) {
        const a = rand() * Math.PI * 2,
          r = Math.sqrt(rand()) * 2.7;
        const x = pixel(tree.x + Math.cos(a) * r),
          y = pixel(tree.z + Math.sin(a) * r);
        c.fillStyle = ["#9c985b88", "#747e4588", "#ad9c6688"][i % 3];
        c.beginPath();
        c.ellipse(x, y, 2 + rand() * 2, 0.8 + rand(), a, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  private roadPattern(age: number) {
    const tile = canvas(256),
      c = tile.getContext("2d")!,
      rand = random(471 + age);
    c.fillStyle = [
      "#b49a70",
      "#b6a080",
      "#817c68",
      "#756b5e",
      "#827762",
      "#52565b",
    ][age];
    c.fillRect(0, 0, 256, 256);
    if (age === 5) {
      for (let y = 0; y < tile.height; y += 4)
        for (let x = y % 8 ? -4 : 0; x < tile.width; x += 8) {
          c.fillStyle = ["#919698", "#848a89", "#9d9e99", "#8b908e"][
            Math.floor(rand() * 4)
          ];
          c.fillRect(x, y, 7.3, 3.55);
        }
    } else if (age === 4) {
      const palette = ["#c5b69d", "#d5c6a9", "#cebd9f", "#c7bca9"];
      const w = 256 / 28,
        h = 256 / 48;
      for (let row = 0; row < 48; row++)
        for (let col = -1; col < 28; col++) {
          const x = (col + (row % 2) * 0.5) * w + 0.29,
            y = row * h + 0.29;
          c.fillStyle = palette[Math.floor(rand() * palette.length)];
          c.fillRect(x, y, w - 0.58, h - 0.58);
          c.fillStyle = "#f1dfc18c";
          c.fillRect(x, y, w - 0.68, 0.62);
        }
    } else if (age === 3) {
      const stones = ["#aaa59b", "#bdb6a4", "#b5aa9a", "#ada395", "#c8bda8"];
      const w = 256 / 40,
        h = 256 / 48;
      for (let row = 0; row < 48; row++)
        for (let col = -1; col < 40; col++) {
          const x = (col + 0.5 * (row % 2)) * w + 0.36,
            y = row * h + 0.32;
          c.fillStyle = stones[Math.floor(rand() * stones.length)];
          c.beginPath();
          c.roundRect(x, y, w - 0.65, h - 0.66, 1.05 + rand() * 0.83);
          c.fill();
          c.fillStyle = "#ede3ce91";
          c.fillRect(x + 1.15, y + 0.13, w - 3, 0.6);
        }
    } else if (age === 2) {
      // Staggered clay cobbles with visible mortar and softly chipped corners.
      const w = 8,
        h = 6.4;
      for (let row = -1; row < 41; row++)
        for (let col = -1; col < 33; col++) {
          const x = col * w + ((row % 2) * w) / 2,
            y = row * h,
            inset = 0.4;
          const corners = [
            [x + inset + rand() * 0.6, y + inset],
            [x + w - inset, y + inset + rand() * 0.6],
            [x + w - inset - rand() * 0.6, y + h - inset],
            [x + inset, y + h - inset - rand() * 0.6],
          ];
          c.beginPath();
          corners.forEach(([px, py], i) =>
            i ? c.lineTo(px, py) : c.moveTo(px, py),
          );
          c.closePath();
          c.fillStyle = ["#bcb49a", "#aaa58e", "#c1bba4", "#b2ad96", "#aaa28a"][
            Math.floor(rand() * 5)
          ];
          c.fill();
          c.strokeStyle = "#d0c7ac99";
          c.lineWidth = 0.35;
          c.beginPath();
          c.moveTo(corners[3][0], corners[3][1]);
          c.lineTo(corners[0][0], corners[0][1]);
          c.lineTo(corners[1][0], corners[1][1]);
          c.stroke();
        }
    }
    for (let i = 0; i < 4500; i++) {
      const x = rand() * 256,
        y = rand() * 256,
        v = rand();
      c.fillStyle = v < 0.5 ? "#574a3520" : "#efe1b525";
      c.fillRect(x, y, 0.5 + rand(), 0.5 + rand());
    }
    for (let i = 0; i < (age === 0 ? 180 : age === 1 ? 260 : 70); i++) {
      const x = rand() * 256,
        y = rand() * 256,
        r = age === 1 ? 0.4 + rand() : 0.6 + rand() * 1.7;
      c.fillStyle = age >= 2 ? "#7c795f66" : i % 3 ? "#d0bea088" : "#84766088";
      c.beginPath();
      c.ellipse(x, y, r, r * 0.65, rand() * 3, 0, Math.PI * 2);
      c.fill();
      if (age !== 1) {
        c.strokeStyle = "#6d624e55";
        c.lineWidth = 0.5;
        c.stroke();
      }
    }
    return tile;
  }
  paint(roads: Roads) {
    const start = performance.now(),
      c = this.texture.getContext() as CanvasRenderingContext2D;
    const mask = this.grassMask.getContext("2d")!;
    mask.setTransform(0.25, 0, 0, 0.25, 0, 0);
    mask.clearRect(0, 0, SIZE, SIZE);
    mask.strokeStyle = "#fff";
    mask.lineCap = mask.lineJoin = "round";
    c.globalAlpha = 1;
    c.drawImage(this.base, 0, 0);
    c.lineCap = c.lineJoin = "round";
    const pattern = c.createPattern(this.patterns[this.age], "repeat")!;
    roads.refreshTrails();
    const streets = smoothRoadNodes(
      roads.links,
      roads.navigation,
      0.1,
      roads.streets.size ? roads.streets : undefined,
    );
    const trails = smoothRoadNodes(
      roads.wear,
      roads.navigation,
      0.14,
      roads.trails,
      streets,
    );
    let roadNodes = 0;
    const drawNetwork = (linked: boolean) => {
      const nodes = linked ? streets : trails;
      const position = (id: number) => {
        const p = nodes.get(id)!;
        return { x: pixel(p.x), y: pixel(p.z) };
      };
      const shapes: {
        path: Path2D;
        width: number;
        strength: number;
        p: { x: number; y: number };
        neighbors: number[];
        id: number;
      }[] = [];
      for (const [id, node] of nodes) {
        const use = linked
          ? 1
          : Math.max(
              roads.wear[id],
              ...node.neighbors.map((n) => roads.wear[n] * 0.8),
            );
        const strength = linked ? 1 : Math.min(0.9, (use - 0.08) / 0.7),
          p = position(id),
          neighbors = node.neighbors;
        roadNodes++;
        const path = new Path2D();
        if (neighbors.length === 2) {
          const a = position(neighbors[0]),
            b = position(neighbors[1]);
          path.moveTo((a.x + p.x) / 2, (a.y + p.y) / 2);
          path.quadraticCurveTo(p.x, p.y, (b.x + p.x) / 2, (b.y + p.y) / 2);
        } else if (neighbors.length) {
          for (const n of neighbors) {
            const b = position(n);
            path.moveTo(p.x, p.y);
            path.lineTo((b.x + p.x) / 2, (b.y + p.y) / 2);
          }
        } else {
          path.moveTo(p.x - 0.15 * SCALE, p.y);
          path.lineTo(p.x + 0.15 * SCALE, p.y);
        }
        const width =
          (linked
            ? [1.85, 2, 2.2, 2.25, 2.3, 2.35][this.age]
            : [1.05, 1.2, 1.35, 1.36, 1.4, 1.46][this.age]) * SCALE;
        shapes.push({ path, width, strength, p, neighbors, id });
        if (linked || strength > 0.2) {
          mask.lineWidth = width + 0.8 * SCALE;
          mask.stroke(path);
        }
      }
      if (linked) {
        // A short, narrower doorstep meets the shared street. Skip doors
        // with no nearby road rather than drawing a spur through an obstacle.
        const doors = new Path2D();
        for (const entry of roads.entrances) {
          const node = nodes.get(entry.id);
          if (!node || Math.hypot(entry.x - node.x, entry.z - node.z) > 4.1)
            continue;
          doors.moveTo(pixel(node.x), pixel(node.z));
          doors.lineTo(pixel(entry.x), pixel(entry.z));
        }
        c.globalAlpha = 1;
        c.strokeStyle = pattern;
        c.lineWidth = 1.35 * SCALE;
        c.stroke(doors);
        mask.lineWidth = 2 * SCALE;
        mask.stroke(doors);
      }
      // Stroke the whole connected road in one pass so individual grid cells
      // never leave circular end-cap seams across the finished surface.
      if (linked && shapes.length) {
        const path = new Path2D();
        for (const shape of shapes) path.addPath(shape.path);
        c.globalAlpha = 0.6;
        c.strokeStyle = this.age === 5 ? "#eee0be" : "#80734b";
        c.lineWidth = shapes[0].width + (this.age === 5 ? 0.58 : 0.12) * SCALE;
        c.stroke(path);
        c.globalAlpha = 1;
        c.strokeStyle = pattern;
        c.lineWidth = shapes[0].width;
        c.stroke(path);
      } else
        for (const { path, width, strength } of shapes) {
          c.globalAlpha = strength;
          c.strokeStyle = pattern;
          c.lineWidth = width;
          c.stroke(path);
        }
      for (const { path, width, strength, p, neighbors, id } of shapes) {
        // Two recessed wheel tracks for Bronze roads. Stone has narrow foot wear;
        // the Iron pattern itself supplies the paving joints and chipped edges.
        if (this.age < 2 && neighbors.length === 2) {
          const a = position(neighbors[0]),
            b = position(neighbors[1]),
            dx = b.x - a.x,
            dy = b.y - a.y,
            len = Math.hypot(dx, dy) || 1;
          const offsets = this.age === 1 ? [-0.53, 0.53] : [-0.25, 0.25];
          for (const offset of offsets) {
            const ox = (-dy / len) * offset * SCALE,
              oy = (dx / len) * offset * SCALE;
            c.save();
            c.translate(ox, oy);
            c.globalAlpha = strength * (this.age === 1 ? 0.28 : 0.12);
            c.strokeStyle = "#6d5e43";
            c.lineWidth = (this.age === 1 ? 0.085 : 0.13) * SCALE;
            c.stroke(path);
            c.restore();
          }
          if (this.age === 0 && id % 2 === 0) {
            c.save();
            c.translate(p.x, p.y);
            c.rotate(Math.atan2(dy, dx));
            c.globalAlpha = strength * 0.3;
            c.fillStyle = "#746046";
            for (const side of [-1, 1]) {
              c.beginPath();
              c.ellipse(
                side * 0.17 * SCALE,
                side * 0.16 * SCALE,
                0.1 * SCALE,
                0.055 * SCALE,
                0,
                0,
                Math.PI * 2,
              );
              c.fill();
            }
            c.restore();
          }
          // Small fragments break up the road shoulder without a blurred edge.
          if (linked)
            for (const side of [-1, 1])
              for (let j = 0; j < 3; j++) {
                const along = (j / 3 - 0.5) * SCALE,
                  across =
                    side * (width * 0.5 + ((id + j) % 3) * 0.035 * SCALE);
                const px = p.x + (dx / len) * along - (dy / len) * across,
                  py = p.y + (dy / len) * along + (dx / len) * across;
                c.globalAlpha = 0.6;
                c.fillStyle = (id + j) % 2 ? "#a28e6c" : "#c4b38d";
                c.beginPath();
                c.ellipse(
                  px,
                  py,
                  1.1 + ((id + j) % 2),
                  0.7,
                  Math.atan2(dy, dx),
                  0,
                  Math.PI * 2,
                );
                c.fill();
              }
        }
      }
    };
    drawNetwork(false);
    drawNetwork(true);
    c.globalAlpha = 1;
    this.foundations.paint(c, this.sites, this.age, SCALE);
    this.texture.update(false);
    this.grassPixels = mask.getImageData(0, 0, SIZE / 4, SIZE / 4).data;
    this.roadNodes = roadNodes;
    this.lastPaintMs = performance.now() - start;
  }
  inspect() {
    return {
      textureResolution: SIZE,
      foundationStyle: FOUNDATION_STYLES[this.age],
      foundationSites: this.sites.length,
      roadSurface: [
        "Foot-worn earth",
        "Compacted clay with wheel ruts",
        "Irregular stone paving",
        "Cobbled stone",
        "Dressed stone",
        "Granite setts and sidewalks",
      ][this.age],
      detailedRoadNodes: this.roadNodes,
      texturePaintMs: Math.round(this.lastPaintMs * 100) / 100,
    };
  }
}
