import { buildingShell } from "./clay-buildings";
import { rivalRole } from "../game/rival";
import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

const red = "#ae422b",
  ivory = "#f8e6b9";
function pennant(s: Sculpt, x: number, y: number, z: number) {
  s.log(C.wood, [x, 0, z], [x, y + 0.18, z], 0.085);
  s.box(red, x + 0.44, y - 0.2, z, 0.86, 0.54, 0.08);
  s.box(ivory, x + 0.4, y - 0.19, z + 0.055, 0.23, 0.23, 0.04).rotation.z =
    Math.PI / 4;
}

// A separate pennant keeps ownership visible without tinting role colors.
export function rivalStandard(scene: Scene) {
  const s = new Sculpt(scene);
  pennant(s, -2.63, 4.85, 2.75);
  return s.finish("rival banner");
}
export function rivalBuilding(scene: Scene, kind: number, age: number) {
  return buildingShell(scene, rivalRole(kind), age, kind === 22 ? 3 : 0);
}
