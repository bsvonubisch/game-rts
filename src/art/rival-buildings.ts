import { buildingShell } from "./clay-buildings";
import { rivalRole } from "../game/rival";
import type { Scene } from "@babylonjs/core/scene";
import { C, Sculpt } from "./clay";

export const factionColors = ["#138e8c", "#de4036", "#9f52ee", "#f59d19"];
const ivory = "#f8e6b9";
// Front corner standards are instanced per side. Tilt the fabric so it
// remains readable from above as well as from the street.
export function rivalStandard(scene: Scene, side = 1) {
  const s = new Sculpt(scene);
  const color = factionColors[side];
  s.log(C.wood, [0, 0, 0], [0, 4.14, 0], 0.085);
  s.ball(ivory, 0, 4.14, 0, 0.2, 0.2, 0.2);
  for (let i = 0; i < 4; i++) {
    const x = 0.22 + 0.4 * i;
    const z = [0, 0.12, 0.13, 0][i];
    const y = 3.48 - 0.06 * i;
    const cloth = s.box(color, x, y, z, 0.44, 1.08, 0.12);
    cloth.rotation.x = -0.44;
    cloth.rotation.y = [-0.34, -0.16, 0.16, 0.34][i];
  }
  const stripe = s.box(ivory, 0.32, 3.46, 0.04, 0.14, 1.1, 0.19);
  stripe.rotation.x = -0.44;
  return s.finish("rival banner");
}
export function rivalBuilding(
  scene: Scene,
  kind: number,
  age: number,
  team: string,
) {
  return buildingShell(scene, rivalRole(kind), age, kind === 22 ? 3 : 0, team);
}
