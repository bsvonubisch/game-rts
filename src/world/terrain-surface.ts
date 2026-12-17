import type { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import type { FogOfWar } from "../render/fog-of-war";
import { TerrainDetail } from "./terrain-detail";
import { MAP_SIZE, HALF_MAP } from "./map-size";
import { ROAD_PALETTE, ROAD_STYLES } from "./road-style";
import { smoothRoadNodes } from "./road-curves";
import { Scene } from "@babylonjs/core/scene";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Roads } from "./roads";
import { field } from "./river";
import { paintMountains } from "./mountains";
import { traceWater, traceRidges, sampleBank } from "./shoreline";
import { resources } from "./world";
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

// A world-anchored tile adds fine relief to the existing close terrain
// texture. It is drawn under foundations and roads, with no extra meshes.
function meadowTile() {
  const sheet = canvas(768),
    c = sheet.getContext("2d")!,
    r = random(417);
  c.lineCap = "round";
  for (let i = 0; i < 1220; i++) {
    const x = r() * 768,
      y = r() * 768,
      h = 2 + r() * 4,
      lean = (r() - 0.45) * 5;
    c.strokeStyle = i % 4 ? "#405e2e48" : "#e6ce778a";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x - 1, y);
    c.quadraticCurveTo(x, y - h * 0.4, x - 2 + lean, y - h);
    c.moveTo(x, y);
    c.lineTo(x + 2 + lean, y - h * 0.72);
    c.stroke();
    c.strokeStyle = "#f1e69276";
    c.beginPath();
    c.moveTo(x, y - 1);
    c.lineTo(x + lean, y - h - 1);
    c.stroke();
  }
  for (let i = 0; i < 122; i++) {
    const x = r() * 768,
      y = r() * 768;
    for (let j = 0; j < 4; j++) {
      const a = r() * 6.28,
        dx = x + r() * 13 * Math.cos(a),
        dy = y + r() * 12 * Math.sin(a);
      c.fillStyle = "#405c2d64";
      c.beginPath();
      c.ellipse(dx, dy + 1, 3, 1.8, a, 0, Math.PI * 2);
      c.fill();
      c.fillStyle =
        i % 7 === 0
          ? j % 2
            ? "#ffe09bcc"
            : "#fff7ddcf"
          : i % 3
            ? "#a0b953b5"
            : "#e3ce9580";
      c.beginPath();
      c.ellipse(dx, dy - 0.6, 2.4, 1.55, a, 0, Math.PI * 2);
      c.fill();
    }
  }
  return sheet;
}

