import { enemySite } from "../game/rival";
import { EDGE, HALF_MAP, MAP_SIZE } from "../world/map-size";
import { riverX, resources } from "../world/world";
import { BUILDINGS } from "../game/buildings";
type MinimapState = {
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
  camera: { alpha: number };
  canvas: HTMLCanvasElement;
  viewGround: (x: number, y: number) => { x: number; z: number };
};
// Fit the full square even on a diagonal and invert the last frame the player saw.
function fit(angle: number) {
  return 1 / (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)));
}
export function minimapTarget(
  mini: HTMLCanvasElement,
  clientX: number,
  clientY: number,
) {
  const rect = mini.getBoundingClientRect();
  const angle = Number(mini.dataset.angle ?? 0),
    c = Math.cos(angle),
    s = Math.sin(angle);
  const dx =
    (((clientX - rect.left - mini.clientLeft) / mini.clientWidth - 0.5) *
      MAP_SIZE) /
    fit(angle);
  const dy =
    (((clientY - rect.top - mini.clientTop) / mini.clientHeight - 0.5) *
      MAP_SIZE) /
    fit(angle);
  const x = dx * c + dy * s,
    z = dx * s - dy * c;
  return Math.max(Math.abs(x), Math.abs(z)) > HALF_MAP ? null : { x, z };
}
export function drawMinimap(mini: HTMLCanvasElement, state: MinimapState) {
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
    camera,
    canvas,
    viewGround,
  } = state;
  const miniCtx = mini.getContext("2d")!;
  const ctx = miniCtx,
    w = 224,
    h = w;
  const px = (x: number) => ((x + HALF_MAP) / MAP_SIZE) * w,
    pz = (z: number) => ((HALF_MAP - z) / MAP_SIZE) * h;
  const angle = camera.alpha + Math.PI / 2,
    scale = fit(angle);
  mini.dataset.angle = String(angle);
  document.getElementById("north-pointer")!.style.transform =
    "rotate(" + angle + "rad)";
  ctx.clearRect(0, 0, mini.width, mini.height);
  ctx.save();
  ctx.translate(mini.width / 2, mini.height / 2);
  ctx.rotate(angle);
  ctx.scale((scale * mini.width) / w, (scale * mini.height) / h);
  ctx.translate(-w / 2, -h / 2);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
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
  ctx.strokeStyle = "#86b3ac";
  ctx.lineWidth = (6.4 * w) / MAP_SIZE;
  ctx.beginPath();
  for (let z = -HALF_MAP; z <= HALF_MAP; z += 2) {
    if (z === -HALF_MAP) ctx.moveTo(px(riverX(z)), pz(z));
    else ctx.lineTo(px(riverX(z)), pz(z));
  }
  ctx.stroke();
  for (const [resourceId, o] of resources.entries()) {
    if (growth[resourceId] < 0 || remaining[resourceId] <= 0.001) continue;
    ctx.fillStyle =
      o.kind === "tree"
        ? "#294837"
        : o.kind === "bronze"
          ? "#cf954a"
          : o.kind === "iron"
            ? "#c5d3d0"
            : "#9a9c83";
    ctx.beginPath();
    ctx.arc(px(o.x), pz(o.z), o.kind === "tree" ? 2.2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < enemies.length; i += 8) {
    if (enemies[i + 3] <= 0) continue;
    const kind = enemyInfo[(i / 8) * 3];
    if (enemySite(kind)) {
      const x = px(enemies[i]),
        z = pz(enemies[i + 1]),
        r = kind === 8 ? 5 : 3.5;
      ctx.fillStyle = "#a63827";
      ctx.fillRect(x - r, z - r, r * 2, r * 2);
      ctx.strokeStyle = "#ffae7f";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - r, z - r, r * 2, r * 2);
      continue;
    }
    ctx.fillStyle = kind === 1 ? "#ea9c76" : "#ed6453";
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
    const size = ((BUILDINGS[buildingState[i]].half * 2) / MAP_SIZE) * w;
    const depth = buildingState[i] === 3 ? (5 / MAP_SIZE) * h : size;
    ctx.save();
    ctx.translate(px(buildingState[i + 1]), pz(buildingState[i + 2]));
    ctx.rotate(buildingRotations[i / 4] ?? 0);
    ctx.fillRect(-size / 2, -depth / 2, size, depth);
    ctx.restore();
  }

  ctx.strokeStyle = "#f0dfa0";
  ctx.lineWidth = 1.2 / scale;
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
  ctx.restore();
}
