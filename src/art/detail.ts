import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";

// Retain the ring layout of curved parts when baking a clay model. Flat
// panels, seams and hand-built parts keep their original silhouettes.
type Bands = { first: number; rows: number; columns: number };
const layouts = new WeakMap<Mesh, Bands[]>();
export function curved(part: Mesh, rows: number, columns: number) {
  if (part.getTotalVertices() === (rows + 1) * (columns + 1))
    layouts.set(part, [{ first: 0, rows, columns }]);
}

export function mergeClay(parts: Mesh[], originals = parts) {
  const bands: Bands[] = [];
  let offset = 0;
  for (const part of originals) {
    for (const band of layouts.get(part) ?? [])
      bands.push({ ...band, first: offset + band.first });
    offset += part.getTotalVertices();
  }
  const mesh = Mesh.MergeMeshes(parts, true, true)!;
  if (bands.length && mesh.getTotalVertices() === offset)
    layouts.set(mesh, bands);
  return mesh;
}

// Collapse alternate rings on the *shared template*, once. Re-index the
// existing faces to preserve winding, colors and the clay texture atlas.
export function addDistantModel(mesh: Mesh) {
  const bands = layouts.get(mesh);
  if (!bands) return;
  layouts.delete(mesh);
  const size = mesh.getTotalVertices();
  const triangles = mesh.getIndices();
  if (size < 100 || !triangles || mesh.getLODLevels().length) return;

  const vertex = Uint32Array.from({ length: size }, (_, i) => i);
  for (const { first, rows, columns } of bands) {
    const stride = columns + 1;
    const stacks = rows <= 4 ? 2 : 4;
    for (let i = 0; i <= rows; i++) {
      // Capsules have two cap rings at each end and a long straight middle.
      const row =
        rows === 5
          ? [0, 2, 2, 3, 3, 5][i]
          : Math.round((Math.round((i * stacks) / rows) * rows) / stacks);
      for (let j = 0; j <= columns; j++) {
        const col = Math.round(j / 2) * 2;
        vertex[first + i * stride + j] = first + row * stride + col;
      }
    }
  }
  const compact = new Int32Array(size).fill(-1),
    keep: number[] = [],
    indices: number[] = [];
  function index(v: number) {
    if (compact[v] === -1) compact[v] = keep.push(v) - 1;
    return compact[v];
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const a = vertex[triangles[i]],
      b = vertex[triangles[i + 1]],
      c = vertex[triangles[i + 2]];
    if (a !== b && a !== c && b !== c)
      indices.push(index(a), index(b), index(c));
  }
  if (!indices.length || keep.length > size * 0.8) return;
  const data = new VertexData();
  data.indices = indices;
  for (const [kind, width] of [
    [VertexBuffer.PositionKind, 3],
    [VertexBuffer.NormalKind, 3],
    [VertexBuffer.ColorKind, 4],
    [VertexBuffer.UVKind, 2],
  ] as const) {
    const source = mesh.getVerticesData(kind);
    if (!source || source.length !== size * width) return;
    const buffer = new Float32Array(keep.length * width);
    let at = 0;
    for (const v of keep)
      for (let j = 0; j < width; j++) buffer[at++] = source[v * width + j];
    data.set(buffer, kind);
  }
  const simple = new Mesh(mesh.name + " distant", mesh.getScene());
  data.applyToMesh(simple);
  simple.material = mesh.material;
  simple.receiveShadows = mesh.receiveShadows;
  simple.isPickable = false;
  mesh.addLODLevel(72, simple);
  mesh.onDisposeObservable.addOnce(() => simple.dispose());
}
