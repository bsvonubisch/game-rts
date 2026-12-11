import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { height } from "./world";
export const BUILDINGS = [
  {
    name: "Hut",
    wood: 40,
    stone: 20,
    half: 3,
    description: "Housing for 8 people.",
  },
  {
    name: "Storehouse",
    wood: 60,
    stone: 30,
    half: 4,
    description: "Drop off resources and train new workers.",
  },
  {
    name: "Training grounds",
    wood: 100,
    stone: 60,
    half: 4,
    description: "Train warriors and horse riders.",
  },
];
export class EconomyView {
  workerTemplate: Mesh;
  cargoTemplate: Mesh;
  ghost: Mesh;
  private previews = new Map<number, TransformNode>();
  private exitMarker: TransformNode;
  private exitMat: StandardMaterial;
  private placementGrid: Mesh | null = null;
  private gridKey = "";
  private previewKind: number | null = null;
  private ghostMat: StandardMaterial;
  private buildings: ({
    root: TransformNode;
    shell: TransformNode;
    scaffold: TransformNode;
    progress: number;
  } | null)[] = [];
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
    this.exitMat = mat("unit exit gold", "#e4ba70");
    this.exitMat.emissiveColor = new Color3(0.4, 0.3, 0.1);
    this.exitMarker = new TransformNode("unit exit marker", scene);
    const ring = MeshBuilder.CreateTorus(
      "unit spawn area",
      { diameter: 5, thickness: 0.055, tessellation: 48 },
      scene,
    );
    ring.parent = this.exitMarker;
    ring.position.z = 7;
    ring.material = this.exitMat;
    ring.isPickable = false;
    const arrow = MeshBuilder.CreateLines(
      "exit direction",
      {
        points: [
          new Vector3(0, 0, 4.2),
          new Vector3(0, 0, 7),
          new Vector3(-0.6, 0, 6.2),
          new Vector3(0, 0, 7),
          new Vector3(0.6, 0, 6.2),
        ],
      },
      scene,
    );
    arrow.parent = this.exitMarker;
    arrow.color = Color3.FromHexString("#f0d7a0");
    arrow.isPickable = false;
    this.exitMarker.setEnabled(false);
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
  private createBuildingModel(kind: number) {
    const root = new TransformNode("building model " + kind, this.scene);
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
    } else if (kind === 2) {
      this.piece(
        "training lodge",
        { width: 4, height: 2.6, depth: 3.3 },
        "construction wall",
        shell,
        -1.3,
        1.4,
        -1.5,
      );
      for (const side of [-1, 1]) {
        const roof = this.piece(
          "training roof",
          { width: 2.5, height: 0.2, depth: 4.2 },
          "construction trim",
          shell,
          -1.3 + side * 1,
          3.2,
          -1.5,
        );
        roof.rotation.z = -side * 0.4;
      }
      this.piece(
        "training doorway",
        { width: 1.2, height: 1.9, depth: 0.12 },
        "worker leather",
        shell,
        -1.3,
        1.1,
        0.19,
      );
      for (const z of [-3, 0, 3]) {
        this.piece(
          "paddock post",
          { width: 0.16, height: 1.6, depth: 0.16 },
          "construction wood",
          shell,
          3.4,
          0.85,
          z,
        );
      }
      for (const y of [0.65, 1.3])
        this.piece(
          "paddock rail",
          { width: 0.12, height: 0.12, depth: 6.4 },
          "construction wood",
          shell,
          3.4,
          y,
          0,
        );
      for (const x of [-2, 0]) {
        this.piece(
          "training target post",
          { width: 0.13, height: 1.9, depth: 0.13 },
          "construction wood",
          shell,
          x,
          1,
          2.7,
        );
        const target = this.piece(
          "round training target",
          { height: 0.18, diameter: 1.1, tessellation: 12 },
          "construction roof",
          shell,
          x,
          1.8,
          2.7,
          "cylinder",
        );
        target.rotation.x = Math.PI / 2;
        const bullseye = this.piece(
          "target center",
          { height: 0.2, diameter: 0.4, tessellation: 12 },
          "construction trim",
          shell,
          x,
          1.8,
          2.71,
          "cylinder",
        );
        bullseye.rotation.x = Math.PI / 2;
      }
      this.piece(
        "training flagpole",
        { height: 4.6, diameter: 0.1, tessellation: 5 },
        "construction wood",
        shell,
        0.08,
        2.3,
        -2.8,
        "cylinder",
      );
      this.piece(
        "training banner",
        { width: 1.2, height: 0.8, depth: 0.05 },
        "construction trim",
        shell,
        2.25,
        4,
        -2.8,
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

    return { root, shell, scaffold };
  }
  private showGrid(show: boolean, x: number, z: number) {
    if (!show) {
      this.placementGrid?.setEnabled(false);
      return;
    }
    const cx = Math.round(x / 2) * 2,
      cz = Math.round(z / 2) * 2,
      key = cx + "," + cz;
    if (key !== this.gridKey || !this.placementGrid) {
      this.placementGrid?.dispose();
      const lines: Vector3[][] = [];
      for (let offset = -12; offset <= 12; offset += 2) {
        const row: Vector3[] = [],
          column: Vector3[] = [];
        for (let step = -12; step <= 12; step += 2) {
          const rx = cx + offset,
            rz = cz + step,
            tx = cx + step,
            tz = cz + offset;
          row.push(new Vector3(rx, height(rx, rz) + 0.07, rz));
          column.push(new Vector3(tx, height(tx, tz) + 0.07, tz));
        }
        lines.push(row, column);
      }
      const grid = MeshBuilder.CreateLineSystem(
        "placement grid",
        { lines },
        this.scene,
      );
      grid.color = Color3.FromHexString("#a6d3ac");
      grid.alpha = 0.5;
      grid.isPickable = false;
      this.placementGrid = grid;
      this.gridKey = key;
    }
    this.placementGrid.setEnabled(true);
  }
  hideGhost() {
    this.placementGrid?.setEnabled(false);
    this.ghost.setEnabled(false);
    for (const root of this.previews.values()) root.setEnabled(false);
    this.previewKind = null;
    this.exitMarker.setEnabled(false);
  }
  showExit(x: number, z: number, rotation: number, visible = true) {
    this.exitMarker.setEnabled(visible);
    if (visible) {
      this.exitMarker.position.set(x, height(x, z) + 0.2, z);
      this.exitMarker.rotation.y = rotation;
    }
  }
  hideExit() {
    this.exitMarker.setEnabled(false);
  }
  get preview() {
    const root =
      this.previewKind === null ? null : this.previews.get(this.previewKind);
    return {
      visible: !!root?.isEnabled(),
      gridVisible: !!this.placementGrid?.isEnabled(),
      kind: this.previewKind,
      meshes: root?.getChildMeshes().length ?? 0,
      rotation: root?.rotation.y ?? 0,
      exitVisible: this.exitMarker.isEnabled(),
    };
  }
  showGhost(
    kind: number,
    x: number,
    z: number,
    valid: boolean,
    rotation = 0,
    grid = true,
  ) {
    this.showGrid(grid, x, z);
    for (const [key, root] of this.previews) root.setEnabled(key === kind);
    let preview = this.previews.get(kind);
    if (!preview) {
      const model = this.createBuildingModel(kind);
      preview = model.root;
      model.scaffold.dispose();
      for (const mesh of preview.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.visibility = 0.62;
        this.shadows.removeShadowCaster(mesh);
      }
      this.previews.set(kind, preview);
    }
    this.previewKind = kind;
    preview.setEnabled(true);
    preview.position.set(x, height(x, z), z);
    preview.rotation.y = rotation;
    this.showExit(x, z, rotation, kind !== 0);
    this.ghost.setEnabled(true);
    this.ghost.rotation.y = rotation;
    this.ghost.scaling.set(
      (BUILDINGS[kind].half + 0.6) * 2,
      0.08,
      (BUILDINGS[kind].half + 0.6) * 2,
    );
    this.ghost.position.set(x, height(x, z) + 0.16, z);
    this.ghostMat.diffuseColor = Color3.FromHexString(
      valid ? "#83d2a4" : "#e67c64",
    );
    this.ghostMat.emissiveColor = Color3.FromHexString(
      valid ? "#28563e" : "#672b22",
    );
  }
  clear() {
    for (const b of this.buildings) {
      b?.root.dispose();
    }
    this.buildings = [];
    this.hideGhost();
  }
  update(data: Float32Array, rotations: Float32Array) {
    if (data.length / 4 < this.buildings.length) this.clear();
    for (let i = 0; i < data.length / 4; i++) {
      const [kind, x, z, progress] = Array.from(
        data.subarray(i * 4, i * 4 + 4),
      );
      let b = this.buildings[i];
      if (progress < 0) {
        if (b) b.root.dispose();
        this.buildings[i] = null;
        continue;
      }
      if (!b) {
        const { root, shell, scaffold } = this.createBuildingModel(kind);
        root.position.set(x, height(x, z), z);
        for (const m of root.getChildMeshes()) {
          m.metadata = { buildingId: i, buildingKey: `built:${i}` };
          m.isPickable = true;
        }
        b = { root, shell, scaffold, progress: 0 };
        this.buildings[i] = b;
      }
      b.root.rotation.y = rotations[i] ?? 0;
      b.progress = progress;
      b.shell.scaling.y = 0.12 + progress * 0.88;
      b.scaffold.setEnabled(progress < 1);
    }
  }
}
