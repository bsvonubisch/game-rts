import { rigDetails } from "../art/oil";
import { oilPlatform } from "../world/oil";
import type { VisibleAircraft } from "../art/workplaces";
import { rivalStandard } from "../art/rival-buildings";
import { decoration } from "../game/buildings";
import { WORKPLACE_SIZE } from "../game/buildings";
import { bastionDeck } from "../art/gunpowder-buildings";
import { lineSites, neighbors, wallFit, type Planned } from "../game/walls";
import { producer, garrisonSite } from "../game/roster";
import { BUILDINGS, halfWidth, exitPoint } from "../game/buildings";
import { createClayBuilding } from "../art/clay-buildings";
import { fitBridge } from "../art/clay-bridge";
import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { height } from "../world/world";
import { foundationLevel } from "../world/building-ground";
import { HealthBars, inspectHealthBar, type HealthBar } from "./health-bars";
import { ChimneySmoke } from "./chimney-smoke";
import type { WorkplaceModel } from "../art/workplaces";
import { nearView } from "./visibility";
export class EconomyView {
  private age = 0;
  private standard?: Mesh;
  private smoke?: ChimneySmoke;
  private healthBars: HealthBars;
  setAge(age: number) {
    if (age === this.age) return;
    this.clear();
    for (const p of this.previews.values()) p.dispose();
    this.previews.clear();
    for (const root of this.wallPreview) root.dispose();
    this.wallPreview = [];
    this.age = age;
  }
  ghost: Mesh;
  private previews = new Map<number, TransformNode>();
  private exitMarker: TransformNode;
  private exitArrow: Mesh;
  private exitMat: StandardMaterial;
  private placementGrid: Mesh | null = null;
  private gridKey = "";
  private previewKind: number | null = null;
  private ghostMat: StandardMaterial;
  private buildings: ({
    root: TransformNode;
    shell: TransformNode;
    scaffold: TransformNode;
    chimney?: Vector3;
    workplace?: WorkplaceModel;
    oil?: ReturnType<typeof rigDetails>;
    progress: number;
    healthBar: HealthBar;
    connections: number;
    arms?: number[];
    span: number;
    healthOffset: number;
    kind: number;
  } | null)[] = [];
  private mats: Record<string, StandardMaterial> = {};
  constructor(
    private scene: Scene,
    private shadows: ShadowGenerator,
    private ground: (x: number, z: number) => number = height,
    private onWatchFire?: (x: number, z: number) => void,
  ) {
    this.healthBars = new HealthBars(scene, "#75b89a");
    const mat = (name: string, color: string) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      this.mats[name] = m;
      return m;
    };
    for (const [key, color] of [
      ["planned", "#6ad596"],
      ["denied", "#fe5842"],
      ["upgrade", "#f6c054"],
    ]) {
      const m = mat(key, color);
      m.emissiveColor = m.diffuseColor.scale(0.5);
      m.alpha = 0.62;
    }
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
    ring.position.z = 0;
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
    arrow.position.z = -7;
    this.exitArrow = arrow;
    arrow.color = Color3.FromHexString("#f0d7a0");
    arrow.isPickable = false;
    this.exitMarker.setEnabled(false);
  }
  private createBuildingModel(
    kind: number,
    mask = 0,
    span = 12,
    arms?: number[],
  ) {
    return createClayBuilding(
      this.scene,
      this.shadows,
      kind,
      this.age,
      mask,
      span,
      arms,
    );
  }
  private showGrid(show: boolean, x: number, z: number, extent = 12) {
    if (!show) {
      this.placementGrid?.setEnabled(false);
      return;
    }
    const cx = Math.round(x / 2) * 2,
      cz = Math.round(z / 2) * 2,
      key = cx + "," + cz + "," + extent;
    if (key !== this.gridKey || !this.placementGrid) {
      this.placementGrid?.dispose();
      const lines: Vector3[][] = [];
      for (let offset = -extent; offset <= extent; offset += 2) {
        const row: Vector3[] = [],
          column: Vector3[] = [];
        for (let step = -extent; step <= extent; step += 2) {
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
  private wallPreview: TransformNode[] = [];
  private sites: ReturnType<typeof lineSites> = [];
  private hiddenWalls: TransformNode[] = [];
  showDefense(pieces: Planned[], valid: boolean) {
    this.hideGhost();
    if (!pieces.length) return;
    const world = [...this.sites, ...pieces],
      hasBlock = pieces.some((p) => p.blocked);
    pieces.forEach((p, i) => {
      const upgraded = this.buildings[p.replace];
      if (upgraded?.kind === 10 || upgraded?.kind === 11) {
        upgraded.root.setEnabled(false);
        this.hiddenWalls.push(upgraded.root);
      }
      const mask =
        p.kind === 29 || p.kind === 10 || p.kind === 5
          ? neighbors(p, world)
          : 0;
      const fit = p.kind === 10 ? wallFit(p, world, this.age, mask) : undefined;
      const key = [p.kind, mask, fit?.arms].join("/");
      let root = this.wallPreview[i];
      if (root?.metadata?.key !== key) {
        root?.dispose();
        root = this.previewFor(p.kind, mask, 12, fit?.arms).clone(
          "fortification preview",
          null,
        )!;
        this.wallPreview[i] = root;
        const pad = MeshBuilder.CreateBox(
          "defense plan",
          { width: 3.93, depth: 3.93, height: 0.12 },
          this.scene,
        );
        pad.parent = root;
        pad.position.y = 0.12;
        pad.isPickable = false;
        if (p.kind === 11) {
          for (const dir of [-1, 1]) {
            const arrow = MeshBuilder.CreateLines(
              "open passage",
              {
                points: [
                  new Vector3(0, 0.29, dir * 1.1),
                  new Vector3(0, 0.29, dir * 3),
                  new Vector3(-0.44, 0.29, dir * 2.52),
                  new Vector3(0, 0.29, dir * 3),
                  new Vector3(0.44, 0.29, dir * 2.52),
                ],
              },
              this.scene,
            );
            arrow.parent = root;
            arrow.color = Color3.FromHexString("#ffe399");
            arrow.isPickable = false;
          }
        }
        root.metadata = { key, pad };
      }
      root.metadata.pad.material =
        this.mats[
          p.blocked || (!valid && !hasBlock)
            ? "denied"
            : p.replace >= 0
              ? "upgrade"
              : "planned"
        ];
      root.position.set(
        p.x,
        foundationLevel(p.kind, p.x, p.z, p.rotation),
        p.z,
      );
      root.rotation.y = p.rotation;
      if (fit) {
        root.scaling.x = fit.width / 4;
        root.position.x += fit.offset * Math.cos(p.rotation);
        root.position.z -= fit.offset * Math.sin(p.rotation);
      }
      root.setEnabled(true);
    });
  }
  private restoreWalls() {
    for (const root of this.hiddenWalls)
      if (!root.isDisposed()) root.setEnabled(true);
    this.hiddenWalls.length = 0;
  }
  hideGhost() {
    this.restoreWalls();
    for (const root of this.wallPreview) root.setEnabled(false);
    this.placementGrid?.setEnabled(false);
    this.ghost.setEnabled(false);
    for (const root of this.previews.values()) root.setEnabled(false);
    this.previewKind = null;
    this.exitMarker.setEnabled(false);
  }
  showExit(x: number, z: number, rotation: number, kind: number) {
    const visible = producer(kind);
    this.exitMarker.setEnabled(visible);
    if (visible) {
      const pad = kind === 33,
        p = exitPoint(x, z, rotation, kind);
      this.exitArrow.setEnabled(!pad);
      const y = pad ? height(x, z) + 0.58 : height(p.x, p.z) + 0.2;
      this.exitMarker.position.set(p.x, y, p.z);
      this.exitMarker.rotation.y = rotation;
    }
  }
  hideExit() {
    this.exitMarker.setEnabled(false);
  }
  get preview() {
    const root =
      this.previewKind === null
        ? this.wallPreview[0]
        : this.previews.get(this.previewKind);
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
  private previewFor(kind: number, mask = 0, span = 12, arms?: number[]) {
    const key = kind + mask * 100;
    let preview = this.previews.get(key);
    if (
      preview &&
      ((kind === 3 && preview.metadata?.span !== span) ||
        (kind === 10 && preview.metadata?.shape !== arms?.join()))
    ) {
      preview.dispose();
      preview = undefined;
    }
    if (!preview) {
      const model = this.createBuildingModel(kind, mask, span, arms);
      if (arms) model.root.metadata = { shape: arms.join() };
      if (kind === 3) model.root.metadata = { span };
      preview = model.root;
      model.scaffold.dispose();
      for (const mesh of preview.getChildMeshes()) {
        mesh.isPickable = false;
        mesh.visibility = 0.62;
        this.shadows.removeShadowCaster(mesh);
      }
      this.previews.set(key, preview);
      preview.setEnabled(false);
    }
    return preview;
  }
  showGhost(
    kind: number,
    x: number,
    z: number,
    valid: boolean,
    rotation = 0,
    grid = true,
    span = 12,
  ) {
    for (const root of this.wallPreview) root.setEnabled(false);
    this.restoreWalls();
    this.showGrid(grid, x, z, kind === 33 ? 20 : 12);
    for (const [key, root] of this.previews) root.setEnabled(key === kind);
    const preview = this.previewFor(kind, 0, span);
    this.previewKind = kind;
    preview.setEnabled(true);
    preview.position.set(
      x,
      kind === 3 ? 0 : foundationLevel(kind, x, z, rotation),
      z,
    );
    preview.rotation.y = rotation;
    if (kind === 3) fitBridge(preview, x, z, rotation, this.age, span);
    this.showExit(x, z, rotation, kind);
    this.showFootprint(kind, x, z, rotation, valid, span);
  }
  private showFootprint(
    kind: number,
    x: number,
    z: number,
    rotation: number,
    valid: boolean,
    span = 12,
  ) {
    this.ghost.setEnabled(true);
    this.ghost.rotation.y = rotation;
    this.ghost.scaling.set(
      kind === 3 ? span + 1.2 : (halfWidth(kind) + 0.6) * 2,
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
    this.showFootprint(b.kind, p.x, p.z, b.root.rotation.y, true, b.span);
    this.showGrid(false, p.x, p.z);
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
  update(
    data: Float32Array,
    rotations: Float32Array,
    health: Float32Array,
    workplaces: Float32Array,
    tech = 0,
  ) {
    // Only recalculate wall and rail connections after a change to the line.
    const sites = lineSites(data, rotations);
    const lineChanged =
      sites.length !== this.sites.length ||
      sites.some((site, i) => {
        const old = this.sites[i];
        return (
          site.id !== old.id ||
          site.kind !== old.kind ||
          site.x !== old.x ||
          site.z !== old.z ||
          site.rotation !== old.rotation
        );
      });
    this.sites = sites;
    if (data.length / 4 < this.buildings.length) this.clear();
    for (let i = 0; i < data.length / 4; i++) {
      const kind = data[i * 4],
        x = data[i * 4 + 1],
        z = data[i * 4 + 2],
        progress = data[i * 4 + 3];
      let b = this.buildings[i];
      if (progress < 0) {
        if (b) this.gridKey = "";
        if (b) b.root.dispose();
        b?.healthBar.dispose();
        this.buildings[i] = null;
        continue;
      }
      const connections =
        b && !lineChanged
          ? b.connections
          : kind === 29 || kind === 10 || kind === 5
            ? neighbors({ kind, x, z, rotation: rotations[i] }, this.sites)
            : 0;
      const arms =
        b && !lineChanged
          ? b.arms
          : kind === 10 && connections & 10
            ? wallFit(
                { x, z, rotation: rotations[i], kind },
                sites,
                this.age,
                connections,
              ).arms
            : undefined;
      const span = kind === 3 ? workplaces[i * WORKPLACE_SIZE + 9] || 12 : 0;
      if (
        b &&
        (b.kind !== kind ||
          b.connections !== connections ||
          b.span !== span ||
          (b.arms !== arms && b.arms?.join() !== arms?.join()))
      ) {
        b.root.dispose();
        b.healthBar.dispose();
        this.buildings[i] = b = null;
      }
      if (!b) {
        this.gridKey = "";
        const { root, shell, scaffold, chimney, workplace } =
          this.createBuildingModel(kind, connections, span, arms);
        if (
          window.firstDawnPeer &&
          !decoration(kind) &&
          ![2, 3, 4, 10, 11, 29].includes(kind)
        ) {
          if (!this.standard) {
            this.standard = rivalStandard(this.scene, 0);
            this.standard.setEnabled(false);
          }
          const post = this.standard.createInstance("town standard");
          post.parent = shell;
          post.setEnabled(true);
          post.position.set(
            -halfWidth(kind) + 0.4,
            0,
            BUILDINGS[kind].half - 0.42,
          );
          if (kind === 33) post.position.set(13.7, 0, 6.8);
        }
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
          chimney,
          workplace,
          oil: kind === 37 ? rigDetails(this.scene, shell) : undefined,
          kind,
          connections,
          arms,
          span,
          healthBar: this.healthBars.create(),
          healthOffset:
            shell.getHierarchyBoundingVectors(true).max.y -
            root.position.y +
            0.7,
          progress: 0,
        };
        b.healthBar.scaling.set(3, 2, 1);
        this.buildings[i] = b;
      }
      const angle = rotations[i] ?? 0;
      if (
        b.root.position.x !== x ||
        b.root.position.z !== z ||
        b.root.rotation.y !== angle
      ) {
        b.root.position.set(
          x,
          kind === 3 ? 0 : foundationLevel(kind, x, z, angle),
          z,
        );
        this.gridKey = "";
      }
      if (b.root.rotation.y !== angle) b.root.rotation.y = angle;
      if (kind === 10 && (lineChanged || !b.shell.metadata?.wallFitted)) {
        const fit = wallFit(
          { x, z, rotation: angle, kind },
          sites,
          this.age,
          connections,
        );
        b.shell.scaling.x = fit.width / 4;
        b.shell.position.x = fit.offset;
        b.shell.metadata = { wallFitted: true };
      }
      if (kind === 3)
        fitBridge(b.shell, x, z, b.root.rotation.y, this.age, span);
      if (b.chimney && b.progress < 1 && progress >= 1) {
        this.smoke ??= new ChimneySmoke(this.scene);
        this.smoke.attach(i, b.root, b.chimney);
      }
      if (kind === 32 && b.progress < 1 && progress >= 1) {
        this.smoke ??= new ChimneySmoke(this.scene);
        for (const x of [-1.76, 1.76])
          this.smoke.attach(i, b.root, new Vector3(x, 5.4, -1.62), "station");
      }
      b.progress = progress;
      const scale = 0.12 + progress * 0.88;
      if (b.shell.scaling.y !== scale) b.shell.scaling.y = scale;
      b.workplace?.update(workplaces, i * WORKPLACE_SIZE);
      b.scaffold.setEnabled(progress < 1);
      const hp = health[i * 2],
        max = health[i * 2 + 1];
      if (b.oil) {
        b.oil.deck.setEnabled(oilPlatform(x, z, angle, tech));
        b.oil.leak.setEnabled(progress >= 1 && hp > 0 && hp < max * 0.5);
      }
      b.healthBar.setEnabled(hp > 0 && hp < max);
      b.healthBar.position.set(x, b.root.position.y + b.healthOffset, z);
      b.healthBar.setFraction(hp / max);
    }
  }
  watchStates() {
    return this.buildings.flatMap((b) =>
      b?.workplace?.watchState && b.progress === 1 && b.shell.isEnabled()
        ? [b.workplace.watchState()]
        : [],
    );
  }
  animate(
    time: number,
    opening: number,
    aircraft: readonly VisibleAircraft[],
    stationLoad: number,
  ) {
    this.smoke?.animate(time, stationLoad);
    for (const b of this.buildings) {
      if (!b) continue;
      const visible =
        this.buildings.length < 48 ||
        nearView(this.scene, b.root.position, Math.max(18, b.span / 2 + 8));
      b.shell.setEnabled(visible);
      if (visible && b.progress === 1) {
        if (!b.oil?.leak.isEnabled(false)) b.workplace?.animate?.(time);
        if (b.workplace?.track?.(time, b.root, aircraft))
          this.onWatchFire?.(b.root.position.x, b.root.position.z);
        b.workplace?.open?.(opening);
      }
    }
  }
  attachEngine = (root: Mesh) => {
    this.smoke ??= new ChimneySmoke(this.scene);
    this.smoke.attach(
      root.uniqueId,
      root,
      new Vector3(0, 2.78, 1.08),
      "engine",
    );
  };
  inspectSmoke() {
    return this.smoke?.inspect() ?? [];
  }
  garrisonHeight(id: number) {
    return (
      (this.buildings[id]?.root.position.y ?? 0) +
      (this.age >= 4
        ? bastionDeck(this.buildings[id]?.kind === 13)
        : this.buildings[id]?.kind === 13
          ? 4.65
          : 4.035)
    );
  }
  inspectTowers(data: Float32Array) {
    return this.buildings.flatMap((b, id) =>
      b && garrisonSite(b.kind)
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
