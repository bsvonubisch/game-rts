import { BUILD_LIMIT } from "./map-size";
import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt } from "../art/clay";
import { height, isBlocked } from "./world";

// Small, opaque clay clusters share four geometries and one material. No grass
// alpha cards, individual shadows or per-frame animation are required.
export function createMeadowDetails(scene: Scene) {
  const templates: Mesh[] = [];
  for (let kind = 0; kind < 4; kind++) {
    const sculpt = new Sculpt(scene);
    if (kind < 2)
      for (let j = 0; j < (kind ? 5 : 7); j++) {
        const a = j * 2.4,
          tall = kind === 0;
        const m = sculpt.ball(
          ["#738b43", "#99a75a", "#a9b371"][j % 3],
          Math.sin(a) * 0.16,
          tall ? 0.22 + (j % 3) * 0.04 : 0.17,
          Math.cos(a) * 0.16,
          tall ? 0.07 : 0.15,
          tall ? 0.48 + (j % 3) * 0.09 : 0.35,
          tall ? 0.095 : 0.3,
          2,
        );
        m.rotation.z = Math.sin(a) * 0.35;
        m.rotation.x = Math.cos(a) * 0.35;
      }
    else if (kind === 2)
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4;
        sculpt.ball(
          j % 2 ? "#9aa566" : "#7d924e",
          Math.cos(a) * 0.24,
          0.09,
          Math.sin(a) * 0.24,
          0.24,
          0.09,
          0.3,
          2,
        );
        if (j === 0) sculpt.ball("#c9bd84", 0.1, 0.2, 0.03, 0.09, 0.1, 0.09, 2);
      }
    else
      for (let j = 0; j < 3; j++)
        sculpt.rock(
          j % 2 ? "#b8ab8e" : "#96967b",
          Math.sin(j * 2.4) * 0.23,
          0.035,
          Math.cos(j * 2.4) * 0.23,
          0.18 + j * 0.035,
          0.12,
          0.17,
          j,
        );
    const t = sculpt.finish(
      [
        "fine meadow blades",
        "broad meadow leaves",
        "clover and tiny flowers",
        "scattered clay pebbles",
      ][kind],
    );
    t.setEnabled(false);
    templates.push(t);
  }
  const result: ReturnType<Mesh["createInstance"]>[] = [];
  let seed = 98461;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  for (let i = 0; i < 4500; i++) {
    const x = (2 * rand() - 1) * BUILD_LIMIT,
      z = (2 * rand() - 1) * BUILD_LIMIT;
    if (isBlocked(x, z)) continue;
    const kind = i % 13 < 7 ? 0 : i % 13 < 10 ? 1 : i % 13 < 12 ? 2 : 3;
    const m = templates[kind].createInstance("meadow detail");
    m.position.set(x, height(x, z), z);
    m.rotation.y = rand() * Math.PI * 2;
    m.scaling.setAll(0.65 + rand() * 0.65);
    m.metadata = { detailDistance: 78 + (i % 13) };
    m.isPickable = false;
    m.freezeWorldMatrix();
    result.push(m);
  }
  return result;
}
