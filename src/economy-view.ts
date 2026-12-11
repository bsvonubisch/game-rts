import { createClayBuilding } from "./clay-buildings";
import { fitBridge } from "./clay-bridge";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { height } from "./world";
import { foundationLevel } from "./building-ground";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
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
    description: "Train warriors and ranged units.",
  },
  {
    name: "Earthen causeway",
    wood: 80,
    stone: 30,
    half: 6,
    description: "Connect both river banks. Opens when construction finishes.",
  },
  {
    name: "Government hall",
    wood: 120,
    stone: 80,
    half: 4,
    description: "Lead your settlement and research the next age.",
  },
  {
    name: "Defense tower",
    wood: 160,
    stone: 100,
    half: 3,
    description:
      "Houses up to four of your archers; their elevated position adds range.",
  },
  {
    name: "Stable",
    wood: 120,
    stone: 60,
    half: 4,
    description:
      "Train mounted units: riders, armored riders and chariots as your settlement advances.",
  },
];
export class EconomyView {
  private age = 0;
  private healthBars: HealthBars;
  setAge(age: number) {
    if (age === this.age) return;
    this.clear();
    for (const p of this.previews.values()) p.dispose();
    this.previews.clear();
    this.age = age;
  }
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
    healthBar: HealthBar;
    healthOffset: number;
    kind: number;
  } | null)[] = [];
  private mats: Record<string, StandardMaterial> = {};
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    private ground: (x: number, z: number) => number = height,
  ) {
    this.healthBars = new HealthBars(scene, "#75b89a");
    const mat = (name: string, color: string) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      this.mats[name] = m;
      return m;
    };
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
  private createBuildingModel(kind: number) {
    return createClayBuilding(this.scene, this.shadows, kind, this.age);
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
          row.push(new Vector3(rx, this.ground(rx, rz) + 0.09, rz));
          column.push(new Vector3(tx, this.ground(tx, tz) + 0.09, tz));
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
      vertices:
        root?.getChildMeshes().reduce((n, m) => n + m.getTotalVertices(), 0) ??
        0,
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
    preview.position.set(
      x,
      kind === 3 ? 0 : foundationLevel(kind, x, z, rotation),
      z,
    );
    preview.rotation.y = rotation;
    if (kind === 3) fitBridge(preview, x, z, rotation, this.age);
    this.showExit(x, z, rotation, kind === 1 || kind === 2 || kind === 6);
    this.showFootprint(kind, x, z, rotation, valid);
  }
  private showFootprint(
    kind: number,
    x: number,
    z: number,
    rotation: number,
    valid: boolean,
  ) {
    this.ghost.setEnabled(true);
    this.ghost.rotation.y = rotation;
    this.ghost.scaling.set(
      (BUILDINGS[kind].half + 0.6) * 2,
      0.08,
      kind === 3 ? 5.5 : (BUILDINGS[kind].half + 0.6) * 2,
    );
    this.ghost.position.set(
      x,
      kind === 3 ? 0.2 : foundationLevel(kind, x, z, rotation) + 0.12,
      z,
    );
    this.ghostMat.diffuseColor = Color3.FromHexString(
      valid ? "#83d2a4" : "#e67c64",
    );
    this.ghostMat.emissiveColor = Color3.FromHexString(
      valid ? "#28563e" : "#672b22",
    );
  }
  highlightBuilding(id: number | null) {
    const b = id === null ? null : this.buildings[id];
    if (!b) {
      this.ghost.setEnabled(false);
      this.showGrid(false, 0, 0);
      return;
    }
    const p = b.root.position;
    this.showFootprint(b.kind, p.x, p.z, b.root.rotation.y, true);
    this.showGrid(true, p.x, p.z);
  }
  inspectFootprint() {
    return {
      visible: this.ghost.isEnabled(),
      position: this.ghost.position.asArray(),
      width: this.ghost.scaling.x,
      depth: this.ghost.scaling.z,
      rotation: this.ghost.rotation.y,
      gridVisible: !!this.placementGrid?.isEnabled(),
    };
  }
  healthAnchor(id: number) {
    const b = this.buildings[id];
    return b ? b.healthBar.position : null;
  }
  clear() {
    for (const b of this.buildings) {
      b?.root.dispose();
      b?.healthBar.dispose();
    }
    this.buildings = [];
    this.hideGhost();
  }
  update(data: Float32Array, rotations: Float32Array, health: Float32Array) {
    if (data.length / 4 < this.buildings.length) this.clear();
    for (let i = 0; i < data.length / 4; i++) {
      const [kind, x, z, progress] = Array.from(
        data.subarray(i * 4, i * 4 + 4),
      );
      let b = this.buildings[i];
      if (progress < 0) {
        if (b) this.gridKey = "";
        if (b) b.root.dispose();
        b?.healthBar.dispose();
        this.buildings[i] = null;
        continue;
      }
      if (!b) {
        this.gridKey = "";
        const { root, shell, scaffold } = this.createBuildingModel(kind);
        root.position.set(
          x,
          kind === 3 ? 0 : foundationLevel(kind, x, z, rotations[i] || 0),
          z,
        );
        for (const m of root.getChildMeshes()) {
          m.metadata = { buildingId: i, buildingKey: `built:${i}` };
          m.isPickable = true;
        }
        b = {
          root,
          shell,
          scaffold,
          kind,
          healthBar: this.healthBars.create("building health"),
          healthOffset:
            shell.getHierarchyBoundingVectors(true).max.y -
            root.position.y +
            0.7,
          progress: 0,
        };
        this.buildings[i] = b;
      }
      b.root.rotation.y = rotations[i] ?? 0;
      if (kind === 3) fitBridge(b.shell, x, z, b.root.rotation.y, this.age);
      b.progress = progress;
      b.shell.scaling.y = 0.12 + progress * 0.88;
      b.scaffold.setEnabled(progress < 1);
      const hp = health[i * 2],
        max = health[i * 2 + 1];
      b.healthBar.setEnabled(hp > 0 && hp < max);
      b.healthBar.position.copyFrom(b.root.position);
      b.healthBar.position.y += b.healthOffset;
      b.healthBar.scaling.set(3, 2, 1);
      b.healthBar.setFraction(hp / max);
    }
  }
  garrisonHeight(id: number) {
    return (this.buildings[id]?.root.position.y ?? 0) + 4.035;
  }
  inspectTowers(data: Float32Array) {
    return this.buildings.flatMap((b, id) =>
      b?.kind === 5
        ? [
            {
              id,
              complete: b.progress >= 1,
              crew: Array.from(
                { length: 4 },
                (_, slot) => data[id * 8 + slot * 2 + 1],
              ).filter((v) => v === 1).length,
              slots: Array.from(data.subarray(id * 8, id * 8 + 8)),
              position: b.root.position.asArray(),
            },
          ]
        : [],
    );
  }
  inspectHealthBars() {
    return this.buildings.map((b) =>
      b ? inspectHealthBar(b.healthBar) : null,
    );
  }
}
