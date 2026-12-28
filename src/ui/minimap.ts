import { mapColors, factionColors } from "../game/colors";
import { enemySite, rivalRole, taskAt } from "../game/rival";
import { EDGE, HALF_MAP, MAP_SIZE } from "../world/map-size";
import { traceWater, traceRidges } from "../world/shoreline";
import { field, fordRows } from "../world/river";
import { riverX, riverHalfWidth, resources } from "../world/world";
import { BUILDINGS, halfWidth } from "../game/buildings";
import type { Observation } from "../game/scouting";
type MinimapState = {
  navy?: Float32Array;
  remembered: ReadonlySet<Observation>;
  fog: HTMLCanvasElement | null;
  growth: Float32Array;
  remaining: Float32Array;
  enemies: Float32Array;
  sides?: Uint8Array;
  enemyInfo: Float32Array;
  current: Float32Array;
  combatState: Float32Array;
  selected: ReadonlySet<number>;
  buildingState: Float32Array;
  buildingRotations: Float32Array;
  bridgeSpan: (id: number) => number;
  rival: Float32Array;
  canvas: HTMLCanvasElement;
  viewGround: (x: number, y: number) => { x: number; z: number };
};
type Attack = { x: number; z: number; tick: number };

// Exact quarter turns keep the whole square visible at a constant scale.
// The compass indicates where world north (+Z) appears on the map.
const orientations = [
  { c: 1, s: 0, north: "↑" },
  { c: 0, s: 1, north: "→" },
  { c: -1, s: 0, north: "↓" },
  { c: 0, s: -1, north: "←" },
];
const quarterTurn = Math.PI / 2;
const switchAt = Math.cos((51 * Math.PI) / 180);

export class Minimap {
  private turn = 0;
  private attacks: Attack[] = [];
  private tick = 0;
  get alerting() {
    return this.attacks.length > 0;
  }

  updateAttack(tick: number, battle: Float32Array) {
    if (tick === 0 || tick < this.tick) this.attacks.length = 0;
    this.tick = tick;
    // Keep nearby hits together. A marker outlives a short skirmish and
    // uses only friendly contact locations, never hidden raider positions.
    const x = battle[1],
      z = battle[2];
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const p = this.attacks[i];
      if (
        tick - p.tick > 210 ||
        (battle[0] > 0 && Math.hypot(x - p.x, z - p.z) < 20)
      )
        this.attacks.splice(i, 1);
    }
    if (battle[0] > 0) this.attacks.push({ x, z, tick });
    if (this.attacks.length > 4) this.attacks.shift();
  }
  constructor(
    private canvas: HTMLCanvasElement,
    private compass: HTMLElement,
  ) {}

  draw(alpha: number, state: MinimapState) {
    // At alpha = -π/2 the camera looks north. Allow six degrees either
    // side of a diagonal so small mouse movements don't flip the map back.
    const angle = alpha + quarterTurn;
    if (Math.cos(angle - this.turn * quarterTurn) < switchAt) {
      this.turn = ((Math.round(angle / quarterTurn) % 4) + 4) % 4;
      this.compass.textContent = orientations[this.turn].north;
    }
    drawMinimap(
      this.canvas,
      state,
      orientations[this.turn],
      this.attacks,
      this.tick,
    );
  }

  target(clientX: number, clientY: number) {
    const mini = this.canvas;
    const rect = mini.getBoundingClientRect();
    const u =
      ((clientX - rect.left - mini.clientLeft) / mini.clientWidth - 0.5) *
      MAP_SIZE;
    const v =
      ((clientY - rect.top - mini.clientTop) / mini.clientHeight - 0.5) *
      MAP_SIZE;
    if (Math.max(Math.abs(u), Math.abs(v)) > HALF_MAP) return null;
    // Undo the rotation of the last painted frame, then undo canvas Y-down.
    const { c, s } = orientations[this.turn];
    const x = c * u + s * v,
      z = s * u - c * v;
    const hit = this.attacks.find(
      (p) => Math.hypot(p.x - x, p.z - z) < (9 * MAP_SIZE) / mini.clientWidth,
    );
    return hit ? { x: hit.x, z: hit.z } : { x, z };
  }
}

