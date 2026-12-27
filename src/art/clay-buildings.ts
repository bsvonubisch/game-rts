import { timberMill, steelVent } from "./modern-industry";
import { steamSawmill } from "./steam-sawmill";
import { industrialBuilding, industrialFlue } from "./industrial-buildings";
import { trackModel } from "./railway";
import { ornament } from "./decorations";
import { decoration } from "../game/buildings";
import { createAcademy } from "./academy";
import {
  medievalBuilding,
  cottageFlue,
  createSawmill,
} from "./medieval-buildings";
import { gunpowderBuilding, gunpowderFlue } from "./gunpowder-buildings";
import { ageBuilding } from "./age-buildings";
import { airWatch } from "./air-watch";
import { silo } from "./silo";
import { radarStation } from "./radar";
import { BUILDINGS, halfWidth } from "../game/buildings";
import { createStoneBuilding } from "./stone-buildings";
import { createIronBuilding, ironHouseChimney } from "./iron-buildings";
import { createStable, workshopChimney } from "./stable";
import { createBronzeBuilding } from "./bronze-buildings";
import { createDefenseTower } from "./defense-tower";
import { createStoneCivic } from "./stone-civic";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { C, Sculpt } from "./clay";
import { modernBuilding } from "./modern-buildings";
import { createClayBridge } from "./clay-bridge";
import { createLodge, createMine } from "./workplaces";

import { createDrill, oilWell } from "./oil";

// Both towns use the same roof, footprint orientation and age silhouettes.
export function buildingShell(
  scene: Scene,
  kind: number,
  age: number,
  connections = 0,
  team?: string,
  arms?: number[],
) {
  if (kind === 37) return oilWell(scene, team);
  if (kind === 29) return trackModel(scene, connections, age);
  if (age >= 6) return modernBuilding(scene, kind, connections, team, arms);
  if (kind === 20) return ornament(scene, kind, team);
  if (age >= 5 && kind !== 10 && kind !== 11)
    return industrialBuilding(scene, kind, team);
  if (decoration(kind)) return ornament(scene, kind, team);
  if (age >= 4 && kind !== 10 && kind !== 11)
    return gunpowderBuilding(scene, kind, team);
  if (kind === 15) return createAcademy(scene, age);
  if (age >= 3 && (kind <= 5 || kind === 13))
    return medievalBuilding(scene, kind, team);
  if (kind >= 9) return ageBuilding(scene, kind, age, connections, team, arms);
  if (kind === 6) return createStable(scene, age);
  if (age >= 2) return createIronBuilding(scene, kind, connections, team);
  if (kind === 5) return createDefenseTower(scene, age, team);
  if (age === 0 && (kind === 2 || kind === 4))
    return createStoneCivic(scene, kind, team);
  return age
    ? createBronzeBuilding(scene, kind, team)
    : createStoneBuilding(scene, kind, team);
}

// Both towns use the same moving parts and age-specific silhouettes.
export function createWorkplace(scene: Scene, kind: number, age: number) {
  if (kind === 37) return createDrill(scene, age);
  return kind === 36
    ? airWatch(scene)
    : kind === 35
      ? silo(scene)
      : kind === 34
        ? radarStation(scene, age)
        : kind === 14
          ? age >= 6
            ? timberMill(scene)
            : age >= 5
              ? steamSawmill(scene)
              : createSawmill(scene, age)
          : kind === 7
            ? createLodge(scene, age)
            : kind === 8 || kind === 23
              ? createMine(scene, age, kind === 23)
              : undefined;
}

export function createClayBuilding(
  scene: Scene,
  shadows: ShadowGenerator,
  kind: number,
  age = 0,
  connections = 0,
  span = 12,
  arms?: number[],
) {
  const root = new TransformNode("clay building " + kind, scene),
    shell = new TransformNode("building shell", scene),
    scaffold = new TransformNode("building scaffold", scene);
  shell.parent = root;
  scaffold.parent = root;
  if (kind === 3) {
    const mesh = createClayBridge(scene, age, span);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
    return { root, shell, scaffold };
  }
  const h = BUILDINGS[kind].half,
    w = halfWidth(kind);
  // Foundations follow the existing collision footprint, without a concrete slab.
  const workplace = createWorkplace(scene, kind, age);
  if (workplace) {
    for (const mesh of [workplace.model, ...workplace.parts]) {
      mesh.parent = shell;
      shadows.addShadowCaster(mesh);
    }
  } else {
    const mesh = buildingShell(scene, kind, age, connections, undefined, arms);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
  }
  const frame = new Sculpt(scene);
  for (const x of [-w + 0.2, w - 0.2])
    for (const z of [-h + 0.2, h - 0.2])
      frame.log(C.wood, [x, 0, z], [x, kind === 5 ? 5.4 : 3.7, z], 0.085);
  for (const z of [-h + 0.2, h - 0.2])
    frame.log(C.woodLight, [-w + 0.2, 3, z], [w - 0.2, 3, z], 0.08);
  const fm = frame.finish("clay construction frame");
  fm.parent = scaffold;
  if (decoration(kind)) fm.scaling.y = kind === 21 ? 0.27 : 0.65;
  shadows.addShadowCaster(fm);
  const chimney =
    age >= 6
      ? kind === 18
        ? steelVent()
        : undefined
      : age >= 5
        ? industrialFlue(kind)
        : age >= 4
          ? gunpowderFlue(kind)
          : age < 2
            ? undefined
            : kind === 0
              ? age >= 3
                ? cottageFlue
                : ironHouseChimney
              : kind === 6
                ? workshopChimney
                : undefined;
  return { root, shell, scaffold, chimney, workplace };
}
