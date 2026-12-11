import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { C, Sculpt } from "./clay";

export type ClayRig = {
  root: TransformNode;
  torso: TransformNode;
  arms: TransformNode[];
  legs: TransformNode[];
  horse?: TransformNode;
  tail?: TransformNode;
  wood: TransformNode;
  stone: TransformNode;
  kind: number;
};
export class ClayUnits {
  private bodies: Mesh[] = [];
  private arms: Mesh[][] = [];
  private foot: Mesh;
  private horseFoot: Mesh;
  private horse: Mesh;
  private tail: Mesh;
  private wood: Mesh;
  private stone: Mesh;
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    for (let kind = 0; kind < 2; kind++) {
      const cloth = kind ? C.amber : C.cloth,
        s = new Sculpt(scene);
      s.ball(cloth, 0, 1.04, 0, 0.92, 1.06, 0.65, 10);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        s.ball(
          cloth,
          Math.sin(a) * 0.37,
          0.64,
          Math.cos(a) * 0.27,
          0.23,
          0.27,
          0.15,
          6,
        );
      }
      s.ring(C.leather, 0, 0.91, 0, 0.8, 0.075).scaling.z = 0.73;
      s.ball(C.skin, 0, 1.69, 0.035, 0.68, 0.74, 0.59, 12);
      for (const x of [-0.35, 0.35])
        s.ball(C.skin, x, 1.68, 0.04, 0.16, 0.23, 0.18);
      s.ball(C.skin, 0, 1.67, 0.35, 0.2, 0.17, 0.18);
      for (const x of [-0.135, 0.135]) {
        s.ball(C.dark, x, 1.8, 0.304, 0.065, 0.09, 0.04, 6);
        s.log(C.hair, [x - 0.055, 1.88, 0.29], [x + 0.04, 1.89, 0.31], 0.026);
      }
      s.ball(C.hair, 0, 1.47, 0.245, 0.47, 0.29, 0.26);
      for (let j = 0; j < 7; j++)
        s.ball(
          C.hair,
          (j - 3) * 0.06,
          1.45 + Math.abs(j - 3) * 0.018,
          0.31,
          0.14,
          0.17,
          0.15,
          6,
        );
      for (let j = 0; j < 13; j++) {
        const a = j * 2.399;
        s.ball(
          C.hair,
          Math.sin(a) * 0.27,
          1.98 + Math.cos(j * 2.1) * 0.07,
          Math.cos(a) * 0.23,
          0.23,
          0.19,
          0.23,
          6,
        );
      }
      s.ball(C.hair, 0, 1.79, -0.23, 0.6, 0.43, 0.2);
      this.bodies.push(
        s.finish(kind ? "clay worker body" : "clay warrior body"),
      );
      const arms: Mesh[] = [];
      for (const side of [-1, 1]) {
        const a = new Sculpt(scene);
        a.ball(C.skin, 0, -0.17, 0, 0.29, 0.48, 0.31);
        a.ball(C.skin, 0, -0.4, 0.07, 0.27, 0.24, 0.3);
        a.ball(cloth, 0, 0.015, 0, 0.32, 0.2, 0.32);
        if (side === 1) {
          a.log(
            C.wood,
            [0, -0.56, 0.15],
            [0, kind ? 0.16 : 1.04, 0.15],
            kind ? 0.045 : 0.035,
          );
          if (kind) {
            a.rock(C.stone, 0.1, 0.11, 0.15, 0.44, 0.28, 0.16);
            a.log(C.straw, [-0.06, 0.05, 0.15], [0.06, 0.05, 0.15], 0.04);
          } else {
            a.rock(C.stone, 0, 1.17, 0.15, 0.21, 0.4, 0.12);
            for (let j = 0; j < 3; j++)
              a.ring(C.straw, 0, 0.91 + j * 0.055, 0.15, 0.09, 0.025);
          }
        } else if (!kind) {
          a.ball(C.woodLight, -0.03, -0.31, 0.27, 0.63, 0.87, 0.13, 12);
          for (let j = -2; j <= 2; j++)
            a.log(
              C.wood,
              [-0.03 + j * 0.1, -0.62, 0.35],
              [-0.03 + j * 0.1, 0.01, 0.35],
              0.012,
            );
          a.ball(C.leather, -0.03, -0.31, 0.37, 0.09, 0.09, 0.04);
        }
        arms.push(
          a.finish(kind ? "worker sculpted arm" : "warrior sculpted arm"),
        );
      }
      this.arms.push(arms);
    }
    const f = new Sculpt(scene);
    f.ball(C.skin, 0, -0.18, 0, 0.27, 0.45, 0.28);
    f.ball(C.leather, 0, -0.43, 0.09, 0.34, 0.26, 0.48);
    this.foot = f.finish("soft leather boot");
    const hf = new Sculpt(scene);
    hf.log("#a1714c", [0, 0, 0], [0, -0.6, 0.03], 0.12);
    hf.ball(C.dark, 0, -0.7, 0.06, 0.3, 0.22, 0.35);
    this.horseFoot = hf.finish("clay horse leg");
    const h = new Sculpt(scene);
    h.ball("#a1714c", 0, 1.21, -0.12, 0.97, 1.03, 1.67, 12);
    h.log("#a1714c", [0, 1.35, 0.48], [0, 2.13, 0.77], 0.29);
    h.ball("#a1714c", 0, 2.12, 0.99, 0.52, 0.57, 0.8, 10);
    h.ball("#c29b74", 0, 1.98, 1.28, 0.47, 0.34, 0.42);
    for (const x of [-0.18, 0.18]) {
      h.ball("#a1714c", x, 2.48, 0.78, 0.17, 0.42, 0.2);
      h.ball(C.dark, x * 1.38, 2.2, 1.07, 0.04, 0.08, 0.08);
      h.ball(C.dark, x * 0.8, 2.03, 1.48, 0.065, 0.05, 0.03);
    }
    for (let j = 0; j < 7; j++)
      h.ball(C.hair, 0, 1.42 + j * 0.12, 0.3 + j * 0.055, 0.26, 0.27, 0.22, 6);
    h.ball(C.cloth, 0, 1.67, -0.23, 1, 0.15, 0.92);
    h.ball(C.leather, 0, 1.77, -0.23, 0.66, 0.2, 0.63);
    for (const x of [-0.26, 0.26])
      h.log(C.leather, [x, 2.05, 1.12], [x, 1.81, -0.04], 0.025);
    this.horse = h.finish("rounded chestnut horse");
    const tail = new Sculpt(scene);
    tail.log(C.hair, [0, 0, 0], [0, -0.65, -0.2], 0.14);
    this.tail = tail.finish("sculpted horse tail");
    const w = new Sculpt(scene);
    for (let j = 0; j < 3; j++) {
      w.log(C.wood, [-0.47, j * 0.12, 0], [0.47, j * 0.12, 0], 0.1);
      w.ball(C.woodLight, 0.55, j * 0.12, 0, 0.025, 0.17, 0.17);
    }
    this.wood = w.finish("carried timber");
    const st = new Sculpt(scene);
    for (let j = 0; j < 3; j++)
      st.rock(C.stone, (j - 1) * 0.19, 0, 0, 0.33, 0.32, 0.3, j);
    this.stone = st.finish("carried stone");
    [
      ...this.bodies,
      ...this.arms.flat(),
      this.foot,
      this.horseFoot,
      this.horse,
      this.tail,
      this.wood,
      this.stone,
    ].forEach((m) => {
      m.isPickable = false;
      m.setEnabled(false);
    });
  }
  create(id: number, kind: number): ClayRig {
    const root = new TransformNode("clay unit " + id, this.scene),
      torso = new TransformNode("animated torso", this.scene);
    torso.parent = root;
    const instance = (t: Mesh, parent: TransformNode) => {
      const m = t.createInstance(t.name + " " + id);
      m.parent = parent;
      m.isPickable = true;
      m.metadata = { unitId: id };
      this.shadows.addShadowCaster(m);
      return m;
    };
    const worker = kind === 1,
      rider = kind === 2;
    instance(this.bodies[worker ? 1 : 0], torso);
    const arms: TransformNode[] = [],
      legs: TransformNode[] = [];
    for (let j = 0; j < 2; j++) {
      const a = new TransformNode("shoulder " + j, this.scene);
      a.parent = torso;
      a.position.set(j ? 0.49 : -0.49, 1.38, 0.03);
      instance(this.arms[worker ? 1 : 0][j], a);
      arms.push(a);
      const l = new TransformNode("hip " + j, this.scene);
      l.parent = rider ? torso : root;
      l.position.set(j ? 0.21 : -0.21, 0.57, 0);
      instance(this.foot, l);
      if (rider) {
        l.position.x = j ? 0.49 : -0.49;
        l.rotation.z = j ? -0.2 : 0.2;
      } else legs.push(l);
    }
    let horse: TransformNode | undefined, tail: TransformNode | undefined;
    if (rider) {
      torso.position.set(0, 1.12, -0.2);
      torso.scaling.setAll(0.85);
      horse = new TransformNode("horse bob", this.scene);
      horse.parent = root;
      instance(this.horse, horse);
      tail = new TransformNode("horse tail joint", this.scene);
      tail.parent = horse;
      tail.position.set(0, 1.32, -0.96);
      instance(this.tail, tail);
      for (let j = 0; j < 4; j++) {
        const l = new TransformNode("horse hip " + j, this.scene);
        l.parent = root;
        l.position.set(j % 2 ? 0.33 : -0.33, 0.84, j < 2 ? 0.49 : -0.67);
        instance(this.horseFoot, l);
        legs.push(l);
      }
    }
    const wood = instance(this.wood, torso),
      stone = instance(this.stone, torso);
    wood.position.set(0, 1.04, 0.5);
    stone.position.copyFrom(wood.position);
    wood.setEnabled(false);
    stone.setEnabled(false);
    wood.isPickable = stone.isPickable = false;
    return { root, torso, arms, legs, horse, tail, wood, stone, kind };
  }
  animate(
    r: ClayRig,
    time: number,
    id: number,
    walking: boolean,
    phase: number,
    carry: number,
    cargoKind: number,
    paused: boolean,
  ) {
    if (paused) return;
    // Snappy, slightly stepped clay motion; distance/commands stay in the authoritative simulation.
    const t = Math.floor(time * 24) / 24,
      cycle = t * (r.kind === 2 ? 11 : 9) + id * 1.7,
      bob = walking
        ? Math.abs(Math.sin(cycle)) * 0.055
        : Math.sin(t * 2 + id) * 0.012;
    r.torso.position.y = (r.kind === 2 ? 1.12 : 0) + bob;
    r.torso.rotation.z = walking ? Math.sin(cycle) * 0.035 : 0;
    const working = r.kind === 1 && !walking && (phase === 3 || phase === 6),
      loaded = r.kind === 1 && carry > 0.01 && !working;
    r.torso.rotation.x = working ? 0.07 + Math.sin(t * 7 + id) * 0.09 : 0;
    for (let j = 0; j < r.legs.length; j++)
      r.legs[j].rotation.x = walking
        ? Math.sin(cycle + (j === 0 || j === 3 ? 0 : Math.PI)) *
          (r.kind === 2 ? 0.55 : 0.48)
        : 0;
    r.arms.forEach((a, j) => {
      a.rotation.x = loaded
        ? -1.03
        : working
          ? j
            ? -0.65 - Math.sin(t * 7 + id) * 0.9
            : -0.2
          : walking
            ? Math.sin(cycle + j * Math.PI) * 0.3
            : 0;
    });
    r.wood.setEnabled(loaded && cargoKind === 0);
    r.stone.setEnabled(loaded && cargoKind === 1);
    if (r.horse) r.horse.position.y = bob * 0.65;
    if (r.tail) r.tail.rotation.z = Math.sin(t * 3 + id) * 0.16;
  }
}