function drawMinimap(
  mini: HTMLCanvasElement,
  state: MinimapState,
  { c, s }: (typeof orientations)[number],
  attacks: Attack[],
  tick: number,
) {
  const {
    growth,
    remaining,
    enemies,
    sides,
    enemyInfo,
    current,
    combatState,
    selected,
    buildingState,
    buildingRotations,
    rival,
    canvas,
    viewGround,
  } = state;
  const ctx = mini.getContext("2d")!,
    w = 224,
    h = w;
  const px = (x: number) => ((x + HALF_MAP) / MAP_SIZE) * w,
    pz = (z: number) => ((HALF_MAP - z) / MAP_SIZE) * h;
  ctx.save();
  ctx.scale(mini.width / w, mini.height / h);
  ctx.transform(c, s, -s, c, w / 2, h / 2);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = "#4c6243";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#728a6c";
  for (let i = 0; i < 30; i++) {
    const x = Math.sin(i * 17) * EDGE,
      z = Math.cos(i * 23) * EDGE;
    ctx.beginPath();
    ctx.ellipse(px(x), pz(z), 18, 10, i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#86b3ac";
  traceWater(ctx, field, px, pz);
  ctx.fill();
  traceRidges(ctx, field, px, pz);
  ctx.fillStyle = "#736458";
  ctx.fill();
  ctx.strokeStyle = "#b5a68b";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#ced6b1";
  for (const row of fordRows) {
    const left = px(riverX(row) - riverHalfWidth(row));
    ctx.fillRect(
      left,
      pz(row + 4),
      px(riverX(row) + riverHalfWidth(row)) - left,
      pz(row - 4) - pz(row + 4),
    );
  }
  for (const [resourceId, o] of resources.entries()) {
    if (growth[resourceId] < 0 || remaining[resourceId] <= 0.001) continue;
    ctx.fillStyle =
      o.kind === "tree"
        ? "#294837"
        : o.kind === "bronze"
          ? "#cf954a"
          : o.kind === "sulfur"
            ? "#ffdf40"
            : o.kind === "iron"
              ? "#c5d3d0"
              : "#9a9c83";
    ctx.beginPath();
    ctx.arc(px(o.x), pz(o.z), o.kind === "tree" ? 2.2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.fog) {
    ctx.save();
    ctx.translate(0, h);
    ctx.scale(1, -1);
    ctx.drawImage(state.fog, 0, 0, w, h);
    ctx.restore();
  }
  if (state.navy)
    for (let k = 0; k < state.navy.length; k += 20) {
      const n = state.navy;
      if (n[k] >= 12) continue;
      ctx.fillStyle = mapColors[n[k] % 4];
      if (n[k + 19]) ctx.fillRect(px(n[k + 2]) - 3, pz(n[k + 3]) - 3, 6, 6);
      if (n[k + 9] > 0) {
        ctx.strokeStyle = "#173238";
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = px(n[k + 6]),
          y = pz(n[k + 7]);
        if (n[k] >= 8) {
          ctx.moveTo(x, y - 5);
          ctx.lineTo(x + 4, y);
          ctx.lineTo(x, y + 5);
          ctx.lineTo(x - 4, y);
          ctx.closePath();
          ctx.strokeStyle = "#ffe19c";
        } else ctx.arc(x, y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  for (let i = 0; i < current.length / 4; i++) {
    if (combatState[i * 4] <= 0) continue;
    ctx.fillStyle = selected.has(i) ? "#ffe1a0" : mapColors[0];
    ctx.beginPath();
    ctx.arc(
      px(current[i * 4]),
      pz(current[i * 4 + 1]),
      selected.has(i) ? 2.4 : 1.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  for (let i = 0; i < buildingState.length; i += 4) {
    if (buildingState[i + 3] < 0) continue;
    ctx.fillStyle =
      buildingState[i] === 3
        ? "#dfc894"
        : buildingState[i + 3] >= 1
          ? mapColors[0]
          : factionColors[0];
    const size =
      ((buildingState[i] === 3
        ? state.bridgeSpan(i / 4)
        : halfWidth(buildingState[i]) * 2) /
        MAP_SIZE) *
      w;
    const depth =
      ((buildingState[i] === 3 ? 5 : BUILDINGS[buildingState[i]].half * 2) /
        MAP_SIZE) *
      h;
    ctx.save();
    ctx.translate(px(buildingState[i + 1]), pz(buildingState[i + 2]));
    ctx.rotate(buildingRotations[i / 4] ?? 0);
    ctx.fillRect(-size / 2, -depth / 2, size, depth);
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.52;
  for (const site of state.remembered) {
    const sx = Math.max(2.6, (halfWidth(site.role) * 2 * w) / MAP_SIZE);
    const sz = Math.max(2.6, (BUILDINGS[site.role].half * 2 * h) / MAP_SIZE);
    ctx.fillStyle = mapColors[site.sideAge & 3];
    ctx.fillRect(px(site.x) - sx / 2, pz(site.z) - sz / 2, sx, sz);
  }
  ctx.restore();

  // The worker has already masked fogged and concealed actors. Paint enemy
  // footprints first so a unit remains legible next to or inside a building.
  ctx.lineWidth = 0.9;
  for (let i = 0; i < enemies.length; i += 8) {
    if (enemies[i + 3] <= 0) continue;
    const id = i / 8,
      kind = enemyInfo[id * 3];
    if (!enemySite(kind)) continue;
    const role = rivalRole(kind);
    const sx = Math.max(2.6, (halfWidth(role) * 2 * w) / MAP_SIZE);
    const sz = Math.max(2.6, (BUILDINGS[role].half * 2 * h) / MAP_SIZE);
    const x = px(enemies[i]) - sx / 2,
      z = pz(enemies[i + 1]) - sz / 2;
    const side = (sides?.[id] ?? 1) & 3;
    ctx.fillStyle =
      window.firstDawnPeer && rival[taskAt(id)] !== 6
        ? mapColors[side]
        : factionColors[side];
    ctx.strokeStyle = mapColors[side];
    ctx.fillRect(x, z, sx, sz);
    ctx.strokeRect(x, z, sx, sz);
  }
  ctx.strokeStyle = "#5c171c";
  ctx.lineWidth = 1.05;
  for (let i = 0; i < enemies.length; i += 8) {
    if (enemies[i + 3] <= 0) continue;
    const id = i / 8,
      kind = enemyInfo[id * 3];
    if (enemySite(kind)) continue;
    const civilian = kind === 1 || kind === 5;
    const garrison = rival[taskAt(id)] === 14 && rival[taskAt(id) + 2] === 4;
    const side = (sides?.[id] ?? 1) & 3;
    ctx.fillStyle = mapColors[side];
    ctx.strokeStyle = "#182427";
    ctx.beginPath();
    ctx.arc(
      px(enemies[i]),
      pz(enemies[i + 1]),
      garrison ? 1.2 : civilian ? 1.9 : 2.55,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = "#f0dfa0";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const [sx, sy] of [
    [0, 94],
    [canvas.clientWidth, 94],
    [canvas.clientWidth, canvas.clientHeight - 42],
    [0, canvas.clientHeight - 42],
  ]) {
    const hit = viewGround(sx, sy);
    ctx.lineTo(px(hit.x), pz(hit.z));
  }
  ctx.closePath();
  ctx.fillStyle = "#ffedac18";
  ctx.fill();
  ctx.stroke();

  // A small arrow at the camera target identifies the near and far sides
  // even when the viewport outline extends past the edge of the map.
  const center = viewGround(canvas.clientWidth / 2, canvas.clientHeight / 2);
  const ahead = viewGround(canvas.clientWidth / 2, 94);
  ctx.save();
  ctx.translate(px(center.x), pz(center.z));
  ctx.rotate(Math.atan2(ahead.x - center.x, ahead.z - center.z));
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.strokeStyle = "#293828";
  ctx.stroke();
  ctx.fillStyle = "#ffeba6";
  ctx.fill();
  ctx.restore();

  // Draw above fog and the viewport, keeping the center open for unit dots.
  for (const p of attacks) {
    ctx.save();
    ctx.translate(px(p.x), pz(p.z));
    const pulse = (tick % 36) / 36;
    const opacity = Math.min(1, (210 - tick + p.tick) / 45);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = "#ff382f38";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#631c16";
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#ff574a";
    ctx.stroke();
    ctx.globalAlpha = opacity * (1 - pulse);
    ctx.beginPath();
    ctx.arc(0, 0, 11 + 14 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = "#ffecbd";
    for (let j = 0; j < 4; j++) {
      ctx.fillRect(-1, -13, 2, 5);
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }
  ctx.restore();
}
