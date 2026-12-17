import { curved, mergeClay } from "./detail";
import { Scene } from "@babylonjs/core/scene";
import "@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { clayTexture, claySurface } from "./clay-texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";

import { factionColors } from "../game/colors";
export const C = {
  skin: "#dcaa70",
  hair: "#60412e",
  cloth: factionColors[0],
  amber: "#d99a32",
  leather: "#775339",
  wood: "#986a43",
  woodLight: "#b58756",
  straw: "#e1ae4f",
  strawLight: "#efbf60",
  wall: "#d9c4a0",
  stone: "#a49d99",
  dark: "#493a2b",
  leaf: "#93a54f",
  leafLight: "#b3bd61",
  leafDark: "#738b43",
  grass: "#8b9b54",
};
const materials = new WeakMap<Scene, StandardMaterial>();
export function clayMaterial(scene: Scene) {
  let m = materials.get(scene);
  if (m) return m;
  m = new StandardMaterial("matte sculpted clay", scene);
  m.diffuseColor = Color3.White();
  m.specularColor = Color3.Black();
  m.diffuseTexture = clayTexture(scene);
  materials.set(scene, m);
  return m;
}
export function paint(mesh: Mesh, color: string, scene: Scene) {
  const c = Color3.FromHexString(color),
    p = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  const colors: number[] = [];
  for (let i = 0; i < p.length; i += 3) {
    const n = 0.97 + 0.03 * Math.sin(p[i] * 19 + p[i + 1] * 23 + p[i + 2] * 17);
    colors.push(c.r * n, c.g * n, c.b * n, 1);
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, colors);
  const uv = mesh.getVerticesData(VertexBuffer.UVKind),
    tile = claySurface(color);
  if (uv) {
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = 0.01 + (tile % 2) * 0.5 + uv[i] * 0.48;
      uv[i + 1] = 0.01 + Math.floor(tile / 2) * 0.5 + uv[i + 1] * 0.48;
    }
    mesh.setVerticesData(VertexBuffer.UVKind, uv);
  }
  mesh.material = clayMaterial(scene);
  mesh.isPickable = false;
  return mesh;
}
// Small rounded primitives are baked into a single vertex-colored mesh per static asset/rig part.
export class Sculpt {
  parts: Mesh[] = [];
  constructor(
    public scene: Scene,
    public readonly team = C.cloth,
  ) {}
  add(m: Mesh, c: string, x: number, y: number, z: number) {
    paint(m, c, this.scene);
    m.position.set(x, y, z);
    this.parts.push(m);
    return m;
  }
  ball(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    segments = 8,
  ) {
    // Small accents need fewer rings than heads or architectural curves.
    // Even segment counts retain the equator and all four radial extrema.
    const size = Math.max(w, h, d);
    segments = Math.min(
      segments,
      size <= 0.2 ? 2 : size <= 0.4 ? 4 : size <= 0.75 ? 6 : segments,
    );
    const m = this.add(
      MeshBuilder.CreateSphere(
        "clay form",
        { diameter: 1, segments },
        this.scene,
      ),
      c,
      x,
      y,
      z,
    );
    curved(m, segments + 2, 2 * (segments + 2));
    m.scaling.set(w, h, d);
    return m;
  }
  box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return this.add(
      MeshBuilder.CreateBox(
        "timber panel",
        { width: w, height: h, depth: d },
        this.scene,
      ),
      c,
      x,
      y,
      z,
    );
  }
  log(c: string, a: number[], b: number[], r: number) {
    const av = Vector3.FromArray(a),
      bv = Vector3.FromArray(b),
      v = bv.subtract(av);
    const m = this.add(
      MeshBuilder.CreateCapsule(
        "hand shaped clay",
        {
          height: v.length() + r * 2,
          radius: r,
          tessellation: 8,
          subdivisions: 1,
          capSubdivisions: 2,
        },
        this.scene,
      ),
      c,
      ...(av.add(bv).scale(0.5).asArray() as [number, number, number]),
    );
    curved(m, 5, 8);
    m.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      Vector3.Up(),
      v.normalize(),
      new Quaternion(),
    );
    return m;
  }
  rock(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    seed = 1,
  ) {
    const m = this.add(
      MeshBuilder.CreateIcoSphere(
        "soft quarry stone",
        { radius: 1, subdivisions: 2, flat: false },
        this.scene,
      ),
      c,
      x,
      y,
      z,
    );
    m.scaling.set(w / 2, h / 2, d / 2);
    m.rotation.set(seed * 0.13, seed * 0.7, seed * 0.06);
    return m;
  }
  ring(
    c: string,
    x: number,
    y: number,
    z: number,
    diameter: number,
    thickness: number,
    tessellation = 20,
  ) {
    return this.add(
      MeshBuilder.CreateTorus(
        "clay binding",
        { diameter, thickness, tessellation },
        this.scene,
      ),
      c,
      x,
      y,
      z,
    );
  }
  finish(name: string) {
    const m = mergeClay(this.parts);
    m.name = name;
    m.material = clayMaterial(this.scene);
    m.isPickable = false;
    m.receiveShadows = true;
    this.parts = [];
    return m;
  }
}
