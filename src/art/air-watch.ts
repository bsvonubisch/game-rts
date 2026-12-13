import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { AIR_COVER } from "../game/influence";
import type { Scene } from "@babylonjs/core/scene";
import { Sculpt } from "./clay";
import { disc } from "./silo";
import type { WorkplaceModel } from "./workplaces";

const slate = "#364655",
  steel = "#607782",
  stone = "#c3bfad",
  brick = "#a44938",
  clay = "#c95c42",
  ivory = "#f5e3c4",
  glass = "#427588",
  amber = "#ffb535";
const sides = [-1, 1];

// The red canopy ties the watch station to the rest of the garrison.
export function watchBase(s: Sculpt) {
  s.box("#95968b", 0, 0.17, 0, 7.6, 0.34, 7.6);
  s.box(slate, 0, 0.57, -0.36, 6.65, 0.57, 5.43);
  s.box(stone, 0, 1.26, -0.36, 6.23, 1.14, 5.09);
  s.box(steel, 0, 1.89, -0.36, 6.39, 0.24, 5.27);
  s.box(glass, 0, 2.4, -0.36, 5.64, 0.9, 4.52);
  for (const side of sides) {
    for (let i = -2; i <= 2; i++)
      s.box(slate, i * 1.36, 2.4, -0.36 + side * 2.28, 0.14, 0.97, 0.16);
    for (const z of [-2.46, -1.05, 0.38, 1.77])
      s.box(slate, side * 2.82, 2.4, z, 0.16, 0.97, 0.16);
    s.box(steel, side * 2.24, 1.29, 2.19, 1.01, 0.78, 0.19);
    for (let i = 0; i < 4; i++)
      s.box(slate, side * 2.24, 1.02 + i * 0.17, 2.31, 0.86, 0.085, 0.08);
    s.box(stone, side * 3.23, 1.14, 1.71, 0.66, 1.65, 1.31);
    s.box(brick, side * 3.23, 2.01, 1.71, 0.73, 0.2, 1.36);
    s.ball(amber, side * 3.23, 2.23, 1.95, 0.34, 0.33, 0.34);
    s.box(slate, side * 2.73, 0.56, 3.37, 1.78, 0.5, 0.46);
    for (const i of [-1, 0, 1])
      s.box(
        amber,
        side * 2.73 + i * 0.49,
        0.58,
        3.62,
        0.25,
        0.41,
        0.04,
      ).rotation.z = 0.3;
  }
  s.box(slate, 0, 1.29, 2.28, 1.52, 1.29, 0.23);
  s.box(amber, 0, 1.7, 2.412, 0.94, 0.091, 0.035);
  for (let i = 0; i < 3; i++)
    s.box(stone, 0, 0.4 + i * 0.11, 3.34 - i * 0.34, 2, 0.2 + i * 0.22, 0.37);
  s.box(brick, 0, 2.91, -0.36, 6.66, 0.3, 5.41);
  s.box(clay, 0, 3.09, -0.36, 6.4, 0.12, 5.15);
  for (const d of sides) {
    s.box(ivory, d * 2.52, 3.161, -0.36, 0.32, 0.04, 5.14);
    s.box(steel, d * 2.92, 3.31, -2.36, 0.37, 0.38, 0.82);
  }
  disc(s, slate, 3.33, 3.85, 0.42, -0.36);
  disc(s, steel, 3.58, 3.21, 0.17, -0.36);
  s.ring(amber, 0, 3.681, -0.36, 2.73, 0.089);
}
// The preview and both towns share the same red-and-ivory silhouette.
const pivotY = 5.12,
  offset = -0.36;
function mount(s: Sculpt, y: number, z: number) {
  disc(s, slate, y - 1.11, 2.96, 0.64, z, 2.38);
  disc(s, ivory, y - 0.8, 2.36, 0.16, z);
  s.box(slate, 0, y - 0.17, z, 2.37, 1.31, 1.99);
  s.box(brick, 0, y + 0.46, z - 0.36, 2.37, 0.43, 1.24);
  for (const side of sides) {
    const x = side * 1.49;
    s.box(steel, x, y - 0.14, z, 0.95, 1.46, 2.02);
    s.box(clay, x, y + 0.59, z, 1.02, 0.25, 2.08);
    s.box(ivory, x, y + 0.73, z + 0.26, 1.05, 0.06, 0.39);
    s.log(slate, [x, y, z], [side * 1.72, y, z], 0.48);
    s.log(amber, [side * 2.0, y, z], [side * 2.05, y, z], 0.24);
    s.ball(amber, x, y + 0.79, z - 0.73, 0.35, 0.36, 0.35);
  }
  s.box(slate, 0, y + 0.81, z - 0.74, 1.55, 0.5, 0.74);
  s.box("#7ae2db", 0, y + 0.84, z - 0.35, 1.18, 0.23, 0.1);
}

