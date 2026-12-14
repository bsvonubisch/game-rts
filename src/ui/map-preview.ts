import { mapColors } from "../game/colors";
import type { Layout } from "../game/layout";
import { BUILDINGS, halfWidth } from "../game/buildings";
import type { Battlefield } from "../world/battlefields";
import { mountainHeight } from "../world/mountains";
import { generateObstacles } from "../world/scenario";
import { HALF_MAP, MAP_SIZE } from "../world/map-size";

// Render once per selection. All thumbnails use the same seed as the battle.
export function paintBattlefield(
  canvas: HTMLCanvasElement,
  field: Battlefield,
  detail: boolean,
  town?: Layout,
  match = false,
  inks: string[] = mapColors,
) {
  const ctx = canvas.getContext("2d")!,
    size = canvas.width,
    scale = size / MAP_SIZE;
  const pixels = ctx.createImageData(size, size);
  const px = (x: number) => HALF_MAP + x,
    py = (z: number) => HALF_MAP - z;
  let seed = field.seed;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // A stippled relief with sandy beaches, shelves and darker open water.
  for (let row = 0; row < size; row++) {
    const z = HALF_MAP - row / scale;
    for (let col = 0; col < size; col++) {
      const x = col / scale - HALF_MAP;
      const d = field.distance(x, z);
      const noise = (rand() - 0.5) * 16;
      const wave =
        Math.sin(x * 0.066 + Math.cos(z * 0.1)) +
        Math.cos(z * 0.075 + 0.6 * Math.sin(x * 0.14)) +
        Math.sin(x * 0.21 + z * 0.13) * 0.38;
      const h = wave * 6 + noise;
      const ring = Math.min(27, Math.abs(d));
      const shore = d < 1.6 && d > -0.7;
      const shallow =
        field.fordDistance(z) < 4 && field.channelDistance(x, z) < 0;
      const light =
        (shallow ? 56 : 40 - ring * 1.35) + noise * 0.45 + wave * 2.7;
      let rgb = shore
        ? [204 + h, 181 + h, 121 + h]
        : d < 0
          ? [40 + light, 98 + light, 110 + light]
          : [139 + h, 151 + h * 0.85, 89 + h * 0.65];
      const peak = mountainHeight(field.ridges, x, z);
      if (peak > 0 && d > 0) {
        const slope = mountainHeight(field.ridges, x - 0.75, z + 0.75) - peak;
        const tint = (12 * noise) / 8 + 26 * slope;
        const stone = peak > 11 ? 219 : peak > 8 ? 163 : peak > 3 ? 122 : 102;
        rgb = [stone + tint + 8, stone + tint, stone + tint - 13];
      }
      const edge = Math.max(Math.abs(x), Math.abs(z)) / HALF_MAP;
      const shade = 1 - 0.19 * edge ** 4;
      const i = 4 * (row * size + col);
      for (let j = 0; j < 3; j++) pixels.data[i + j] = rgb[j] * shade;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.scale(scale, scale);
  const dot = (x: number, y: number, r: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  {
    ctx.fillStyle = "#c6eee55c";
    for (let i = 0; i < 1650; i++) {
      const x = rand() * MAP_SIZE - HALF_MAP,
        z = rand() * MAP_SIZE - HALF_MAP;
      if (field.distance(x, z) < -3)
        ctx.fillRect(px(x), py(z), 1 + rand() * 2.2, 0.36);
    }
  }
  const river = field.kind === "river";
  const sites = generateObstacles(field);
  if (river) {
    const x = field.center(13),
      w = field.width(13) + 2;
    ctx.fillStyle = "#493e29";
    ctx.fillRect(px(x) - w, py(13) - 3, w * 2, 6);
    ctx.fillStyle = "#ebc481";
    for (let i = 0; i < w * 2; i += 1.75)
      ctx.fillRect(px(x) - w + i, py(13) - 2.4, 1.5, 4.8);
  }
  for (const node of sites.sort((a, b) => b.z - a.z)) {
    const x = px(node.x),
      y = py(node.z);
    if (node.kind === "tree") {
      const r = 1.6 + rand() * 1.25;
      dot(x + 0.5, y + 0.9, r + 0.5, "#273c2888");
      dot(x, y, r, "#324f34");
      dot(x - 0.3, y - 0.6, r * 0.78, rand() > 0.45 ? "#597442" : "#466635");
      dot(x - 0.65, y - 1, r * 0.48, "#769044");
    } else {
      dot(x + 0.4, y + 0.7, 2.4, "#4f4b3277");
      dot(x, y, 1.9, "#594e30");
      dot(x, y, 1.36, "#ffda81");
    }
  }
  if (detail) {
    ctx.strokeStyle = "#f1e7b626";
    ctx.lineWidth = 0.35;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo((i * MAP_SIZE) / 8, 0);
      ctx.lineTo((i * MAP_SIZE) / 8, MAP_SIZE);
      ctx.moveTo(0, (i * MAP_SIZE) / 8);
      ctx.lineTo(MAP_SIZE, (i * MAP_SIZE) / 8);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(MAP_SIZE - 26, 26);
    dot(0, 0, 10, "#142c29b0");
    ctx.fillStyle = "#fff0bd";
    ctx.textAlign = "center";
    ctx.font = "bold 8px Georgia";
    ctx.fillText("N", 0, -12);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(4, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function base(x: number, z: number, color: string) {
    ctx.save();
    ctx.translate(px(x), py(z));
    ctx.rotate(Math.PI / 4);
    if (!detail) ctx.scale(1.7, 1.7);
    ctx.shadowColor = "#11291c99";
    ctx.shadowBlur = 5;
    ctx.fillStyle = "#132823";
    ctx.fillRect(-8, -8, 16, 16);
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.fillRect(-6.6, -6.6, 13.2, 13.2);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = "#142c29";
    ctx.fillRect(-3.2, -1.4, 6.4, 4.6);
    ctx.beginPath();
    ctx.moveTo(-4.6, -1);
    ctx.lineTo(0, -5);
    ctx.lineTo(4.6, -1);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-0.85, 0.1, 1.7, 3.3);
    ctx.restore();
  }
  const colors = inks.slice(1);
  function plan(x: number, z: number, color: string, mirror = false) {
    if (!town) return;
    ctx.save();
    ctx.translate(px(x), py(z));
    ctx.scale(mirror ? -1 : 1, 1);
    ctx.translate(-px(field.homeX), -py(field.homeZ));
    ctx.lineWidth = detail ? 0.8 : 1.3;
    ctx.strokeStyle = "#123833";
    for (const b of town.buildings) {
      if (b.kind === 3) continue;
      const w = halfWidth(b.kind),
        h = BUILDINGS[b.kind].half;
      ctx.save();
      ctx.translate(px(b.x), py(b.z));
      ctx.rotate(b.rotation);
      ctx.fillStyle = b.kind === 4 ? "#ffda81" : color;
      ctx.fillRect(-w, -h, 2 * w, 2 * h);
      ctx.strokeRect(-w, -h, 2 * w, 2 * h);
      ctx.restore();
    }
    ctx.restore();
  }
  if (town) plan(field.homeX, field.homeZ, inks[0]);
  else base(field.homeX, field.homeZ, inks[0]);
  field.rivals.forEach(([x, z], i) => {
    if (match && town) plan(x, z, colors[i], x > 0);
    else base(x, z, colors[i]);
  });
  ctx.restore();
}
