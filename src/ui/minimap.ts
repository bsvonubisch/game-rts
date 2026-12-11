import { riverX, obstacles, resources } from "../world/world";
import { BUILDINGS } from "../game/buildings";
type MinimapState = {
  growth: Float32Array;
  remaining: Float32Array;
  enemies: Float32Array;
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
  const px = (x: number) => ((x + 56) / 112) * w,
    pz = (z: number) => ((56 - z) / 112) * h;
  ctx.fillStyle = "#4c6243";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#728a6c";
  for (let i = 0; i < 30; i++) {
    const x = Math.sin(i * 17) * 55,
      z = Math.cos(i * 23) * 55;
    ctx.beginPath();
    ctx.ellipse(px(x), pz(z), 18, 10, i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "#86b3ac";
  ctx.lineWidth = 11;
  ctx.beginPath();
  for (let z = -56; z <= 56; z += 2) {
    if (z === -56) ctx.moveTo(px(riverX(z)), pz(z));
    else ctx.lineTo(px(riverX(z)), pz(z));
  }
  ctx.stroke();
  ctx.fillStyle = "#c1b087";
  ctx.fillRect(px(riverX(13)) - 9, pz(13) - 4, 18, 8);
  for (const o of obstacles) {
    const resourceId = resources.findIndex(
      (r) => r.obstacleIndex === obstacles.indexOf(o),
    );
    if (
      resourceId >= 0 &&
      (growth[resourceId] < 0 ||
        (o.kind !== "tree" && remaining[resourceId] <= 0.001))
    )
      continue;
    ctx.fillStyle =
      o.kind === "tree"
        ? "#294837"
        : o.kind === "bronze"
          ? "#cf954a"
          : o.kind === "iron"
            ? "#c5d3d0"
            : "#9a9c83";
    ctx.beginPath();
    ctx.arc(
      px(o.x),
      pz(o.z),
      o.kind === "hut"
        ? 4
        : o.kind === "tree"
          ? remaining[resourceId] <= 0.001
            ? 1 + growth[resourceId] * 2
            : 3
          : 3.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  for (let i = 0; i < enemies.length; i += 8) {
    if (enemies[i + 3] <= 0) continue;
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
    const size = ((BUILDINGS[buildingState[i]].half * 2) / 112) * w;
    ctx.save();
    ctx.translate(px(buildingState[i + 1]), pz(buildingState[i + 2]));
    ctx.rotate(-(buildingRotations[i / 4] ?? 0));
    ctx.fillRect(-size / 2, -size / 2, size, size);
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
