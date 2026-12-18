import type { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { HALF_MAP, MAP_SIZE } from "./map-size";
import { field } from "./river";

// Clip a single water surface to the signed shoreline. Joining river and
// ocean here avoids overlapping, flickering planes at either river mouth.
export function islandWater(scene: Scene) {
  const water = new Mesh("flowing clay river", scene);
  const data = new VertexData();
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    colors: number[] = [];
  const pitch = 1.25,
    steps = Math.ceil(MAP_SIZE / pitch);
  const point = (x: number, z: number) => ({
    x,
    z,
    d:
      Math.max(Math.abs(x), Math.abs(z)) > HALF_MAP
        ? -32
        : field.distance(x, z),
  });
  type Point = ReturnType<typeof point> & { index?: number };
  function vertex(p: Point) {
    if (p.index !== undefined) return p.index;
    const { x, z, d } = p;
    const i = positions.length / 3;
    positions.push(x, -0.12, z);
    normals.push(0, 1, 0);
    uv.push((x + HALF_MAP) / MAP_SIZE, (z + HALF_MAP) / MAP_SIZE);
    const undulation =
      Math.sin(x * 0.49 + Math.sin(z * 0.7) * 1.3) +
      Math.cos(z * 0.8 - x * 0.32);
    const shelf = Math.max(0, 1 + d / (17 + undulation * 2.7)) ** 2;
    const foam =
      Math.max(0, 1 + d / 1.26) ** 2 *
      (0.72 + 0.28 * Math.sin(z * 1.6 + x * 2.7));
    const ford =
      field.channelDistance(x, z) < 0
        ? Math.max(0, Math.min(1, (5.4 - field.fordDistance(z)) / 2))
        : 0;
    const v = 0.96 + 0.04 * Math.sin(z * 0.39 + x * 0.8);
    colors.push(
      v * (0.14 + 0.33 * shelf + 0.36 * ford + 0.48 * foam),
      v * (0.41 + 0.47 * shelf + 0.22 * ford + 0.24 * foam),
      v * (0.55 + 0.28 * shelf + 0.08 * ford + 0.28 * foam),
      1,
    );
    p.index = i;
    return i;
  }
  function triangle(a: Point, b: Point, c: Point) {
    if (a.d >= 0 && b.d >= 0 && c.d >= 0) return;
    if (a.d < 0 && b.d < 0 && c.d < 0) {
      indices.push(vertex(a), vertex(b), vertex(c));
      return;
    }
    const poly: number[] = [];
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      if (p.d < 0) poly.push(vertex(p));
      if (p.d < 0 !== q.d < 0) {
        const t = p.d / (p.d - q.d);
        poly.push(
          vertex({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, d: 0 }),
        );
      }
    }
    for (let k = 2; k < poly.length; k++)
      indices.push(poly[0], poly[k - 1], poly[k]);
  }
  // Continue the sea past the playable boundary when the camera follows a
  // train to the pier. Only two extra strips per side, no extra coastline.
  const axis = [
    -HALF_MAP - 180,
    -HALF_MAP - 12,
    ...Array.from(
      { length: steps + 1 },
      (_, i) => (i * MAP_SIZE) / steps - HALF_MAP,
    ),
    HALF_MAP + 12,
    HALF_MAP + 180,
  ];
  let prev: Point[] = [];
  for (let j = 0; j < axis.length; j++) {
    const row: Point[] = [];
    for (let i = 0; i < axis.length; i++) {
      const p = point(axis[i], axis[j]);
      row.push(p);
      if (!i || !j) continue;
      triangle(prev[i - 1], prev[i], p);
      triangle(prev[i - 1], p, row[i - 1]);
    }
    prev = row;
  }
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  data.uvs = uv;
  data.colors = colors;
  data.applyToMesh(water);
  return water;
}