function spinner(s: Sculpt, y: number, z: number, tilt: number) {
  const point = (r: number, d: number, a = 0): [number, number, number] => [
    Math.cos(a) * r,
    y + Math.sin(tilt) * d + Math.cos(tilt) * Math.sin(a) * r,
    z + Math.cos(tilt) * d - Math.sin(tilt) * Math.sin(a) * r,
  ];
  const band = (
    paint: string,
    from: number,
    to: number,
    size: number,
    r = 0,
    a = 0,
  ) => {
    const shape = MeshBuilder.CreateCylinder(
      "Clay band",
      { height: to - from, diameter: size, tessellation: r ? 8 : 16 },
      s.scene,
    );
    s.add(shape, paint, ...point(r, (from + to) / 2, a)).rotation.x =
      Math.PI / 2 - tilt;
  };
  band(slate, 0, 1.36, 1.65);
  band(ivory, 1.17, 1.41, 1.69);
  band(brick, 1.41, 1.67, 1.54);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    band(i % 2 ? "#253747" : steel, 1.6, 3.98, 0.34, 0.47, a);
    band("#172631", 3.98, 4.02, 0.23, 0.47, a);
  }
  band(slate, 2.26, 2.52, 1.37);
  band(slate, 3.32, 3.68, 1.48);
  band(amber, 3.52, 3.67, 1.52);
}

export function watchArray(s: Sculpt) {
  mount(s, pivotY, offset);
  spinner(s, pivotY, offset, 0.65);
}

export function airWatch(scene: Scene): WorkplaceModel {
  const s = new Sculpt(scene);
  watchBase(s);
  const model = s.finish("Air watch");
  mount(s, 0, 0);
  const head = s.finish("Watch turret");
  head.position.set(0, pivotY, offset);
  const tilt = new TransformNode("Watch elevation", scene);
  tilt.parent = head;
  tilt.rotation.x = -0.65;
  spinner(s, 0, 0, 0);
  const rotor = s.finish("Rotating clay cluster");
  rotor.parent = tilt;

  // One reusable set of light streaks per tower. No meshes spawn during a burst.
  s.ball("#fff5ac", 0, 0, 0, 1.04, 1.04, 1.56);
  s.box(amber, 0, 0, 0, 1.71, 0.3, 0.55);
  const flash = s.finish("Watch flash");
  s.box("#fff3a7", 0, 0, 0, 0.13, 0.13, 1);
  const streak = s.finish("Watch streak");
  for (const part of [flash, streak]) {
    part.parent = tilt;
    part.setEnabled(false);
    part.receiveShadows = false;
    part.material = glow(scene);
  }
  flash.position.z = 4.36;
  let previousTime = 0,
    burst = 0,
    previousHp = 0;
  let last: TransformNode | undefined;

  return {
    model,
    parts: [head],
    update() {},
    watchState: () => ({
      tracking: !!last,
      yaw: head.rotation.y,
      pitch: tilt.rotation.x,
      burst: streak.isEnabled() || flash.isEnabled(),
    }),
    track(time, root, aircraft) {
      const dt = Math.max(0, Math.min(0.08, time - previousTime));
      previousTime = time;
      let target,
        nearest = AIR_COVER ** 2;
      for (const craft of aircraft) {
        const pos = craft.root.position;
        const d =
          (pos.x - root.position.x) ** 2 + (pos.z - root.position.z) ** 2;
        if (d <= nearest) {
          nearest = d;
          target = craft;
          if (craft.intercept) break;
        }
      }
      const angle = root.rotation.y;
      let yaw = 0.86 * Math.cos(time * 0.49) + 0.91,
        pitch = -0.65,
        length = 0;
      if (target) {
        const pos = target.root.position;
        const dx = pos.x - root.position.x - offset * Math.sin(angle);
        const dz = pos.z - root.position.z - offset * Math.cos(angle);
        const dy = pos.y - root.position.y - pivotY;
        yaw = Math.atan2(dx, dz) - angle;
        pitch = -Math.atan2(dy, Math.hypot(dx, dz));
        length = Math.hypot(dx, dy, dz);
        if (last !== target.root || previousHp > target.hp) burst = time;
        previousHp = target.hp;
      }
      last = target?.root;
      const delta = yaw - head.rotation.y;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      head.rotation.y +=
        Math.sign(turn) *
        Math.min(Math.abs(turn), dt * (target?.intercept ? 16 : 8));
      tilt.rotation.x += (pitch - tilt.rotation.x) * Math.min(1, dt * 15);
      const firing =
        !!target &&
        Math.abs(turn) < 0.16 &&
        Math.abs(tilt.rotation.x - pitch) < 0.11;
      if (target) rotor.rotation.z += dt * 14;
      const phase = target?.intercept
        ? ((time - burst) % 0.18) / 0.18
        : ((time - burst) % 0.8) / 0.15;
      const pulse = phase % 1;
      flash.setEnabled(firing && phase < 3 && pulse < 0.58);
      streak.setEnabled(firing && phase < 3 && length > 5);
      if (firing && target) {
        rotor.position.z = -0.13 * (1 - pulse);
        flash.scaling.setAll(1.16 - 0.66 * pulse);
        const span = length - 4.1,
          size = target.intercept ? span * 0.46 : Math.min(2.4, span * 0.27);
        streak.scaling.x = streak.scaling.y = target.intercept ? 2.3 : 1;
        streak.scaling.z = Math.max(0.01, size);
        streak.position.z = 4.1 + size / 2 + Math.max(0, span - size) * pulse;
      } else rotor.position.z = 0;
      return dt > 0 && firing && phase < 3;
    },
  };
}

const lights = new WeakMap<Scene, StandardMaterial>();
function glow(scene: Scene) {
  let material = lights.get(scene);
  if (!material) {
    material = new StandardMaterial("Watch lights", scene);
    material.disableLighting = true;
    material.emissiveColor = new Color3(1, 0.83, 0.33);
    lights.set(scene, material);
  }
  return material;
}
