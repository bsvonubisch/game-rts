import { field } from "../world/river";
import { BUILDINGS, halfWidth } from "./buildings";

// Preserve the simulation's trip time. Spend the middle 30% exchanging goods
// while the harbor turntable puts the locomotive at the front for its return.
const ramp = (t: number, start: number, end: number) => {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
};
export const atPier = (p: number) => p >= 0.35 && p <= 0.65;
export const coastProgress = (p: number) => ramp(p, 0, 0.35) - ramp(p, 0.65, 1);

export function harborMotion(p: number) {
  const t = (p - 0.35) / 0.3;
  const angle = Math.PI * ramp(t, 0.29, 0.71);
  const hoist =
    ramp(t, 0.025, 0.17) -
    ramp(t, 0.36, 0.48) +
    ramp(t, 0.52, 0.64) -
    ramp(t, 0.83, 0.975);
  const ship = ramp(t, 0.17, 0.36) - ramp(t, 0.64, 0.83);
  // Coordinates relative to the center of the turntable.
  const x = (t < 0.5 ? -1.75 : 1.75) * (1 - ship);
  const z = 10.25 * ship;
  const lift = 2.35 * hoist + 0.76 * ship;
  return { angle, x, z, lift };
}

export function freightPier(east: boolean) {
  return { x: east ? 171 : -171, z: (east ? field.rivalZ : field.homeZ) - 18 };
}

// The public trunk passes under existing foundations. The surface spur and
// the train use this same polyline, even after a terminal is relocated.
export function coastalRoute(data: Float32Array, id: number, east: boolean) {
  const pier = freightPier(east),
    sign = east ? 1 : -1;
  const x = data[id * 4 + 1],
    z = data[id * 4 + 2];
  const elbow = sign * Math.max(151, Math.min(164, sign * x + 6));
  const coords = [
    [x, z],
    ...(z === pier.z
      ? []
      : [
          [elbow, z],
          [elbow, pier.z],
        ]),
    [pier.x, pier.z],
  ];
  let distance = 0;
  const points: {
    x: number;
    z: number;
    yaw: number;
    distance: number;
    under: boolean;
  }[] = [];
  for (let k = 1; k < coords.length; k++) {
    const [a, b] = coords[k - 1],
      dx = coords[k][0] - a,
      dz = coords[k][1] - b;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    const n = Math.ceil(length);
    for (let i = 0; i < n; i++) {
      const px = a + (dx * i) / n,
        pz = b + (dz * i) / n;
      let under = false;
      for (let j = 0; j < data.length; j += 4) {
        const kind = data[j];
        if (data[j + 3] < 0 || kind === 29 || kind === 11 || j === id * 4)
          continue;
        if (
          Math.abs(data[j + 1] - px) < halfWidth(kind) + 0.6 &&
          Math.abs(data[j + 2] - pz) < (BUILDINGS[kind]?.half ?? 2) + 0.6
        ) {
          under = true;
          break;
        }
      }
      points.push({
        x: px,
        z: pz,
        yaw: Math.atan2(dx, dz),
        distance: distance + (length * i) / n,
        under,
      });
    }
    distance += length;
  }
  points.push({ ...pier, distance, yaw: (sign * Math.PI) / 2, under: false });
  return {
    pier,
    points,
    distance,
    turns: coords.length - 2,
    tunnels: points.filter((p, i) => p.under && !points[i - 1]?.under).length,
  };
}
