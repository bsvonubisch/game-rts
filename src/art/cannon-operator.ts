import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { C, Sculpt } from "./clay";

const felt = "#323d45",
  linen = "#f4e3ba";

// One crew figure per carriage, sharing two meshes and the regular unit boots.
export function operatorModel(
  scene: Scene,
  age = 4,
  enemy = false,
  team = "#ae422b",
) {
  const uniform = enemy ? team : C.cloth;
  const s = new Sculpt(scene);
  s.ball(uniform, 0, 1.05, 0, 0.92, 1.08, 0.7, 9);
  s.ball(C.leather, 0, 0.91, 0, 0.97, 0.17, 0.77, 7);
  s.box("#d6aa59", 0, 0.91, 0.39, 0.2, 0.13, 0.06);
  s.ball(linen, 0, 1.41, 0, 0.92, 0.19, 0.77, 7);
  s.log(linen, [-0.28, 1.4, 0.23], [0.27, 0.99, 0.32], 0.065);
  s.log(linen, [-0.28, 1.4, -0.23], [0.27, 0.99, -0.32], 0.065);
  s.ball(C.skin, 0, 1.73, 0.03, 0.77, 0.71, 0.67, 10);
  s.ball(C.hair, 0, 1.81, -0.15, 0.83, 0.68, 0.59, 8);
  s.ball(C.hair, 0, 1.57, -0.42, 0.32, 0.38, 0.35, 6);
  s.ball(C.skin, 0, 1.7, 0.37, 0.16, 0.17, 0.16, 6);
  for (const sign of [-1, 1]) {
    s.ball(C.dark, sign * 0.138, 1.81, 0.34, 0.075, 0.09, 0.055, 6);
    s.ball(
      C.hair,
      sign * 0.108,
      1.594,
      0.342,
      0.245,
      0.09,
      0.09,
      6,
    ).rotation.z = sign * -0.18;
    s.ball(C.skin, sign * 0.39, 1.71, 0, 0.15, 0.21, 0.17, 6);
  }
  if (age >= 6) {
    s.ball(felt, 0, 2.09, -0.02, 1.01, 0.57, 0.96, 10);
    s.ball(uniform, 0, 1.99, 0.05, 1.1, 0.13, 1.07, 10);
    for (const d of [-1, 1])
      s.box(felt, d * 0.21, 1.18, 0.32, 0.32, 0.42, 0.18);
  } else if (age >= 5) {
    s.box(felt, 0, 2.1, 0, 0.81, 0.29, 0.74);
    s.ball(C.dark, 0, 2.01, 0.27, 0.78, 0.11, 0.56);
    s.ball(C.straw, 0, 2.12, 0.39, 0.15, 0.16, 0.09);
  } else {
    s.ball(felt, 0, 2.14, -0.02, 0.92, 0.49, 0.83, 9);
    s.ball(felt, 0, 2.02, 0.04, 1.21, 0.14, 1.11, 9);
    s.ball(C.amber, 0, 2.11, -0.02, 0.94, 0.13, 0.86, 9);
    s.ball(uniform, 0.33, 2.24, 0.18, 0.27, 0.25, 0.19, 7);
  }
  const a = new Sculpt(scene);
  a.ball(uniform, 0, -0.076, 0, 0.31, 0.4, 0.34, 7);
  a.ball(linen, 0, -0.24, 0, 0.345, 0.115, 0.35, 6);
  a.ball(C.leather, 0, -0.377, 0.054, 0.27, 0.28, 0.31, 6);
  const body = s.finish("cannon operator"),
    arm = a.finish("crew sleeve");
  body.setEnabled(false);
  arm.setEnabled(false);
  return { body, arm };
}
export function attachOperator(
  root: TransformNode,
  model: ReturnType<typeof operatorModel>,
  boot: Mesh,
  instance: (source: Mesh, parent: TransformNode) => TransformNode,
) {
  const pivot = new TransformNode("crew position", root.getScene());
  pivot.parent = root;
  pivot.position.set(0.82, 0, -1.23);
  pivot.rotation.y = -0.32;
  const body = instance(model.body, pivot);
  const arms = [],
    legs = [];
  for (const sign of [-1, 1]) {
    const arm = instance(model.arm, body);
    arm.position.set(sign * 0.476, 1.36, 0.05);
    arms.push(arm);
    const leg = instance(boot, pivot);
    leg.position.set(sign * 0.215, 0.57, sign * -0.062);
    legs.push(leg);
  }
  return { pivot, body, arms, legs, reaction: 0 };
}

export function animateOperator(
  op: ReturnType<typeof attachOperator>,
  walking: boolean,
  cycle: number,
  bob: number,
) {
  const stride = walking ? Math.sin(cycle * 0.78) : 0;
  const lean = op.reaction;
  op.pivot.rotation.y = walking ? -0.12 : -0.32;
  op.body.position.y = bob - 0.065 * lean;
  op.body.rotation.x = 0.05 - 0.12 * lean;
  for (let i = 0; i < 2; i++) {
    const swing = (i === 0 ? 1 : -1) * stride;
    op.legs[i].rotation.x = 0.44 * swing;
    op.arms[i].rotation.x =
      (i === 0 ? -0.92 : -0.32) - 0.24 * swing - 0.49 * lean;
  }
}
