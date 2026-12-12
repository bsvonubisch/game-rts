import { height } from "./world";
export function bridgeDeck(x: number, span = 12) {
  return (
    0.48 + 0.26 * Math.cos((Math.min(span / 2, Math.abs(x)) * Math.PI) / span)
  );
}
export const bridgeTop = (x: number, age: number, span = 12) =>
  bridgeDeck(x, span) + (age === 1 ? 0.23 : 0.08);
export function bridgeSurface(
  localX: number,
  localZ: number,
  x: number,
  z: number,
  angle: number,
  age: number,
  ground = height,
  span = 12,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    wx = x + localX * c + localZ * s,
    wz = z - localX * s + localZ * c;
  const terrain = ground(wx, wz),
    t = Math.max(0, Math.min(1, (Math.abs(localX) - (span / 2 - 2.8)) / 2.9));
  const blend = 1 - t * t * (3 - 2 * t);
  return terrain + Math.max(0, bridgeTop(localX, age, span) - terrain) * blend;
}
