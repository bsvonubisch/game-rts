import { height } from "./world";
export const BRIDGE_HALF_LENGTH = 6.1;
export function bridgeDeck(x: number) {
  return 0.48 + 0.26 * Math.cos((Math.min(6, Math.abs(x)) * Math.PI) / 12);
}
export const bridgeTop = (x: number, age: number) =>
  bridgeDeck(x) + (age === 1 ? 0.23 : 0.08);
export function bridgeSurface(
  localX: number,
  localZ: number,
  x: number,
  z: number,
  angle: number,
  age: number,
  ground = height,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    wx = x + localX * c + localZ * s,
    wz = z - localX * s + localZ * c;
  const terrain = ground(wx, wz),
    t = Math.max(
      0,
      Math.min(1, (Math.abs(localX) - 3.2) / (BRIDGE_HALF_LENGTH - 3.2)),
    );
  const blend = 1 - t * t * (3 - 2 * t);
  return terrain + Math.max(0, bridgeTop(localX, age) - terrain) * blend;
}
