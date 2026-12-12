type Point = { x: number; z: number };
// Project a drag onto the two placement axes. The local X axis is the
// length of the wall and the gate opening is perpendicular to it.
export function wallLine(start: Point, end: Point, angle: number) {
  const dx = end.x - start.x,
    dz = end.z - start.z;
  const u = dx * Math.cos(angle) - dz * Math.sin(angle);
  const v = dx * Math.sin(angle) + dz * Math.cos(angle);
  const across = Math.abs(v) > Math.abs(u);
  const rotation = across ? (angle + Math.PI * 1.5) % (Math.PI * 2) : angle;
  const length = across ? v : u;
  const count = Math.min(32, Math.round(Math.abs(length) / 4) + 1);
  const points = Array.from({ length: count }, (_, i) => ({
    x: start.x + Math.cos(rotation) * i * 4 * Math.sign(length),
    z: start.z - Math.sin(rotation) * i * 4 * Math.sign(length),
  }));
  return { points, rotation: count === 1 ? angle : rotation };
}
