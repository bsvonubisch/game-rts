import { enemySite, taskAt } from "../game/rival";
import { EDGE, HALF_MAP, MAP_SIZE } from "../world/map-size";
import { fordRows } from "../world/river";
import { riverX, riverHalfWidth, resources } from "../world/world";
import { BUILDINGS } from "../game/buildings";
type MinimapState = {
  fog: HTMLCanvasElement | null;
  growth: Float32Array;
  remaining: Float32Array;
  enemies: Float32Array;
  enemyInfo: Float32Array;
  current: Float32Array;
  details: Float32Array;
  combatState: Float32Array;
  selected: ReadonlySet<number>;
  buildingState: Float32Array;
  buildingRotations: Float32Array;
  bridgeSpan: (id: number) => number;
  rival: Float32Array;
  canvas: HTMLCanvasElement;
  viewGround: (x: number, y: number) => { x: number; z: number };
};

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
    drawMinimap(this.canvas, state, orientations[this.turn]);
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
    return { x: c * u + s * v, z: s * u - c * v };
  }
}

function drawMinimap(
  mini: HTMLCanvasElement,
  state: MinimapState,
  { c, s }: (typeof orientations)[number],
) {
  const {
    growth,
    remaining,
    enemies,
    enemyInfo,
    current,
    details,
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
  ctx.beginPath();
  for (let z = -HALF_MAP; z <= HALF_MAP; z += 2)
    ctx.lineTo(px(riverX(z) - riverHalfWidth(z)), pz(z));
  for (let z = HALF_MAP; z >= -HALF_MAP; z -= 2)
    ctx.lineTo(px(riverX(z) + riverHalfWidth(z)), pz(z));
  ctx.closePath();
  ctx.fill();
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
  for (let i = 0; i < enemies.length; i += 8) {
    if (enemies[i + 3] <= 0) continue;
    const kind = enemyInfo[(i / 8) * 3];
    // Only show active raiders. Workers, buildings and recruits waiting
    // inside the rival town stay off the map.
    if (
      kind === 1 ||
      kind === 5 ||
      enemySite(kind) ||
      rival[taskAt(i / 8)] === 14
    )
      continue;
    ctx.fillStyle = "#ed6453";
    ctx.beginPath();
    ctx.arc(px(enemies[i]), pz(enemies[i + 1]), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < current.length / 4; i++) {
    if (combatState[i * 4] <= 0) continue;
    ctx.fillStyle = selected.has(i)
      ? "#ffe1a0"
      : details[i * 5] === 1
        ? "#e1af55"
        : "#75d3c4";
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
    ctx.fillStyle = buildingState[i + 3] >= 1 ? "#dfc894" : "#b69159";
    const size =
      ((buildingState[i] === 3
        ? state.bridgeSpan(i / 4)
        : BUILDINGS[buildingState[i]].half * 2) /
        MAP_SIZE) *
      w;
    const depth = buildingState[i] === 3 ? (5 / MAP_SIZE) * h : size;
    ctx.save();
    ctx.translate(px(buildingState[i + 1]), pz(buildingState[i + 2]));
    ctx.rotate(buildingRotations[i / 4] ?? 0);
    ctx.fillRect(-size / 2, -depth / 2, size, depth);
    ctx.restore();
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
}
