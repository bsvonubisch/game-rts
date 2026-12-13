import { Scene } from "@babylonjs/core/scene";
import { roadBridge } from "./modern-streets";
import { C, Sculpt } from "./clay";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { bridgeDeck, bridgeTop, bridgeSurface } from "../world/bridge-profile";
export { bridgeDeck, bridgeSurface } from "../world/bridge-profile";
const originals = new WeakMap<Mesh, number[]>();
const fitted = new WeakMap<TransformNode, string>();
export function fitBridge(
  root: TransformNode,
  x: number,
  z: number,
  angle: number,
  age: number,
  span = 12,
) {
  const key = [x, z, angle, age, span].join();
  if (fitted.get(root) === key) return;
  fitted.set(root, key);
  for (const mesh of (root instanceof Mesh
    ? [root]
    : root.getChildMeshes()) as Mesh[]) {
    let original = originals.get(mesh);
    if (!original) {
      original = Array.from(
        mesh.getVerticesData(VertexBuffer.PositionKind) || [],
      );
      originals.set(mesh, original);
    }
    if (!original.length) continue;
    const p = original.slice(),
      normals: number[] = [];
    for (let i = 0; i < p.length; i += 3)
      p[i + 1] +=
        bridgeSurface(p[i], p[i + 2], x, z, angle, age, undefined, span) -
        bridgeTop(p[i], age, span);
    mesh.setVerticesData(VertexBuffer.PositionKind, p, true);
    VertexData.ComputeNormals(p, mesh.getIndices()!, normals);
    mesh.setVerticesData(VertexBuffer.NormalKind, normals, true);
    mesh.refreshBoundingInfo();
  }
}
export function createClayBridge(scene: Scene, age = 0, span = 12) {
  if (age >= 6) return roadBridge(scene, span);
  const half = span / 2;
  const deck = (x: number) => bridgeDeck(x, span);
  const s = new Sculpt(scene);
  if (age === 0) {
    // A compacted-earth causeway, edged with low clay berms and river stones.
    for (let i = 0; i < span * 2; i++) {
      const x = -half + 0.25 + i * 0.5,
        y = bridgeTop(x, 0, span);
      s.box(i % 3 ? "#a98c5c" : "#af9464", x, y - 0.55, 0, 0.52, 1.1, 5);
      for (const side of [-1, 1]) {
        s.rock(
          i % 2 ? "#9c885f" : "#a28c62",
          x,
          y - 0.18,
          side * 2.35,
          0.67,
          0.5,
          0.5,
          i,
        );
        if (i % 4 === 0)
          s.rock("#b5a587", x, y + 0.03, side * 2.32, 0.27, 0.15, 0.25, i);
      }
      if (i % 2 === 0)
        s.rock(
          "#c0ab7c",
          x,
          y + 0.015,
          Math.sin(i * 2.4) * 1.5,
          0.15,
          0.05,
          0.18,
          i,
        );
    }
    return s.finish("Stone Age earthen causeway");
  }
  if (age >= 2) {
    const slabs = Math.ceil(span / 0.76),
      step = span / slabs;
    for (let i = 0; i < slabs; i++) {
      const x = -half + (i + 0.5) * step,
        y = deck(x);
      s.box(
        i % 2 ? "#aaa699" : "#b8b2a1",
        x,
        y - 0.08,
        0,
        step + 0.02,
        0.32,
        5,
      );
      for (const z of [-2.4, 2.4]) {
        if (age >= 5) {
          const iron = "#384f55";
          s.box(iron, x, y - 0.08, z, 0.8, 0.44, 0.36);
          s.box(iron, x, y + 1.25, z, 0.8, 0.15, 0.17);
          s.log(
            iron,
            [x - 0.4, y + (i % 2 ? 0.1 : 1.26), z],
            [x + 0.4, y + (i % 2 ? 1.26 : 0.1), z],
            0.095,
          );
          s.ball("#b99861", x + 0.37, y + 1.25, z, 0.22, 0.21, 0.23, 6);
          continue;
        }
        s.rock("#aaa699", x, y + 0.33, z, 0.78, 0.85, 0.45, i);
        s.log(
          "#c5bca8",
          [x - 0.38, y + 0.78, z],
          [x + 0.38, y + 0.78, z],
          0.17,
        );
      }
    }
    for (const x of [-half + 0.8, half - 0.8])
      for (const z of [-2.2, 2.2])
        s.rock("#969b91", x, -0.02, z, 1.35, 1.1, 0.8, x);
    if (age >= 3) {
      for (const x of [-half + 1.06, half - 1.06])
        for (const z of [-2.4, 2.4]) {
          const h = deck(x);
          if (age >= 4) {
            s.box("#ddba86", x, h + 0.85, z, 0.73, 1.83, 0.73);
            s.box("#f1dfb5", x, h + 1.79, z, 0.92, 0.21, 0.92);
            s.box("#354847", x, h + 2.25, z, 0.58, 0.82, 0.58);
            for (const a of [0, Math.PI / 2])
              s.box("#ffd684", x, h + 2.24, z, 0.42, 0.55, 0.62).rotation.y = a;
            s.ball("#217269", x, h + 2.71, z, 0.91, 0.35, 0.91, 6);
            s.ball(C.straw, x, h + 2.94, z, 0.22, 0.28, 0.22);
            continue;
          }
          s.box("#bda988", x, h + 0.85, z, 0.69, 1.8, 0.69);
          s.box(C.wood, x, h + 1.79, z, 0.81, 0.19, 0.81);
          s.ball("#267d77", x, h + 2.01, z, 0.65, 0.64, 0.65, 6);
          s.ball(C.straw, x, h + 2.32, z, 0.21, 0.23, 0.21, 5);
        }
      for (const z of [-2.44, 2.44])
        for (
          let i = -Math.floor((half - 1.95) / 0.67);
          i <= Math.floor((half - 1.95) / 0.67);
          i++
        ) {
          const x = i * 0.67;
          s.box(
            i % 2 ? "#bca99a" : "#d6c3a9",
            x,
            deck(x) - 0.27,
            z,
            0.65,
            0.51,
            0.51,
          );
        }
      return s.finish("Medieval masonry bridge");
    }
    return s.finish("Iron stone bridge");
  }
  const boards = Math.ceil(span / 0.45);
  for (let i = 0; i < boards; i++) {
    const x = -half + ((i + 0.5) * span) / boards,
      y = deck(x);
    s.log(i % 3 ? C.woodLight : C.wood, [x, y, -2.5], [x, y, 2.5], 0.23);
  }
  for (const z of [-2.57, 2.57]) {
    const bays = Math.ceil((span - 0.8) / 2.8),
      bay = (span - 0.8) / bays;
    for (let i = 0; i <= bays; i++) {
      const x = -half + 0.4 + i * bay,
        y = deck(x);
      s.log(C.wood, [x, -0.55, z], [x, y + 1.05, z], 0.13);
      s.ring(age ? "#b47b3d" : C.straw, x, y + 0.8, z, 0.29, 0.05);
      s.ring(C.straw, x, y + 0.68, z, 0.29, 0.05);
    }
    for (let i = 0; i < bays * 5; i++) {
      const x = -half + 0.4 + (i * bay) / 5,
        next = x + bay / 5;
      for (const h of [0.48, 0.91])
        s.log(
          C.woodLight,
          [x, deck(x) + h, z],
          [next, deck(next) + h, z],
          0.065,
        );
    }
    for (let i = 0; i < span; i++) {
      const x = -half + i;
      s.log(
        C.wood,
        [x, deck(x) - 0.27, z],
        [x + 1, deck(x + 1) - 0.27, z],
        0.15,
      );
    }
  }
  for (const x of [-half + 0.3, half - 0.3])
    for (const z of [-2.4, 2.4])
      s.rock(C.stone, x, 0.13, z, 1.1, 0.7, 1.1, x + z);
  return s.finish("clay timber bridge");
}
