import { createIronBuilding } from "./iron-buildings";
import { createStable } from "./stable";
import { createBronzeBuilding } from "./bronze-buildings";
import { createDefenseTower } from "./defense-tower";
import { createStoneCivic } from "./stone-civic";
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { C, Sculpt } from "./clay";
import { createClayBridge } from "./clay-bridge";

export function createClayBuilding(
  scene: Scene,
  shadows: ShadowGenerator,
  kind: number,
  age = 0,
) {
  const root = new TransformNode("clay building " + kind, scene),
    shell = new TransformNode("building shell", scene),
    scaffold = new TransformNode("building scaffold", scene);
  shell.parent = root;
  scaffold.parent = root;
  if (kind === 3) {
    const mesh = createClayBridge(scene, age);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
    return { root, shell, scaffold };
  }
  const s = new Sculpt(scene),
    h = kind === 0 || kind === 5 ? 3 : 4;
  // Foundations follow the existing collision footprint, without a concrete slab.
  if (kind === 6) {
    const stable = createStable(scene, age);
    stable.parent = shell;
    shadows.addShadowCaster(stable);
  } else if (age >= 2) {
    const mesh = createIronBuilding(scene, kind);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
  } else if (kind === 5) {
    const tower = createDefenseTower(scene, age);
    tower.parent = shell;
    shadows.addShadowCaster(tower);
  } else if (age === 0 && (kind === 2 || kind === 4)) {
    const mesh = createStoneCivic(scene, kind);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
  } else if (age > 0) {
    const mesh = createBronzeBuilding(scene, kind, age);
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
  } else if (kind === 0) {
    s.ball(C.wall, 0, 1.3, 0, 4.55, 2.7, 4.55, 16);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        x = Math.sin(a) * 2.18,
        z = Math.cos(a) * 2.18;
      if (Math.abs(x) > 0.65 || z < 0) {
        s.log(C.wood, [x, 0.25, z], [x, 2.55, z], 0.13);
        for (const y of [0.5, 0.79, 1.05]) {
          const b = a + 0.39;
          s.log(
            C.woodLight,
            [x, y, z],
            [Math.sin(b) * 2.18, y, Math.cos(b) * 2.18],
            0.075,
          );
        }
      }
      s.rock(
        C.stone,
        Math.sin(a) * 2.4,
        0.15,
        Math.cos(a) * 2.4,
        0.48,
        0.36,
        0.45,
        i,
      );
    }
    s.box(C.dark, 0, 1.13, 2.22, 1.18, 2.05, 0.14);
    for (const x of [-0.68, 0.68])
      s.log(C.wood, [x, 0.12, 2.29], [x, 2.3, 2.29], 0.17);
    s.log(C.woodLight, [-0.76, 2.28, 2.29], [0.76, 2.28, 2.29], 0.2);
    // Three overlapping rings of rounded thatch bundles; readable scalloped eaves.
    for (let row = 0; row < 3; row++) {
      const rb = 2.72 - row * 0.67,
        rt = rb - 0.9,
        yb = 2.45 + row * 0.64,
        yt = yb + 0.95,
        n = 40 - row * 8;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.45 * (row % 2)) * Math.PI * 2) / n;
        s.log(
          i % 3 ? C.straw : C.strawLight,
          [Math.sin(a) * rb, yb + 0.035 * Math.sin(i * 3), Math.cos(a) * rb],
          [Math.sin(a) * rt, yt, Math.cos(a) * rt],
          0.16,
        );
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      s.log(
        C.woodLight,
        [Math.sin(a) * 0.23, 4.15, Math.cos(a) * 0.23],
        [Math.sin(a) * 0.3, 4.55 + (i % 2) * 0.1, Math.cos(a) * 0.3],
        0.1,
      );
    }
    s.ring(C.straw, 0, 4.21, 0, 0.68, 0.1);
  } else {
    const training = kind === 2,
      ox = training ? -1.15 : 0,
      oz = training ? -1.3 : 0,
      w = training ? 3.5 : 6.25,
      d = training ? 3.3 : 5.35,
      y = training ? 2.45 : 2.9;
    s.box(C.wall, ox, y / 2, oz, w, y, d);
    // Timbers and horizontal wattle, on all sides rather than only the camera-facing facade.
    for (const x of [-w / 2, 0, w / 2])
      for (const z of [-d / 2, d / 2])
        s.log(C.wood, [ox + x, 0.15, oz + z], [ox + x, y, oz + z], 0.15);
    for (const z of [-d / 2, d / 2])
      for (const yy of [0.4, 0.67, 0.94])
        s.log(
          C.woodLight,
          [ox - w / 2, yy, oz + z],
          [ox + w / 2, yy, oz + z],
          0.085,
        );
    for (const x of [-w / 2, w / 2])
      for (const yy of [0.4, 0.67, 0.94])
        s.log(
          C.woodLight,
          [ox + x, yy, oz - d / 2],
          [ox + x, yy, oz + d / 2],
          0.085,
        );
    for (const z of [-d / 2, d / 2]) {
      s.log(C.wood, [ox - w / 2, y, oz + z], [ox, y + 1.25, oz + z], 0.16);
      s.log(C.wood, [ox, y + 1.25, oz + z], [ox + w / 2, y, oz + z], 0.16);
    }
    s.box(
      C.dark,
      ox,
      y * 0.39,
      oz + d / 2 + 0.03,
      training ? 1.1 : 1.75,
      y * 0.78,
      0.15,
    );
    for (const x of [-1, 1])
      s.log(
        C.wood,
        [ox + x * (training ? 0.61 : 0.94), 0.1, oz + d / 2 + 0.12],
        [ox + x * (training ? 0.61 : 0.94), y * 0.84, oz + d / 2 + 0.12],
        0.16,
      );
    s.log(
      C.woodLight,
      [ox - 1, y * 0.85, oz + d / 2 + 0.1],
      [ox + 1, y * 0.85, oz + d / 2 + 0.1],
      0.17,
    );
    for (const side of [-1, 1])
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < (training ? 15 : 24); i++) {
          const z =
              oz - d / 2 - 0.38 + (i * (d + 0.76)) / ((training ? 15 : 24) - 1),
            a = row / 3,
            b = (row + 1.2) / 3;
          s.log(
            i % 4 ? C.straw : C.strawLight,
            [ox + side * (w / 2 + 0.35) * a, y + 1.3 - a * 1.35, z],
            [ox + side * (w / 2 + 0.35) * b, y + 1.3 - b * 1.35, z],
            0.15,
          );
        }
    s.log(
      C.woodLight,
      [ox, y + 1.39, oz - d / 2 - 0.5],
      [ox, y + 1.39, oz + d / 2 + 0.5],
      0.18,
    );
    if (!training) {
      for (let k = 0; k < 2; k++) {
        const x = 1.3 + k * 1.05,
          z = 3.12;
        s.box(C.wood, x, 0.52, z, 0.91, 0.94, 0.85);
        for (let j = 0; j < 4; j++)
          s.log(
            C.woodLight,
            [x - 0.35 + j * 0.23, 0.13, z + 0.44],
            [x - 0.35 + j * 0.23, 0.95, z + 0.44],
            0.025,
          );
        for (const yy of [0.2, 0.88])
          s.log(
            C.leather,
            [x - 0.47, yy, z + 0.45],
            [x + 0.47, yy, z + 0.45],
            0.04,
          );
      }
      for (const x of [-2.4, -1.45]) {
        s.ball(C.straw, x, 0.53, 3.15, 0.85, 1, 0.85);
        for (let j = 0; j < 6; j++)
          s.ring(
            C.woodLight,
            x,
            0.18 + j * 0.13,
            3.15,
            0.72 + 0.08 * Math.sin(j),
            0.045,
          );
        s.ball(C.dark, x, 1.01, 3.15, 0.5, 0.04, 0.5);
      }
    } else {
      for (const z of [-3, 0, 3])
        s.log(C.wood, [3.45, 0.05, z], [3.45, 1.45, z], 0.12);
      for (const yy of [0.55, 1.2])
        s.log(C.woodLight, [3.45, yy, -3], [3.45, yy, 3], 0.09);
      for (const x of [-2.1, 0]) {
        s.log(C.wood, [x, 0.1, 2.5], [x, 1.85, 2.5], 0.12);
        s.ball(C.straw, x, 1.65, 2.5, 1.12, 1.2, 0.25);
        s.ball(C.cloth, x, 1.65, 2.65, 0.45, 0.5, 0.035);
      }
      for (let j = 0; j < 3; j++)
        s.log(
          C.wood,
          [1.55 + j * 0.25, 0.3, -1],
          [1.55 + j * 0.25, 2.3, -1],
          0.055,
        );
    }
    for (let i = 0; i < 10; i++)
      s.rock(
        C.stone,
        ox - w / 2 + (i * w) / 9,
        0.13,
        oz - d / 2,
        0.45,
        0.3,
        0.38,
        i,
      );
  }
  const mesh = s.parts.length
    ? s.finish("sculpted " + ["hut", "storehouse", "training lodge"][kind])
    : null;
  if (mesh) {
    mesh.parent = shell;
    shadows.addShadowCaster(mesh);
  }
  const frame = new Sculpt(scene);
  for (const x of [-h + 0.2, h - 0.2])
    for (const z of [-h + 0.2, h - 0.2])
      frame.log(C.wood, [x, 0, z], [x, kind === 5 ? 5.4 : 3.7, z], 0.085);
  for (const z of [-h + 0.2, h - 0.2])
    frame.log(C.woodLight, [-h + 0.2, 3, z], [h - 0.2, 3, z], 0.08);
  const fm = frame.finish("clay construction frame");
  fm.parent = scaffold;
  shadows.addShadowCaster(fm);
  return { root, shell, scaffold };
}
