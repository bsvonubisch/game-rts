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
  camera: { target: { x: number; z: number } };
  canvas: HTMLCanvasElement;
  cursorGround: (x: number, y: number) => { x: number; z: number } | null;
};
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
    cursorGround,
  } = state;
  const miniCtx = mini.getContext("2d")!;
  const ctx = miniCtx,
    w = mini.width,
    h = mini.height;
  const px = (x: number) => ((x + HALF_MAP) / MAP_SIZE) * w,
    pz = (z: number) => ((HALF_MAP - z) / MAP_SIZE) * h;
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

  const view: number[][] = [];
  for (const [sx, sy] of [
    [0, 94],
    [canvas.clientWidth, 94],
    [canvas.clientWidth, canvas.clientHeight - 260],
    [0, canvas.clientHeight - 260],
  ]) {
    const hit = cursorGround(sx, sy);
    if (hit) view.push([px(hit.x), pz(hit.z)]);
  }
  ctx.strokeStyle = "#f0dfa0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (view.length === 4) {
    ctx.moveTo(view[0][0], view[0][1]);
    for (const p of view.slice(1)) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
  } else {
    ctx.rect(px(camera.target.x) - 22, pz(camera.target.z) - 16, 44, 32);
  }
  ctx.stroke();
}