// One opaque, mipmapped terrain atlas. Paint only when roads change, never per
// frame. Road geometry stays on the terrain, so slopes/foundations cannot clip it.
export class TerrainSurface {
  readonly texture: DynamicTexture;
  private base = canvas(SIZE);
  private meadow = meadowTile();
  private grassMask = canvas(SIZE / 4);
  private grassPixels = new Uint8ClampedArray(0);
  private rivalTile?: { age: number; image: HTMLCanvasElement };
  private streetTile?: { age: number; image: HTMLCanvasElement };
  private age = 0;
  private lastPaintMs = 0;
  private roadNodes = 0;
  private revision = 0;
  private detail?: TerrainDetail;
  private renderClose?: (
    c: CanvasRenderingContext2D,
    x: number,
    z: number,
    scale: number,
  ) => void;
  updateDetail(
    scene: Scene,
    camera: ArcRotateCamera,
    positions: ArrayLike<number>,
    normals: ArrayLike<number>,
  ) {
    if (
      !this.renderClose ||
      scene.getEngine().getCaps().maxTextureSize < 2048
    ) {
      this.detail?.hide();
      return;
    }
    if (!this.detail) {
      this.detail = new TerrainDetail(scene);
      this.fog.cover(this.detail.material);
    }
    this.detail.update(
      camera,
      this.revision,
      positions,
      normals,
      this.renderClose,
    );
  }
  private foundations = new FoundationSurface();
  private sites: readonly BuildingSite[] = [];
  constructor(
    scene: Scene,
    private fog: FogOfWar,
  ) {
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
  }
  setAge(age: number) {
    this.age = Math.min(ROAD_STYLES.length - 1, age);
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
    const wash = random(77491);
    for (let i = 0; i < 176; i++) {
      const x = wash() * SIZE,
        y = wash() * SIZE,
        r = (10 + wash() * 25) * SCALE;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(
        0,
        ["#3c743ba6", "#cab56895", "#65894ea1", "#b5b95e99"][i % 4],
      );
      g.addColorStop(1, "#849b5500");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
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
    {
      for (const [width, color] of [
        [5.06, "#95a165a0"],
        [4.7, "#ac9f68"],
        [4.38, "#dbbf89"],
        [4.04, "#bca478"],
        [3.77, "#8c8268"],
      ] as const) {
        traceWater(c, field, pixel, pixel, width - 3.6);
        c.fillStyle = color;
        c.fill();
      }
      for (let i = 0; i < 6500; i++) {
        const { x, z } = sampleBank(
          field,
          rand(),
          rand() < 0.5 ? -1 : 1,
          rand() * 1.76 - 0.12,
        );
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
    }

    for (const node of resources) {
      const x = pixel(node.x),
        y = pixel(node.z),
        r = (node.kind === "tree" ? 2.4 : node.radius * 1.6) * SCALE,
        g = c.createRadialGradient(x, y, 0, x, y, r);
      const color =
        node.kind === "tree"
          ? "#43552980"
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
      if (field.distance(wx, wz) < 0.4) continue;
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
    paintMountains(c, field.ridges, SCALE, pixel);
  }
  private roadPattern(age: number) {
    const tile = canvas(256 * (age === 6 ? 1 : 4)),
      c = tile.getContext("2d")!,
      rand = random(471 + age);
    c.scale(tile.width / 256, tile.width / 256);
    c.fillStyle = [
      "#b49a70",
      "#b6a080",
      "#817c68",
      "#756b5e",
      "#827762",
      "#52565b",
      ROAD_PALETTE.asphalt,
    ][age];
    c.fillRect(0, 0, 256, 256);
    if (age === 6) {
      // Fine aggregate stays quiet under the lane paint, even close up.
      for (let i = 0; i < 12000; i++) {
        c.fillStyle = i % 2 ? "#b6c8c520" : "#26303428";
        c.fillRect(rand() * 256, rand() * 256, 0.5 + rand(), 0.5 + rand());
      }
      return tile;
    }
    if (age === 5) {
      for (let y = 0; y < 256; y += 4)
        for (let x = y % 8 ? -4 : 0; x < 256; x += 8) {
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
    this.foundations.paint(c, this.sites, this.age, SCALE);
    c.lineCap = c.lineJoin = "round";

    roads.refreshTrails();
    const streets = smoothRoadNodes(
      roads.links,
      roads.navigation,
      0.1,
      roads.streets,
      undefined,
      0,
      roads.entrances,
    );
    const rivalStreets = smoothRoadNodes(
      roads.links,
      roads.navigation,
      0.1,
      roads.rivalStreets,
      undefined,
      0,
      roads.rivalEntrances,
    );
    const trails = smoothRoadNodes(
      roads.wear,
      roads.navigation,
      0.14,
      roads.trails,
      rivalStreets.size ? new Map([...streets, ...rivalStreets]) : streets,
    );
    // Cache one pattern per visible age. Draw mortar, ruts and flecks
    // above world-atlas resolution without changing their size in the world.
    if (this.streetTile?.age !== this.age) {
      this.streetTile = { age: this.age, image: this.roadPattern(this.age) };
    }
    if (!rivalStreets.size || roads.rivalAge === this.age)
      this.rivalTile = undefined;
    else if (this.rivalTile?.age !== roads.rivalAge)
      this.rivalTile = {
        age: roads.rivalAge,
        image: this.roadPattern(roads.rivalAge),
      };
    const home = this.streetTile,
      rival = this.rivalTile ?? home;
    let roadNodes = 0;
    const drawNetwork = (
      c: CanvasRenderingContext2D,
      linked: boolean,
      close = false,
      enemy = false,
    ) => {
      const { age, image: tile } = enemy ? rival : home;
      const pattern = c.createPattern(tile, "repeat")!;
      pattern.setTransform(
        new DOMMatrix().scale(age === 6 ? 0.16 : 256 / tile.width),
      );
      const nodes = enemy ? rivalStreets : linked ? streets : trails;
      const modern = age === 6 && linked;
      const dividers = modern ? new Path2D() : null;
      const doors = new Path2D(),
        approaches = new Path2D();
      const aprons = new Path2D(),
        shoulders = new Path2D();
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
          if (dividers) {
            // A centered dash follows the middle half of this curved segment.
            // Junctions, dead ends and driveways never get a dash.
            const x = (a.x + 6 * p.x + b.x) / 8,
              y = (a.y + 6 * p.y + b.y) / 8;
            const dx = b.x - a.x,
              dy = b.y - a.y,
              len = Math.hypot(dx, dy);
            if (len > 2 * SCALE) {
              const d = Math.min(0.61 * SCALE, len * 0.14) / len;
              dividers.moveTo(x - d * dx, y - d * dy);
              dividers.lineTo(x + d * dx, y + d * dy);
            }
          }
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
            ? [1.85, 2, 2.2, 2.25, 2.3, 2.35, 2.95][age]
            : [1.05, 1.2, 1.35, 1.36, 1.4, 1.46, 1.65][age]) * SCALE;
        shapes.push({ path, width, strength, p, neighbors, id });
        if (!close && (linked || strength > 0.2)) {
          mask.lineWidth = width + 0.8 * SCALE;
          mask.stroke(path);
        }
      }
      if (linked) {
        // A short, narrower doorstep meets the shared street. Skip doors
        // with no nearby road rather than drawing a spur through an obstacle.
        for (const entry of enemy ? roads.rivalEntrances : roads.entrances) {
          if (entry.gate) {
            // Carry the paving all the way through even a one-sided entrance.
            const { dx, dz } = entry.gate;
            approaches.moveTo(
              pixel(entry.x - dx * 1.35),
              pixel(entry.z - dz * 1.35),
            );
            approaches.lineTo(
              pixel(entry.x + dx * 1.35),
              pixel(entry.z + dz * 1.35),
            );
            continue;
          }
          const node = nodes.get(entry.id);
          if (!node || Math.hypot(entry.x - node.x, entry.z - node.z) > 4.1)
            continue;
          if (entry.bridge) {
            // Carry the full street and kerb up to the ramp. No thin driveway.
            const x = pixel(entry.x),
              y = pixel(entry.z),
              nx = pixel(node.x),
              ny = pixel(node.z);
            approaches.moveTo(nx, ny);
            approaches.lineTo(x, y);
            if (modern) {
              // Fan out from a street to the wider deck, including the edge lines.
              const { dx, dz } = entry.bridge;
              for (const side of [-1, 1]) {
                const ex = x - dz * side * 2 * SCALE,
                  ey = y + dx * side * 2 * SCALE;
                const sx = nx - dz * side * 1.27 * SCALE,
                  sy = ny + dx * side * 1.27 * SCALE;
                aprons.moveTo(nx, ny);
                aprons.lineTo(sx, sy);
                aprons.lineTo(ex, ey);
                aprons.lineTo(x, y);
                aprons.closePath();
                shoulders.moveTo(sx, sy);
                shoulders.lineTo(ex, ey);
              }
            }
            if (dividers && Math.hypot(nx - x, ny - y) > 1.4 * SCALE) {
              dividers.moveTo(nx * 0.68 + x * 0.32, ny * 0.68 + y * 0.32);
              dividers.lineTo(nx * 0.32 + x * 0.68, ny * 0.32 + y * 0.68);
            }
            continue;
          }
          doors.moveTo(pixel(node.x), pixel(node.z));
          doors.lineTo(pixel(entry.x), pixel(entry.z));
        }
        c.globalAlpha = 1;
        c.strokeStyle = pattern;
        c.lineWidth = 1.35 * SCALE;
        c.stroke(doors);
        if (!close) {
          mask.lineWidth = 2 * SCALE;
          mask.stroke(doors);
        }
      }
      // Stroke the whole connected road in one pass so individual grid cells
      // never leave circular end-cap seams across the finished surface.
      if (linked && shapes.length) {
        const path = new Path2D();
        for (const shape of shapes) path.addPath(shape.path);
        path.addPath(approaches);
        if (!close) {
          mask.lineWidth = shapes[0].width + 0.8 * SCALE;
          mask.stroke(approaches);
        }
        if (dividers) {
          this.paintAsphalt(
            c,
            pattern,
            path,
            shapes[0].width,
            doors,
            dividers,
            aprons,
            shoulders,
          );
          return;
        }
        c.globalAlpha = 0.6;
        c.strokeStyle = age === 5 ? "#eee0be" : "#80734b";
        c.lineWidth = shapes[0].width + (age === 5 ? 0.58 : 0.12) * SCALE;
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
        if (age < 2 && neighbors.length === 2) {
          const a = position(neighbors[0]),
            b = position(neighbors[1]),
            dx = b.x - a.x,
            dy = b.y - a.y,
            len = Math.hypot(dx, dy) || 1;
          const offsets = age === 1 ? [-0.53, 0.53] : [-0.25, 0.25];
          for (const offset of offsets) {
            const ox = (-dy / len) * offset * SCALE,
              oy = (dx / len) * offset * SCALE;
            c.save();
            c.translate(ox, oy);
            c.globalAlpha = strength * (age === 1 ? 0.28 : 0.12);
            c.strokeStyle = "#6d5e43";
            c.lineWidth = (age === 1 ? 0.085 : 0.13) * SCALE;
            c.stroke(path);
            c.restore();
          }
          if (age === 0 && id % 2 === 0) {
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
    // A wide kerb, driveway or old traffic trail may reach beyond its
    // centerline. Keep those pixels off the four-unit rail foundations too.
    const drawStreets = (c: CanvasRenderingContext2D, close = false) => {
      c.save();
      if (roads.tracks.length) {
        const roadArea = new Path2D();
        roadArea.rect(0, 0, SIZE, SIZE);
        for (const { x, z } of roads.tracks)
          roadArea.rect(pixel(x - 2), pixel(z - 2), 4 * SCALE, 4 * SCALE);
        c.clip(roadArea, "evenodd");
      }
      drawNetwork(c, false, close);
      if (rivalStreets.size) drawNetwork(c, true, close, true);
      drawNetwork(c, true, close);
      c.restore();
    };
    drawStreets(c);
    this.revision++;
    this.renderClose = (context, x, z, scale) => {
      context.setTransform(
        scale / SCALE,
        0,
        0,
        scale / SCALE,
        -(x + HALF_MAP) * scale,
        -(z + HALF_MAP) * scale,
      );
      context.drawImage(this.base, 0, 0);
      context.save();
      traceRidges(context, field, pixel, pixel);
      context.rect(0, 0, SIZE, SIZE);
      context.clip("evenodd");
      const grass = context.createPattern(this.meadow, "repeat")!;
      grass.setTransform(new DOMMatrix().scale(SCALE / 32));
      context.fillStyle = grass;
      context.globalAlpha = Math.min(1, scale / 18);
      context.fillRect(0, 0, SIZE, SIZE);
      context.restore();
      this.foundations.paint(context, this.sites, this.age, SCALE);
      context.lineCap = context.lineJoin = "round";
      drawStreets(context, true);
    };
    c.globalAlpha = 1;
    this.texture.update(false);
    this.grassPixels = mask.getImageData(0, 0, SIZE / 4, SIZE / 4).data;
    this.roadNodes = roadNodes;
    this.lastPaintMs = performance.now() - start;
  }
  private paintAsphalt(
    c: CanvasRenderingContext2D,
    pattern: CanvasPattern,
    path: Path2D,
    width: number,
    doors: Path2D,
    dividers: Path2D,
    aprons: Path2D,
    shoulders: Path2D,
  ) {
    // Stroke the entire network in layers. Edges wrap intersections as
    // continuous kerbs and cannot cross through a joining lane.
    c.save();
    const stroke = (
      line: Path2D,
      color: string | CanvasPattern,
      size: number,
    ) => {
      c.strokeStyle = color;
      c.lineWidth = size;
      c.stroke(line);
    };
    stroke(path, ROAD_PALETTE.kerb, width + 0.52 * SCALE);
    stroke(path, pattern, width);
    stroke(path, ROAD_PALETTE.edge, width - 0.28 * SCALE);
    stroke(path, pattern, width - 0.53 * SCALE);
    c.fillStyle = pattern;
    c.fill(aprons);
    stroke(shoulders, ROAD_PALETTE.edge, 0.11 * SCALE);
    stroke(doors, pattern, 1.35 * SCALE);
    c.lineCap = "butt";
    stroke(dividers, ROAD_PALETTE.divider, 0.17 * SCALE);
    c.restore();
  }
  inspect() {
    return {
      textureResolution: SIZE,
      detailScale: this.detail?.scale ?? 1,
      foundationStyle: FOUNDATION_STYLES[this.age],
      foundationSites: this.sites.length,
      roadSurface: [
        "Foot-worn earth",
        "Compacted clay with wheel ruts",
        "Irregular stone paving",
        "Cobbled stone",
        "Dressed stone",
        "Granite setts and sidewalks",
        "Asphalt with painted lanes",
      ][this.age],
      detailedRoadNodes: this.roadNodes,
      texturePaintMs: Math.round(this.lastPaintMs * 100) / 100,
    };
  }
}
