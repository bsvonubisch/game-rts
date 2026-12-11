import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { height } from "./world";
export const BUILDINGS = [
  {
    name: "Hut",
    wood: 40,
    stone: 20,
    half: 3,
    description: "A new home for your settlement.",
  },
  {
    name: "Storehouse",
    wood: 60,
    stone: 30,
    half: 4,
    description: "Workers can drop off wood and stone here.",
  },
];
export class EconomyView {
  workerTemplate: Mesh;
  cargoTemplate: Mesh;
  ghost: Mesh;
  private ghostMat: StandardMaterial;
  private buildings: {
    root: TransformNode;
    shell: TransformNode;
    scaffold: TransformNode;
    label: HTMLDivElement;
    progress: number;
  }[] = [];
  private mats: Record<string, StandardMaterial> = {};
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    const mat = (name: string, color: string) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      this.mats[name] = m;
      return m;
    };
    mat("worker cloth", "#d2a34f");
    mat("worker skin", "#c7976b");
    mat("worker leather", "#6d5036");
    mat("construction wood", "#8d6942");
    mat("construction stone", "#8d978b");
    mat("construction wall", "#b6a887");
    mat("construction roof", "#b9a268");
    mat("construction trim", "#63948a");
    const parts: Mesh[] = [];
    const part = (
      mesh: Mesh,
      x: number,
      y: number,
      z: number,
      material: string,
    ) => {
      mesh.position.set(x, y, z);
      mesh.material = this.mats[material];
      parts.push(mesh);
      return mesh;
    };
    part(
      MeshBuilder.CreateCylinder(
        "worker tunic",
        {
          height: 0.72,
          diameterTop: 0.5,
          diameterBottom: 0.65,
          tessellation: 6,
        },
        scene,
      ),
      0,
      0.95,
      0,
      "worker cloth",
    );
    part(
      MeshBuilder.CreateSphere(
        "worker head",
        { diameter: 0.43, segments: 4 },
        scene,
      ),
      0,
      1.56,
      0,
      "worker skin",
    );
    part(
      MeshBuilder.CreateCylinder(
        "worker hat",
        { height: 0.12, diameter: 0.64, tessellation: 8 },
        scene,
      ),
      0,
      1.76,
      0,
      "worker cloth",
    );
    part(
      MeshBuilder.CreateCylinder(
        "worker hat top",
        {
          height: 0.22,
          diameterTop: 0.31,
          diameterBottom: 0.45,
          tessellation: 8,
        },
        scene,
      ),
      0,
      1.87,
      0,
      "worker cloth",
    );
    for (const x of [-0.36, 0.36])
      part(
        MeshBuilder.CreateCylinder(
          "worker arm",
          { height: 0.55, diameter: 0.16, tessellation: 5 },
          scene,
        ),
        x,
        1.0,
        0.08,
        "worker skin",
      );
    const handle = part(
      MeshBuilder.CreateBox(
        "axe handle",
        { width: 0.06, height: 0.9, depth: 0.06 },
        scene,
      ),
      0.4,
      1.12,
      0.2,
      "construction wood",
    );
    handle.rotation.z = -0.4;
    part(
      MeshBuilder.CreateBox(
        "stone axe",
        { width: 0.35, height: 0.2, depth: 0.13 },
        scene,
      ),
      0.55,
      1.48,
      0.2,
      "construction stone",
    );
    this.workerTemplate = Mesh.MergeMeshes(
      parts,
      true,
      true,
      undefined,
      false,
      true,
    )!;
    this.workerTemplate.setEnabled(false);
    this.workerTemplate.isPickable = false;
    this.cargoTemplate = MeshBuilder.CreateBox(
      "cargo template",
      { width: 0.52, height: 0.48, depth: 0.35 },
      scene,
    );
    this.cargoTemplate.material = this.mats["worker leather"];
    this.cargoTemplate.isPickable = false;
    this.cargoTemplate.setEnabled(false);
    this.ghostMat = mat("placement ghost", "#83d2a4");
    this.ghostMat.alpha = 0.28;
    this.ghostMat.emissiveColor = new Color3(0.1, 0.3, 0.15);
    this.ghost = MeshBuilder.CreateBox(
      "building footprint",
      { size: 1 },
      scene,
    );
    this.ghost.material = this.ghostMat;
    this.ghost.isPickable = false;
    this.ghost.setEnabled(false);
    this.createDepot();
  }
  private piece(
    name: string,
    options: any,
    material: string,
    parent: TransformNode,
    x: number,
    y: number,
    z: number,
    shape = "box",
  ) {
    const m =
      shape === "cylinder"
        ? MeshBuilder.CreateCylinder(name, options, this.scene)
        : MeshBuilder.CreateBox(name, options, this.scene);
    m.material = this.mats[material];
    m.parent = parent;
    m.position.set(x, y, z);
    m.isPickable = false;
    this.shadows.addShadowCaster(m);
    m.receiveShadows = true;
    return m;
  }
  private createDepot() {
    const root = new TransformNode("starting camp stockpile", this.scene);
    root.position.set(-9, height(-9, 0), 0);
    this.piece(
      "stockpile platform",
      { width: 3, height: 0.12, depth: 2.4 },
      "construction wood",
      root,
      0,
      0.06,
      0,
    );
    for (let i = 0; i < 5; i++) {
      const log = this.piece(
        "stockpile timber",
        { height: 1.6, diameter: 0.3, tessellation: 6 },
        "construction wood",
        root,
        -0.7 + (i % 3) * 0.35,
        0.3 + Math.floor(i / 3) * 0.3,
        0,
        "cylinder",
      );
      log.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 3; i++)
      this.piece(
        "stockpile stones",
        { size: 0.4 },
        "construction stone",
        root,
        0.7,
        0.25 + i * 0.12,
        -0.4 + i * 0.4,
      );
    const post = this.piece(
      "camp marker",
      { height: 2.6, diameter: 0.1, tessellation: 5 },
      "construction wood",
      root,
      1.5,
      1.3,
      0,
      "cylinder",
    );
    this.piece(
      "camp flag",
      { width: 0.8, height: 0.65, depth: 0.04 },
      "construction trim",
      root,
      1.88,
      2.1,
      0,
    );
  }
  showGhost(kind: number, x: number, z: number, valid: boolean) {
    this.ghost.setEnabled(true);
    this.ghost.scaling.set(
      (BUILDINGS[kind].half + 0.6) * 2,
      2.8,
      (BUILDINGS[kind].half + 0.6) * 2,
    );
    this.ghost.position.set(x, height(x, z) + 1.4, z);
    this.ghostMat.diffuseColor = Color3.FromHexString(
      valid ? "#83d2a4" : "#e67c64",
    );
    this.ghostMat.emissiveColor = Color3.FromHexString(
      valid ? "#28563e" : "#672b22",
    );
  }
  clear() {
    for (const b of this.buildings) {
      b.root.dispose();
      b.label.remove();
    }
    this.buildings = [];
    this.ghost.setEnabled(false);
  }
  update(data: Float32Array) {
    if (data.length / 4 < this.buildings.length) this.clear();
    for (let i = 0; i < data.length / 4; i++) {
      const [kind, x, z, progress] = Array.from(
        data.subarray(i * 4, i * 4 + 4),
      );
      let b = this.buildings[i];
      if (!b) {
        const root = new TransformNode("building " + i, this.scene);
        root.position.set(x, height(x, z), z);
        const shell = new TransformNode("building shell", this.scene);
        shell.parent = root;
        const scaffold = new TransformNode("building scaffold", this.scene);
        scaffold.parent = root;
        const h = BUILDINGS[kind].half;
        this.piece(
          "stone foundation",
          { width: h * 2, height: 0.25, depth: h * 2 },
          "construction stone",
          root,
          0,
          0.12,
          0,
        );
        if (kind === 0) {
          this.piece(
            "hut walls",
            { height: 2.5, diameter: 4.7, tessellation: 10 },
            "construction wall",
            shell,
            0,
            1.4,
            0,
            "cylinder",
          );
          this.piece(
            "hut roof",
            {
              height: 2.3,
              diameterBottom: 5.8,
              diameterTop: 0.1,
              tessellation: 10,
            },
            "construction roof",
            shell,
            0,
            3.8,
            0,
            "cylinder",
          );
          this.piece(
            "hut doorway",
            { width: 1, height: 1.9, depth: 0.12 },
            "worker leather",
            shell,
            0,
            1.05,
            2.39,
          );
        } else {
          this.piece(
            "storehouse walls",
            { width: 6.4, height: 3, depth: 5.5 },
            "construction wall",
            shell,
            0,
            1.65,
            0,
          );
          for (const side of [-1, 1]) {
            const roof = this.piece(
              "storehouse roof",
              { width: 3.85, height: 0.2, depth: 6.5 },
              "construction roof",
              shell,
              side * 1.6,
              3.9,
              0,
            );
            roof.rotation.z = side * -0.38;
          }
          this.piece(
            "storehouse door",
            { width: 2.3, height: 2.3, depth: 0.14 },
            "worker leather",
            shell,
            0,
            1.4,
            2.8,
          );
          this.piece(
            "storehouse banner",
            { width: 1.2, height: 0.7, depth: 0.16 },
            "construction trim",
            shell,
            0,
            3,
            2.82,
          );
          for (let k = 0; k < 3; k++)
            this.piece(
              "storage crates",
              { size: 0.7 },
              "construction wood",
              shell,
              -2 + k * 0.8,
              0.6,
              3.1,
            );
        }
        for (const dx of [-h, h])
          for (const dz of [-h, h])
            this.piece(
              "scaffold post",
              { width: 0.13, height: 4, depth: 0.13 },
              "construction wood",
              scaffold,
              dx,
              2,
              dz,
            );
        for (const z of [-h, h])
          this.piece(
            "scaffold beam",
            { width: h * 2, height: 0.13, depth: 0.13 },
            "construction wood",
            scaffold,
            0,
            3,
            z,
          );
        for (const m of root.getChildMeshes()) {
          m.metadata = { buildingId: i };
          m.isPickable = true;
        }
        const label = document.createElement("div");
        label.className = "building-label";
        document.body.appendChild(label);
        b = { root, shell, scaffold, label, progress: 0 };
        this.buildings.push(b);
      }
      b.progress = progress;
      b.shell.scaling.y = 0.12 + progress * 0.88;
      b.scaffold.setEnabled(progress < 1);
      b.label.innerHTML = `${BUILDINGS[kind].name}${progress < 1 ? ` · ${Math.floor(progress * 100)}%<div><i style="width:${progress * 100}%"></i></div>` : ""}`;
    }
  }
  positionLabels(
    project: (x: number, y: number, z: number) => { x: number; y: number },
  ) {
    for (const b of this.buildings) {
      const p = project(
        b.root.position.x,
        b.root.position.y + 5,
        b.root.position.z,
      );
      b.label.style.left = p.x + "px";
      b.label.style.top = p.y + "px";
      b.label.hidden =
        p.x < 0 || p.x > innerWidth || p.y < 95 || p.y > innerHeight - 250;
    }
  }
}
