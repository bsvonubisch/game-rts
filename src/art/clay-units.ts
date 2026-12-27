import {
  animateOperator,
  attachOperator,
  operatorModel,
} from "./cannon-operator";
import type { WorkplaceModel } from "./workplaces";
import { buildingShell, createWorkplace } from "./clay-buildings";
import { addDistantModel } from "./detail";
import type { WallShape } from "../game/walls";
import { BUILDINGS, halfWidth, decoration } from "../game/buildings";
import { rivalStandard, factionColors } from "./rival-buildings";
import { enemySite, rivalRole, rivalUnit } from "../game/rival";
import { specialist, equipment } from "./specialists";
import { unitOutfit, unitCloth, IRON } from "./unit-outfits";
import { warriorWeapon, warriorShield } from "./unit-equipment";
import { createUnitFoot, createWorkerTemplate } from "./worker-models";
import { workerAppearanceIndex } from "./worker-appearance";
import { Scene } from "@babylonjs/core/scene";
import { clayPuff } from "../render/puffs";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { clayMaterial } from "./clay";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { C, Sculpt } from "./clay";
import { COAL_LOAD, MINE_CARGO } from "../game/buildings";

export type ClayRig = {
  root: TransformNode;
  torso: TransformNode;
  arms: TransformNode[];
  legs: TransformNode[];
  horse?: TransformNode;
  tail?: TransformNode;
  wood?: TransformNode;
  stone?: TransformNode;
  bronze?: TransformNode;
  iron?: TransformNode;
  mixedOre?: TransformNode;
  coal?: TransformNode;
  sulfur?: TransformNode;
  wheels: TransformNode[];
  drone?: TransformNode;
  rotors?: TransformNode[];
  aircraft?: boolean;
  freight?: TransformNode;
  sparks?: TransformNode[];
  kind: number;
  wallKey?: string;
  workplace?: WorkplaceModel;
  appearance?: number;
  cloak?: { halo: Mesh; parts: Mesh[] };
  resting?: boolean;
  operator?: ReturnType<typeof attachOperator>;
};
export class ClayUnits {
  private serviceLight?: Mesh;
  private shimmer?: StandardMaterial;
  private haloSource?: Mesh;
  private haloLight?: StandardMaterial;
  private friendlyCloak(root: TransformNode): NonNullable<ClayRig["cloak"]> {
    if (!this.haloSource) {
      this.shimmer = new StandardMaterial("Friendly concealment", this.scene);
      this.shimmer.diffuseTexture = clayMaterial(this.scene).diffuseTexture;
      this.shimmer.specularColor.setAll(0);
      this.haloLight = new StandardMaterial("Stealth pulse", this.scene);
      this.haloLight.disableLighting = true;
      this.haloLight.emissiveColor.set(0.39, 1, 0.82);
      this.haloLight.alpha = 0.6;
      this.haloSource = MeshBuilder.CreateTorus(
        "Stealth halo",
        { diameter: 1.65, thickness: 0.075, tessellation: 24 },
        this.scene,
      );
      this.haloSource.material = this.haloLight;
      this.haloSource.isPickable = false;
      this.haloSource.setEnabled(false);
    }
    const halo = this.haloSource.clone("Friendly stealth", root, true);
    halo.position.y = 0.13;
    halo.setEnabled(false);
    return { halo, parts: [] };
  }
  private bodies: Mesh[] = [];
  private specialists = new Map<number, ReturnType<typeof specialist>>();
  private walls = new Map<string, Mesh>();
  private vehicles = new Map<number, ReturnType<typeof equipment>>();
  private workers = new Map<number, ReturnType<typeof createWorkerTemplate>>();
  private arms: Mesh[][] = [];
  private foot: Mesh;
  private horseFoot: Mesh;
  private horse: Mesh;
  private tail: Mesh;
  private wood: Mesh;
  private stone: Mesh;
  private bronze: Mesh;
  private iron: Mesh;
  private mixedOre?: Mesh;
  private coal?: Mesh;
  private sulfur?: Mesh;
  private chariot?: Mesh;
  private standard?: Mesh;
  private wheel?: Mesh;
  private rangedArms: Mesh[] = [];
  private quiver: Mesh;
  private operator?: ReturnType<typeof operatorModel>;
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    public age = 0,
    private enemy = false,
    private team = enemy ? 1 : 0,
  ) {
    for (const kind of [0, 3]) {
      const cloth = enemy
          ? factionColors[this.team]
          : unitCloth(age, kind, false),
        s = new Sculpt(scene);
      s.ball(cloth, 0, 1.04, 0, 0.92, 1.06, 0.65, 10);
      for (let j = 0; j < (age ? 0 : 12); j++) {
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

      s.ball(C.skin, 0, 1.69, 0.035, 0.68, 0.74, 0.59, 12);
      for (const x of [-0.35, 0.35])
        s.ball(C.skin, x, 1.68, 0.04, 0.16, 0.23, 0.18);
      s.ball(C.skin, 0, 1.67, 0.35, 0.2, 0.17, 0.18);
      for (const x of [-0.135, 0.135]) {
        s.ball(C.dark, x, 1.8, 0.304, 0.065, 0.09, 0.04, 6);
        s.log(C.hair, [x - 0.055, 1.88, 0.29], [x + 0.04, 1.89, 0.31], 0.026);
      }
      s.ball(
        C.hair,
        0,
        age ? 1.51 : 1.47,
        0.245,
        0.47,
        age ? 0.16 : 0.29,
        0.26,
      );
      for (let j = 0; j < (age ? 0 : 7); j++)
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
      for (let j = 0; j < (age ? 0 : 9); j++) {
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
      unitOutfit(s, age, kind, cloth);
      this.bodies.push(
        s.finish(
          [
            "Stone ",
            "Bronze ",
            "Iron ",
            "Medieval ",
            "Gunpowder ",
            "Industrial ",
            "Modern ",
          ][Math.min(6, age)] +
            (kind === 3 ? "clay ranged body" : "clay warrior body"),
        ),
      );
      if (kind === 3) continue;
      const arms: Mesh[] = [];
      for (const side of [-1, 1]) {
        const a = new Sculpt(scene);
        a.ball(C.skin, 0, -0.17, 0, 0.29, 0.48, 0.31);
        a.ball(C.skin, 0, -0.4, 0.07, 0.27, 0.24, 0.3);
        a.ball(cloth, 0, 0.015, 0, 0.32, 0.2, 0.32);
        if (side === 1) warriorWeapon(a, age);
        else warriorShield(a, age, cloth);
        arms.push(a.finish("warrior sculpted arm"));
      }
      this.arms.push(arms);
    }
    for (const side of [-1, 1]) {
      const a = new Sculpt(scene);
      a.ball(C.skin, 0, -0.17, 0, 0.29, 0.48, 0.31);
      a.ball(C.skin, 0, -0.4, 0.07, 0.27, 0.24, 0.3);
      a.ball(
        enemy ? factionColors[this.team] : unitCloth(age, 3, false),
        0,
        0.015,
        0,
        0.32,
        0.2,
        0.32,
      );
      if (age >= 2) a.ball(C.leather, 0, -0.25, 0.02, 0.32, 0.28, 0.32, 6);
      if (age >= 6) {
        a.box("#384956", 0, -0.13, 0, 0.34, 0.44, 0.33);
        if (side === -1) {
          // A chunky two-tone silhouette that stays readable at army zoom.
          a.box("#303941", 0.15, -0.36, 0.36, 0.33, 0.29, 1.31);
          a.box("#626f65", 0.15, -0.22, 0.42, 0.35, 0.1, 0.68);
          a.box("#485549", 0.18, -0.61, 0.47, 0.44, 0.34, 0.41);
          a.box("#cc9f4d", 0.18, -0.55, 0.69, 0.3, 0.071, 0.045);
          a.log("#202d37", [0.15, -0.36, 0.9], [0.15, -0.36, 1.62], 0.085);
          a.log("#435059", [0.15, -0.36, 1.52], [0.15, -0.36, 1.73], 0.13);
          a.box("#7d9185", 0.15, -0.35, -0.31, 0.25, 0.34, 0.38);
        } else {
          a.log("#384956", [0, -0.37, 0.05], [-0.63, -0.42, 0.75], 0.135);
          a.ball(C.leather, -0.67, -0.43, 0.8, 0.33, 0.27, 0.31);
        }
      } else if (age >= 4) {
        a.ball("#f1dab0", 0, -0.29, 0.03, 0.35, 0.11, 0.35, 6);
        if (side === -1) {
          a.log(C.wood, [0, -0.69, -0.32], [0, -0.14, 0.42], 0.105);
          a.log("#404953", [0, -0.19, 0.4], [0, 0.59, 1.39], 0.071);
          a.ball(C.straw, 0, -0.12, 0.46, 0.2, 0.17, 0.18, 6);
        }
      } else if (side === -1) {
        if (age === 3) {
          a.log(
            age >= 2 ? C.leather : C.wood,
            [0, -0.4, -0.05],
            [0, -0.4, 0.85],
            age >= 2 ? 0.11 : 0.08,
          );
          if (age >= 2) a.box(IRON, 0, -0.38, 0.33, 0.14, 0.12, 0.55);
          a.log(
            age >= 2 ? IRON : "#c29550",
            [-0.6, -0.38, 0.55],
            [0.6, -0.38, 0.55],
            0.065,
          );
          a.log(C.straw, [-0.6, -0.38, 0.55], [0, -0.38, 0.2], 0.013);
          a.log(C.straw, [0, -0.38, 0.2], [0.6, -0.38, 0.55], 0.013);
        } else {
          for (let i = 0; i < 8; i++) {
            const y = -1 + i * 0.18,
              ny = y + 0.18;
            a.log(
              C.woodLight,
              [0.18 * Math.sin((i * Math.PI) / 8), y, 0.24],
              [0.18 * Math.sin(((i + 1) * Math.PI) / 8), ny, 0.24],
              0.045,
            );
          }
          a.log("#eee0ba", [0, -1, 0.24], [0, 0.44, 0.24], 0.012);
        }
      } else a.log(C.woodLight, [0, -0.4, -0.2], [0, -0.4, 0.7], 0.018);
      const mesh = a.finish(
        age >= 4
          ? "infantry arm"
          : age === 3
            ? "sculpted crossbow arm"
            : "sculpted bow arm",
      );
      mesh.setEnabled(false);
      this.rangedArms.push(mesh);
    }
    const q = new Sculpt(scene);
    q.ball(C.leather, 0.24, 1.1, -0.38, 0.35, 0.8, 0.25);
    for (let i = 0; i < 4; i++) {
      const x = 0.13 + i * 0.08;
      q.log(C.woodLight, [x, 1.2, -0.4], [x, 1.9, -0.4], 0.014);
      q.ball(C.straw, x, 1.88, -0.4, 0.08, 0.2, 0.04);
    }
    this.quiver = q.finish("archer arrow quiver");
    this.quiver.setEnabled(false);
    this.foot = createUnitFoot(scene, age);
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
    h.ball(
      enemy ? factionColors[this.team] : unitCloth(age, 0, false),
      0,
      1.67,
      -0.23,
      age ? 1.1 : 1,
      0.15,
      age ? 1.2 : 0.92,
    );
    h.ball(C.leather, 0, 1.77, -0.23, 0.66, 0.2, 0.63);
    for (const x of [-0.26, 0.26])
      h.log(C.leather, [x, 2.05, 1.12], [x, 1.81, -0.04], 0.025);
    if (age) {
      h.ball(age >= 2 ? IRON : "#b98643", 0, 2.27, 0.99, 0.38, 0.35, 0.35);
      for (const x of [-0.47, 0.47]) {
        h.ball(
          enemy ? factionColors[this.team] : unitCloth(age, 0, false),
          x,
          1.23,
          -0.14,
          0.16,
          0.81,
          1.25,
          6,
        );
        h.ball(age >= 2 ? IRON : "#b98643", x, 1.42, -0.1, 0.13, 0.7, 1.1);
        if (age === 2)
          for (let row = 0; row < 2; row++)
            for (let j = 0; j < 4; j++)
              h.ball(
                "#dfb55d",
                x * 1.13,
                1.27 + row * 0.22,
                -0.48 + j * 0.27,
                0.07,
                0.2,
                0.23,
                4,
              );
        for (let j = 0; j < 4; j++)
          h.log(
            C.leather,
            [x, 1.22, -0.55 + j * 0.3],
            [x, 1.72, -0.55 + j * 0.3],
            0.035,
          );
      }
      for (const x of [-0.5, 0.5])
        h.ball("#c29550", x, 1.52, -0.23, 0.04, 0.12, 0.55);
    }
    if (age === 3 || age === 4) {
      for (const side of [-1, 1]) {
        h.ball(
          factionColors[this.team],
          0.525 * side,
          1.14,
          -0.24,
          0.13,
          0.95,
          1.48,
          7,
        );
        h.box(C.straw, 0.59 * side, 1.16, -0.4, 0.08, 0.42, 0.42).rotation.x =
          0.785;
        h.log(
          C.straw,
          [side * 0.49, 1.45, 0.52],
          [side * 0.31, 0.89, 0.73],
          0.053,
        );
      }
      h.ball("#a5b2b4", 0, 2.09, 1.27, 0.47, 0.59, 0.22, 6);
      h.ball(C.straw, 0, 2.26, 1.39, 0.16, 0.17, 0.08, 6);
    }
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
    const bronze = new Sculpt(scene);
    for (let j = 0; j < 3; j++)
      bronze.rock("#bf8c49", (j - 1) * 0.19, 0, 0, 0.33, 0.32, 0.3, j);
    this.bronze = bronze.finish("carried bronze");
    const ore = new Sculpt(scene);
    for (let j = 0; j < 3; j++)
      ore.rock(IRON, (j - 1) * 0.19, 0, 0, 0.33, 0.32, 0.3, j);
    this.iron = ore.finish("carried iron");
    this.iron.setEnabled(false);
    if (age >= 5) {
      const coal = new Sculpt(scene);
      for (let i = 0; i < 4; i++)
        coal.rock(
          i % 2 ? "#38343e" : "#232634",
          i === 3 ? 0 : (i - 1) * 0.22,
          i === 3 ? 0.21 : 0,
          0,
          0.36,
          0.35,
          0.34,
          i,
        );
      this.coal = coal.finish("carried coal");
      this.coal.setEnabled(false);
    }
    if (age >= 4) {
      const sulfur = new Sculpt(scene);
      for (let j = 0; j < 3; j++)
        sulfur.rock(
          j === 1 ? "#ffed76" : "#f5c739",
          (j - 1) * 0.21,
          0.17,
          0,
          0.31,
          j === 1 ? 0.5 : 0.31,
          0.31,
          j,
        );
      this.sulfur = sulfur.finish("sulfur crystals");
      this.sulfur.setEnabled(false);
    }
    if (age >= 2) {
      const load = new Sculpt(scene);
      load.box(C.wood, -0.01, -0.065, 0.025, 0.79, 0.17, 0.43);
      load.box(C.woodLight, -0.01, 0.018, 0.235, 0.82, 0.055, 0.05);
      for (const [j, color] of [C.stone, "#cb8245", IRON].entries()) {
        load.rock(
          color,
          (j - 1) * 0.243,
          j === 1 ? 0.171 : 0.127,
          0.055,
          0.31,
          0.3,
          0.3,
          j,
        );
      }
      this.mixedOre = load.finish("carried stone, bronze and iron");
      this.mixedOre.setEnabled(false);
    }
    if (age === 1) {
      const cart = new Sculpt(scene);
      cart.box(C.woodLight, 0, 0.62, -1.6, 1.45, 0.17, 1.2);
      for (const x of [-0.72, 0.72]) {
        cart.box(C.wood, x, 0.96, -1.6, 0.12, 0.7, 1.15);
        cart.log(C.wood, [x, 0.7, -1.6], [x * 0.6, 0.9, 0.55], 0.075);
        cart.log("#c68d45", [x, 1.34, -2.13], [x, 1.34, -1.05], 0.065);
      }
      cart.box(factionColors[this.team], 0, 0.98, -1, 1.35, 0.65, 0.1);
      this.chariot = cart.finish("Bronze horse drawn chariot");
      this.chariot.setEnabled(false);
      const wheel = new Sculpt(scene);
      const rim = wheel.ring("#916138", 0, 0, 0, 1.18, 0.13);
      rim.rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        wheel.log(
          C.woodLight,
          [0, 0, 0],
          [Math.cos(a) * 0.53, Math.sin(a) * 0.53, 0],
          0.045,
        );
      }
      wheel.ball("#cd9548", 0, 0, 0, 0.22, 0.22, 0.22);
      this.wheel = wheel.finish("chariot spoked wheel");
      this.wheel.setEnabled(false);
    }
    [
      ...this.bodies,
      ...this.arms.flat(),
      this.foot,
      this.horseFoot,
      this.horse,
      this.tail,
      this.wood,
      this.stone,
      this.bronze,
    ].forEach((m) => {
      m.isPickable = false;
      m.setEnabled(false);
    });
  }
  private workerTemplate(variant: number) {
    let template = this.workers.get(variant);
    if (!template) {
      template = createWorkerTemplate(
        this.scene,
        this.age,
        variant,
        this.enemy,
        false,
        factionColors[this.team],
      );
      this.workers.set(variant, template);
    }
    return template;
  }
  create(id: number, kind: number, wall?: WallShape): ClayRig {
    const root = new TransformNode("clay unit " + id, this.scene),
      torso = new TransformNode("animated torso", this.scene);
    torso.parent = root;
    const cloak: ClayRig["cloak"] =
      !this.enemy && kind === 4 && this.age >= 6
        ? this.friendlyCloak(root)
        : undefined;
    const part = (t: Mesh, parent: TransformNode) => {
      addDistantModel(t);
      const m = t.createInstance(t.name + " " + id);
      m.parent = parent;
      m.cullingStrategy = Mesh.CULLINGSTRATEGY_BOUNDINGSPHERE_ONLY;
      m.isPickable = true;
      m.metadata = { unitId: id };
      this.shadows.addShadowCaster(m);
      return m;
    };
    // Independent meshes still share geometry and material. This keeps a lone
    // friendly visible when the rest of the concealed batch is outside the camera.
    const instance = (t: Mesh, parent: TransformNode) => {
      if (!cloak) return part(t, parent);
      const m = t.clone(t.name + " " + id, parent, true);
      m.setEnabled(true);
      m.isVisible = true;
      m.visibility = 1;
      m.isPickable = true;
      m.metadata = { unitId: id };
      this.shadows.addShadowCaster(m);
      cloak.parts.push(m);
      return m;
    };
    const wheels: TransformNode[] = [];
    if (wall) {
      let source = this.walls.get(wall.model);
      if (!source) {
        source = buildingShell(
          this.scene,
          rivalRole(kind),
          this.age,
          wall.mask,
          factionColors[this.team],
          wall.arms,
        );
        source.setEnabled(false);
        this.walls.set(wall.model, source);
      }
      const section = instance(source, root);
      section.position.x = wall.offset;
      section.scaling.x = wall.width / 4;
      return {
        root,
        torso,
        arms: [],
        legs: [],
        wheels,
        kind,
        wallKey: wall.key,
      };
    }
    if (
      this.enemy &&
      enemySite(kind) &&
      kind !== 19 &&
      kind !== 22 &&
      rivalRole(kind) !== 29
    ) {
      const role = rivalRole(kind);
      if (!decoration(role) && role !== 4 && role !== 2) {
        if (!this.standard) {
          this.standard = rivalStandard(this.scene, this.team);
          this.standard.setEnabled(false);
        }
        const post = instance(this.standard, root);
        post.position.set(
          -halfWidth(role) + 0.4,
          0,
          BUILDINGS[role].half - 0.42,
        );
        if (role === 33) post.position.set(13.7, 0, 6.8);
      }
      const workplace = createWorkplace(this.scene, rivalRole(kind), this.age);
      if (workplace) {
        for (const mesh of [workplace.model, ...workplace.parts]) {
          mesh.parent = root;
          this.shadows.addShadowCaster(mesh);
        }
        return { root, torso, arms: [], legs: [], wheels, kind, workplace };
      }
    }
    const model = this.enemy ? rivalUnit(kind, this.age) : kind;
    // Rival structures and player vehicles have overlapping snapshot IDs.
    const car =
      this.age >= 6 && model === 17 && !(this.enemy && enemySite(kind));
    const structure = this.enemy && enemySite(kind);
    if (
      structure ||
      car ||
      (model >= 6 && ![8, 10, 12, 17, 19, 22].includes(model))
    ) {
      let vehicle = this.vehicles.get(kind);
      if (!vehicle) {
        vehicle = equipment(
          this.scene,
          kind,
          this.enemy,
          this.age,
          factionColors[this.team],
        );
        this.vehicles.set(kind, vehicle);
        for (const part of Object.values(vehicle)) part?.setEnabled(false);
      }
      if (!structure && (model === 20 || model === 21)) {
        instance(vehicle.frame, torso);
        const rotors: TransformNode[] = [];
        if (vehicle.rotor && vehicle.tail) {
          const main = instance(vehicle.rotor, torso),
            tail = instance(vehicle.tail, torso);
          main.position.y = 1.16;
          tail.position.set(0.19, 0.7, -2.94);
          rotors.push(main, tail);
        }
        return {
          root,
          torso,
          arms: [],
          legs: [],
          wheels,
          rotors,
          kind,
          aircraft: true,
        };
      }
      if (vehicle.rotor) {
        instance(vehicle.frame, torso);
        const rotors: TransformNode[] = [];
        for (const x of [-1.14, 1.14])
          for (const z of [-0.98, 0.98]) {
            const rotor = instance(vehicle.rotor, torso);
            rotor.position.set(x, 0.31, z);
            rotor.rotation.y = x * z;
            rotors.push(rotor);
          }
        return { root, torso, arms: [], legs: [], wheels, rotors, kind };
      }
      instance(vehicle.frame, root);
      const drone = vehicle.drone ? instance(vehicle.drone, root) : undefined;
      drone?.position.set(-1.16, 3.13, 0.14);
      const armored = this.age >= 6 && (model === 15 || model === 16);
      const freight = vehicle.cargo ? instance(vehicle.cargo, root) : undefined;
      freight?.setEnabled(false);
      if (vehicle.moving) instance(vehicle.moving, torso);
      if (model === 9) torso.position.y = 2.82;
      if (vehicle.wheel)
        for (const side of [-1, 1])
          for (const end of model === 11 && this.age < 6
            ? [0]
            : armored
              ? [-1, 0, 1]
              : model === 13 || model === 11
                ? [-1, 1, 2]
                : [-1, 1]) {
            // The authored wheel is already centred on the axle.
            const wheel = instance(vehicle.wheel, root);
            wheel.position.set(
              side * (kind === 6 ? 0.95 : 1.04),
              0.59,
              kind === 6 ? -2.14 + end * 0.79 : end * 0.96,
            );
            if (car) wheel.position.set(side * 0.91, 0.47, end * 0.96);
            else if ((model === 13 || model === 11) && this.age >= 6) {
              wheel.position.set(
                side * 0.87,
                0.51,
                end === 1 ? 1.09 : end === 2 ? -1.85 : -0.72,
              );
              wheel.scaling.setAll(0.51 / 0.7);
            } else if (model === 13) {
              const rear = end === -1;
              const radius = rear ? 0.69 : 0.43;
              wheel.position.set(
                side * (rear ? 0.85 : 0.72),
                radius,
                rear ? -0.59 : end === 1 ? 1.09 : -2.14,
              );
              wheel.scaling.setAll(radius / 0.7);
            }
            if (armored) {
              const tank = model === 16;
              wheel.position.set(
                side * (tank ? 1.18 : 1.04),
                tank ? 0.53 : 0.5,
                end * (tank ? 1 : 1.04),
              );
              wheel.scaling.setAll(tank ? 0.75 : 0.85);
            }
            wheels.push(wheel);
          }
      if (car || kind >= 7) {
        const operator =
          !(this.enemy && enemySite(kind)) &&
          (model === 11 || model === 16) &&
          this.age < 6
            ? attachOperator(
                root,
                (this.operator ??= operatorModel(
                  this.scene,
                  this.age,
                  this.enemy,
                  factionColors[this.team],
                )),
                this.foot,
                instance,
              )
            : undefined;
        return {
          root,
          torso,
          operator,
          drone,
          arms: [],
          legs: [],
          wheels,
          freight,
          sparks:
            !this.enemy && kind === 14
              ? Array.from({ length: 9 }, () => {
                  if (!this.serviceLight) {
                    this.serviceLight = clayPuff(
                      this.scene,
                      "#ffdf69",
                      "bright",
                    );
                    this.serviceLight.setEnabled(false);
                  }
                  const m = this.serviceLight.createInstance("Repair sparks");
                  m.parent = root;
                  m.isPickable = false;
                  m.setEnabled(false);
                  return m;
                })
              : undefined,
          kind,
        };
      }
    }
    let custom = this.specialists.get(kind);
    if (model >= 4 && !custom) {
      custom = specialist(
        this.scene,
        model,
        this.age,
        this.enemy,
        factionColors[this.team],
      );
      this.specialists.set(kind, custom);
      for (const mesh of [custom.body, ...custom.arms]) mesh.setEnabled(false);
    }
    const worker = kind === 1,
      rider = model === 2 || model === 6 || model === 8 || model === 17,
      appearance = worker ? workerAppearanceIndex(id) : undefined,
      workerModel =
        appearance === undefined ? undefined : this.workerTemplate(appearance);
    instance(
      custom?.body ?? workerModel?.body ?? this.bodies[kind === 3 ? 1 : 0],
      torso,
    );
    if (kind === 3 && this.age < 4) instance(this.quiver, torso);
    const arms: TransformNode[] = [],
      legs: TransformNode[] = [];
    for (let j = 0; j < 2; j++) {
      // Limb geometry is authored about its pivot. Animate the instance
      // itself instead of allocating an extra transform for every joint.
      const a = instance(
        custom
          ? custom.arms[j]
          : workerModel
            ? workerModel.arms[j]
            : kind === 3
              ? this.rangedArms[j]
              : this.arms[0][j],
        torso,
      );
      a.position.set(j ? 0.49 : -0.49, 1.38, 0.03);
      arms.push(a);
      const l = instance(workerModel?.foot ?? this.foot, rider ? torso : root);
      l.position.set(j ? 0.21 : -0.21, 0.57, 0);
      if (rider) {
        l.position.x = j ? 0.49 : -0.49;
        l.rotation.z = j ? -0.2 : 0.2;
      } else legs.push(l);
    }

    let horse: TransformNode | undefined, tail: TransformNode | undefined;
    if (rider) {
      torso.position.set(
        0,
        kind === 6 || (kind === 2 && this.age === 1) ? 0.68 : 1.12,
        kind === 6 || (kind === 2 && this.age === 1) ? -1.65 : -0.2,
      );
      if (kind === 2 && this.age === 1 && this.chariot && this.wheel) {
        instance(this.chariot, root);
        for (const side of [-1, 1]) {
          const wheel = new TransformNode("rolling chariot wheel", this.scene);
          wheel.parent = root;
          wheel.position.set(side * 0.92, 0.63, -1.6);
          const mesh = instance(this.wheel, wheel);
          mesh.rotation.y = Math.PI / 2;
          wheels.push(wheel);
        }
      }
      torso.scaling.setAll(0.85);
      horse = new TransformNode("horse bob", this.scene);
      horse.parent = root;
      instance(this.horse, horse);
      tail = new TransformNode("horse tail joint", this.scene);
      tail.parent = horse;
      tail.position.set(0, 1.32, -0.96);
      instance(this.tail, tail);
      for (let j = 0; j < 4; j++) {
        const l = instance(this.horseFoot, root);
        l.position.set(j % 2 ? 0.33 : -0.33, 0.84, j < 2 ? 0.49 : -0.67);
        legs.push(l);
      }
    }
    // Only haulers need cargo meshes. Avoid four unused instances per soldier.
    if (!worker && kind !== 6)
      return { root, torso, arms, legs, horse, tail, wheels, kind, cloak };
    const wood = part(this.wood, kind === 6 ? root : torso),
      stone = part(this.stone, kind === 6 ? root : torso);
    wood.position.set(0, 1.04, 0.5);
    if (kind === 6) {
      wood.position.set(0, 1.22, -2.61);
      wood.scaling.set(1.37, 1.9, 3.8);
    }
    stone.position.copyFrom(wood.position);
    const bronze = part(this.bronze, kind === 6 ? root : torso);
    if (kind === 6)
      for (const load of [stone, bronze]) load.scaling.set(1.7, 1.6, 2.7);
    bronze.position.copyFrom(wood.position);
    bronze.setEnabled(false);
    bronze.isPickable = false;
    wood.setEnabled(false);
    stone.setEnabled(false);
    wood.isPickable = stone.isPickable = false;
    const iron = part(this.iron, kind === 6 ? root : torso);
    if (kind === 6) iron.scaling.copyFrom(stone.scaling);
    iron.position.copyFrom(wood.position);
    iron.setEnabled(false);
    iron.isPickable = false;
    const sulfur = this.sulfur
      ? part(this.sulfur, kind === 6 ? root : torso)
      : undefined;
    if (sulfur) {
      sulfur.position.copyFrom(wood.position);
      if (kind === 6) sulfur.scaling.set(1.7, 1.6, 2.7);
      sulfur.setEnabled(false);
      sulfur.isPickable = false;
    }
    const coal = worker && this.coal ? part(this.coal, torso) : undefined;
    if (coal) {
      coal.isPickable = false;
      coal.position.copyFrom(wood.position);
      coal.setEnabled(false);
    }
    const mixedOre =
      (worker || kind === 6) && this.mixedOre
        ? part(this.mixedOre, kind === 6 ? root : torso)
        : undefined;
    if (mixedOre) {
      mixedOre.position.copyFrom(wood.position);
      if (kind === 6) mixedOre.scaling.set(1.72, 1.65, 2.7);
      mixedOre.setEnabled(false);
      mixedOre.isPickable = false;
    }
    return {
      root,
      torso,
      arms,
      legs,
      horse,
      tail,
      wood,
      stone,
      bronze,
      iron,
      mixedOre,
      coal,
      sulfur,
      wheels,
      kind,
      appearance,
    };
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
    wideView = false,
  ) {
    if (r.cloak && this.shimmer && this.haloLight) {
      // Only the ground halo fades. Opaque bodies keep depth writes, even
      // when a whole squad is concealed and the camera crosses a fog edge.
      const concealed = phase === 27 && !(r.root.metadata?.tower >= 0);
      const { halo, parts } = r.cloak;
      if (concealed !== halo.isEnabled(false)) {
        halo.setEnabled(concealed);
        for (const m of parts)
          m.material = concealed ? this.shimmer : clayMaterial(this.scene);
      }
      if (concealed) {
        const p = 0.5 + 0.5 * Math.cos(time * 4.8);
        this.haloLight.alpha = 0.35 + 0.6 * p;
        halo.scaling.setAll(0.9 + 0.21 * p);
        this.shimmer.emissiveColor.set(0.06 * p, 0.36 * p, 0.29 * p);
      }
    }
    if (paused) return;
    // Animate the same joints for both armies, including copied duel units.
    if (this.enemy && enemySite(r.kind)) return;
    const role = this.enemy ? rivalUnit(r.kind, this.age) : r.kind;
    // At city scale the idle bob is less than a pixel. Hold just the resting
    // infantry pose between orders, keeping the stealth pulse independent.
    const resting =
      wideView &&
      !walking &&
      !carry &&
      r.arms.length > 0 &&
      !r.horse &&
      !r.drone &&
      !r.operator &&
      (phase === 0 || phase === 10 || phase === 27);
    if (resting && r.resting) return;
    r.resting = resting;
    // Snappy, slightly stepped clay motion; distance/commands stay in the authoritative simulation.
    const t = Math.floor(time * 24) / 24,
      cycle = t * (role === 2 ? 11 : 9) + id * 1.7,
      bob = walking
        ? Math.abs(Math.sin(cycle)) * 0.055
        : resting
          ? 0
          : Math.sin(t * 2 + id) * 0.012;
    if (walking)
      for (const wheel of r.wheels)
        wheel.rotation.x =
          t * (role === 7 ? 4.7 : role === 13 ? 7 / wheel.scaling.x : 10);
    if (r.aircraft) {
      const lift = cargoKind;
      const hovering = role === 21;
      r.torso.position.y =
        lift * (hovering ? 0.14 : 0.062) * Math.sin(t * 3 + id);
      r.torso.rotation.x = lift * (walking && hovering ? 0.15 : 0);
      r.torso.rotation.z =
        lift * (hovering ? 0.04 : 0.1) * Math.sin(t * 2 + id);
      if (hovering && r.rotors && lift > 0) {
        r.rotors[0].rotation.y = time * 22;
        r.rotors[1].rotation.x = time * 29;
      }
      return;
    }
    if (r.rotors) {
      r.torso.position.y = 0.14 * Math.sin(t * 3 + id);
      r.torso.rotation.x = walking ? 0.19 : 0.035 * Math.cos(t * 2 + id);
      r.torso.rotation.z = 0.038 * Math.sin(t * 2.7 + id);
      for (const blade of r.rotors)
        blade.rotation.y =
          Math.sign(blade.position.x * blade.position.z) * (t * 45 + id);
      return;
    }
    if (r.drone) {
      const orbit = t * 1.4 + id;
      r.drone.position.set(
        -1.16 + 0.21 * Math.cos(orbit),
        3.13 + 0.16 * Math.sin(orbit * 2),
        0.14 + 0.57 * Math.sin(orbit),
      );
      r.drone.rotation.y = 0.56 * Math.sin(orbit);
      r.drone.rotation.x = walking ? 0.16 : 0;
    }
    r.freight?.setEnabled(carry > 0);
    r.sparks?.forEach((spark, i) => {
      const working = !walking && (phase === 9 || phase === 6);
      spark.setEnabled(working);
      if (!working) return;
      const p = (t * 2.7 + i * 0.17) % 1,
        a = i * 2.4;
      spark.position.set(
        Math.sin(a) * p * 1.35,
        1.7 + Math.sin(p * Math.PI) * (1.05 + (i % 3) * 0.48),
        1.05 + Math.cos(a) * p * 0.75,
      );
      const r = 0.1 + 0.12 * (1 - p);
      spark.scaling.set(r, r * 2, r);
      spark.rotation.z = Math.sin(a) * p * 2.3;
    });
    if (r.operator) animateOperator(r.operator, walking, cycle, bob);
    if (!r.horse && !r.arms.length) {
      if (role === 7 && this.age < 3)
        r.torso.position.z = phase === 7 ? Math.sin(t * 6.28) * 0.41 : 0;
      return;
    }
    r.torso.position.y =
      (r.horse
        ? role === 6 || (role === 2 && this.age === 1)
          ? 0.68
          : 1.12
        : 0) + bob;
    r.torso.rotation.z = walking ? Math.sin(cycle) * 0.035 : 0;
    const working =
        (role === 1 || role === 10) &&
        !walking &&
        (phase === 3 || phase === 6 || phase === 9),
      loaded = (role === 1 || role === 6) && carry > 0.01 && !working;
    r.torso.rotation.x = working ? 0.07 + Math.sin(t * 7 + id) * 0.09 : 0;
    for (let j = 0; j < r.legs.length; j++)
      r.legs[j].rotation.x = walking
        ? Math.sin(cycle + (j === 0 || j === 3 ? 0 : Math.PI)) *
          (role === 2 ? 0.55 : 0.48)
        : 0;
    r.arms.forEach((a, j) => {
      if (role === 19 || role === 22 || (this.age >= 6 && role === 4)) {
        a.rotation.x =
          phase === 7 ? -0.12 : walking ? 0.25 + 0.07 * Math.sin(cycle) : 0.16;
        return;
      }
      if (role === 3 && this.age >= 6) {
        a.rotation.x =
          phase === 7
            ? -0.12 + 0.036 * Math.sin(t * 56)
            : walking
              ? 0.12 + 0.046 * Math.sin(cycle)
              : 0.07;
        return;
      }
      a.rotation.x =
        role === 6
          ? -0.78
          : phase === 12
            ? -0.64 + 0.22 * Math.sin(t * 5 + j)
            : (role === 4 || role === 8) && j === 1
              ? phase === 7
                ? 0.9 + 0.42 * Math.sin(t * 6.28)
                : 0.12
              : phase === 7
                ? role === 3
                  ? -1.3 + (j ? Math.sin(t * 7) * 0.15 : 0)
                  : j
                    ? -0.6 - Math.sin(t * 8) * 0.8
                    : -0.3
                : loaded
                  ? -1.03
                  : working
                    ? j
                      ? -0.65 - Math.sin(t * 7 + id) * 0.9
                      : -0.2
                    : walking
                      ? Math.sin(cycle + j * Math.PI) * 0.3
                      : 0;
    });
    r.wood?.setEnabled(loaded && cargoKind === 0);
    r.stone?.setEnabled(
      loaded && (cargoKind === 1 || cargoKind === MINE_CARGO),
    );
    r.bronze?.setEnabled(
      loaded && (cargoKind === 2 || cargoKind === MINE_CARGO + 1),
    );
    r.iron?.setEnabled(loaded && cargoKind === 3);
    r.coal?.setEnabled(loaded && cargoKind === COAL_LOAD);
    r.mixedOre?.setEnabled(
      loaded && cargoKind >= MINE_CARGO + 2 && cargoKind < COAL_LOAD,
    );
    r.sulfur?.setEnabled(
      loaded && (cargoKind === 4 || cargoKind === MINE_CARGO + 3),
    );

    if (r.horse) r.horse.position.y = bob * 0.65;
    if (r.tail) r.tail.rotation.z = Math.sin(t * 3 + id) * 0.16;
  }
}
