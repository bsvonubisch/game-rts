import { gatherBlock, workCursors } from "./ui/work-cursors";
import { ageRequirements } from "./ui/age-requirements";
import { actionFeedback, missingStock } from "./ui/action-feedback";
import {
  workplaceActivity,
  mineSummary,
  buildingLabel,
  buildPrice,
  STATUE_BRONZE,
} from "./game/buildings";
import { INDUSTRIAL_METAL } from "./game/ages";
import { AcademyPanel } from "./ui/academy-panel";
import {
  projects,
  homeCapacity,
  completedProject,
  metalYield,
  knows,
  refiningSeconds,
} from "./game/technologies";
import { setupSound } from "./ui/sound-controls";
import { setupMinimapDrag } from "./ui/minimap-drag";
import { enemyHint, enemySite } from "./game/rival";
import {
  GRID_SIZE,
  HALF_MAP,
  EDGE,
  BUILD_LIMIT,
  cellIndex,
} from "./world/map-size";
import { TrainCamera } from "./render/train-camera";
import { RailView } from "./art/railway";
import { CoastalLine } from "./art/coastal-line";
import { FreightDesk } from "./ui/freight-desk";
import { lineSites, planLine, wallTool, masonryJoint } from "./game/walls";
import { describeLine } from "./ui/defense-plan";
import {
  retired,
  buildIds,
  recruits,
  producer as hasRecruits,
  unitLabel,
  rangedReach,
  canGarrison,
  fighter,
  unitGroup,
  productionSummary,
  specialistInfo,
  workplace,
  freightSite,
  garrisonSite,
  airborne,
  isFort,
} from "./game/roster";
import { hasBuilding } from "./game/buildings";
import { nearView, limitSceneWork } from "./render/visibility";
import { ageGuide, useDiscovery } from "./ui/age-guide";
import { updateUnlocks } from "./ui/unlocks";
import { trackEdgePan } from "./ui/edge-pan";
import { Minimap } from "./ui/minimap";
import { attachMatch } from "./multiplayer/peer";
const peer = window.firstDawnPeer;
import { chooseMap } from "./ui/map-picker";
import { maps } from "./world/battlefields";
import {
  confirmReset,
  setupLayoutControls,
  restoreValley,
} from "./ui/layout-controls";
import { captureLayout, demoTown, type Layout } from "./game/layout";
import { showQueue } from "./ui/training-panel";
import { WorkplacePanel } from "./ui/workplace-panel";
import { OverlayLayout } from "./ui/overlay-layout";
import { ActivityLog } from "./ui/activity-log";
import { formationSlots } from "./game/formations";
import { portrait } from "./ui/recruitment";
import { ControlGroups, buildingTabs, groupPicture } from "./ui/control-groups";
import { UnitRanges } from "./render/unit-ranges";
import { BuildingRange } from "./render/building-range";
import { zones, selectedYard, unitHasZone } from "./game/influence";
import { WorldBadges } from "./ui/world-badges";
import { oilPlatform } from "./world/oil";
import {
  energyDisplay,
  powerFactor,
  drillPreview,
  serviceStatus,
  powerPreview,
  drillStatus,
} from "./ui/energy";
import { AGES, ageCostLabel } from "./game/ages";
import { aircraftHeight } from "./render/altitude";
import { droneHeight } from "./render/casualties";
import { Scouting } from "./game/scouting";
import { factionColors, mapColors } from "./game/colors";
import { CombatView } from "./render/combat-view";
import {
  TransportPanel,
  manifest,
  showCarrierHint,
  infantry,
} from "./ui/transport";
import { TowerPanel } from "./ui/tower-panel";
import { BuildingStatus } from "./ui/building-status";
import { SelectionHealth } from "./ui/selection-health";
import { townView, towns } from "./game/town-presets";
import { isModernDemo } from "./game/modern-demo";
import { SelectionRings } from "./render/selection-rings";
import { MoveOverlay } from "./render/move-overlay";
import { AirOrders } from "./ui/air-orders";
import { AirEffects } from "./render/air-effects";
import { rivalNames } from "./game/rival";
import { watchDisplay } from "./render/display-health";
import { RallyView } from "./render/rally-view";
import { ConstructionView } from "./ui/construction-view";
import {
  mapSeed,
  mapKind,
  field,
  homeShift,
  homeShiftZ,
  fordDistance,
  crossing,
  riverHalfWidth,
  riverX,
  MIN_SPAN,
  MAX_SPAN,
} from "./world/river";
import { bridgeSurface } from "./art/clay-bridge";
import { showCoverage } from "./ui/coverage";
import { setupFoundry } from "./ui/foundry";
import { setupToolbars } from "./ui/toolbars";
import { decorateHUD } from "./ui/hud-icons";
import { Engine } from "@babylonjs/core/Engines/engine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Culling/ray";
import {
  height,
  terrainBlocked,
  blocked,
  isBlocked,
  STARTING_WARRIORS,
  resources,
  RESOURCE_CAPACITY,
  resourceName,
} from "./world/world";
import { createClayWorld } from "./world/clay-world";
import { ClayUnits, type ClayRig } from "./art/clay-units";
import { FogOfWar } from "./render/fog-of-war";
import { ResourceView, resourceStage } from "./render/resource-view";
import { EconomyView } from "./render/economy-view";
import {
  BUILDINGS,
  halfWidth,
  exitPoint,
  MAX_BUILDINGS,
  MINE_LOADS,
  MINE_CARGO,
  WORKPLACE_SIZE,
  staffing,
  loadLabel,
} from "./game/buildings";
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
let canvas = $<HTMLCanvasElement>("battlefield");
const mini = $<HTMLCanvasElement>("minimap");
const minimap = new Minimap(mini, $("north-pointer"));
const overlayLayout = new OverlayLayout();
const activityLog = new ActivityLog();
const { mixer, sounds } = setupSound();
let rival = new Float32Array(0);
const countFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});
const formatCount = (value: number) =>
  countFormat.format(Math.floor(value + 0.001));

import { Harbor } from "./ui/harbor";
const harbor = new Harbor(
  (command) => worker.postMessage(command),
  () => [...selected],
  (x, z) => {
    stopTracking();
    camera.target.set(x, 0, z);
    camera.radius = Math.min(camera.radius, 44);
  },
  toast,
  () => selected.size > 0 || selectedBuilding !== null,
  () => {
    selected.clear();
    selectedBuilding = null;
    setMoveMode(false);
    updateSelection();
    $("resource-hint").hidden = true;
  },
);
const showEnergy = energyDisplay(
  (id) => {
    selectBuilding("built:" + id);
    focusSelection();
  },
  (mode) => worker.postMessage({ type: "gridPolicy", mode }),
);
let grid: number[] = [];
let powerTable: number[] = [];
const updateGuide = ageGuide(() => {
  const id = uniqueSiteId(4);
  if (id >= 0) {
    selectBuilding("built:" + id);
    focusSelection();
  }
});
const updateRequirements = ageRequirements(
  document.getElementById("age-requirements") as HTMLTableElement,
  formatCount,
);
decorateHUD();
const updateFoundry = setupFoundry();
setupToolbars(closeEconomyInfo);
let engine: Engine | WebGPUEngine;
let clayWorld: ReturnType<typeof createClayWorld>;
let scene: Scene;
let camera: ArcRotateCamera;
let worker: Worker;
let selected = new Set<number>();
let selectedBuilding: string | null = null;
// The active building owns the action panel. Other group members are tabs.
let selectedSites: number[] = [];
let hoveredBuilding: number | null = null;
const hoveredUnits = new Set<number>();
let movingBuilding: number | null = null;
let relocationKey = "",
  relocationValid = false,
  relocationCheckedAt = 0;
let buildingRange: BuildingRange;
let unitRanges: UnitRanges;
const worldBadges = new WorldBadges();
let unitNodes: TransformNode[] = [];
let selectionRings: SelectionRings;
let current = new Float32Array(0),
  previous = new Float32Array(0);
let lastSnapshot = 0;
let ready = false,
  paused = false,
  moveMode = false;
let elapsed = 0,
  frames = 0,
  fpsTime = 0,
  fps = 0,
  simMs = 0;
let formation = "grid";
let moveOverlay: MoveOverlay;
let movePreview: {
  x: number;
  z: number;
  angle: number;
  slots: { x: number; z: number }[];
} | null = null;
function clearMovePreview() {
  movePreview = null;
  moveOverlay?.clearPreview();
}
let targetMarker: Mesh;
let markerTime = -10;
let toastTimer: ReturnType<typeof setTimeout>;
const keys = new Set<string>();
const edgePan = trackEdgePan(() => canvas);

let ground: Mesh;
let shadows: ShadowGenerator;
let railView: RailView;
let rivalLines: RailView[] = [];
const noTrains = new Float32Array(0);
let coastalLine: CoastalLine;
let shipping: number[] = [];
let tankerReport = new Float32Array(0);
const trainCamera = new TrainCamera(
  document.querySelector<HTMLButtonElement>("#dispatch-watch")!,
);
function stopTracking() {
  trainCamera.stop();
  airEffects.stopFollowing();
}
const desk = new FreightDesk(
  (command) => worker.postMessage(command),
  (x, z) => {
    stopTracking();
    camera.target.set(x, 0, z);
  },
  peer?.seat === 1,
  (site, label) => {
    airEffects.stopFollowing();
    trainCamera.start(site, label, camera);
    canvas.focus({ preventScroll: true });
  },
);
let economy: EconomyView;
let resourceView: ResourceView;
const scouting = new Scouting();
let fog: FogOfWar;
let growth = new Float32Array(0);
let training = new Float32Array(0);
let railReport = new Float32Array(0);
let workplaces = new Float32Array(0);
let sawyers: number[] = [];
let trainingIds = new Uint32Array(0);
let clayUnits: ClayUnits;
let clayRigs: ClayRig[] = [];
let combatView: CombatView;
const constructionView = new ConstructionView();
const buildingStatus = new BuildingStatus();
const selectionHealth = new SelectionHealth();
let healing = new Uint8Array(0);
let transport = new Int32Array(0),
  dropoff = -1;
const aboard = (id: number) => transport[id * 2 + 1] === 1;
const isCarrier = (id: number) =>
  settlementAge >= 6 &&
  (details[id * 5] === 15 || details[id * 5] === 21) &&
  alive(id);
function updateTransport() {
  const id = selected.size === 1 ? selected.values().next().value : undefined;
  const car = id !== undefined && isCarrier(id) ? id : -1;
  if (dropoff >= 0 && (dropoff !== car || !manifest(transport, car).length))
    setMoveMode(false);
  transportPanel.update(car, transport, details, research[0], dropoff >= 0);
}
const transportPanel = new TransportPanel(
  (car, unit) => {
    setMoveMode(false);
    worker.postMessage({ type: "unload", car, unit });
  },
  (car) => {
    const choosing = dropoff !== car;
    setMoveMode(choosing);
    if (choosing) dropoff = car;
    updateTransport();
  },
);
let rivalAges: number[] = [];
let towerState = new Float32Array(0);
let garrison = new Float32Array(0),
  enemyInfo = new Float32Array(0),
  sides = new Uint8Array(0);
let research: number[] = [];
let researchQueue: number[] = [];
const academyPanel = new AcademyPanel((building, project, action) =>
  worker.postMessage({ type: "selectResearch", building, project, action }),
);
const workplacePanel = new WorkplacePanel((command) =>
  worker.postMessage(command),
);
const towerPanel = new TowerPanel((unit) => {
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  if (b && garrisonSite(b.kind))
    worker.postMessage({ type: "ungarrison", building: b.id, unit });
});
let combatState = new Float32Array(0),
  enemies = new Float32Array(0),
  buildingHealth = new Float32Array(0),
  battle = new Float32Array(21);
let rivalStrikeTarget = 0;
const alive = (id: number) => combatState[id * 4] > 0;
const commandable = (id: number) =>
  alive(id) && !aboard(id) && garrison[id * 2 + 1] !== 1;
let liveCount = 0;
const population = () => liveCount;
const unitName = (kind: number) => unitLabel(kind, settlementAge, research[0]);
let unlocks = [0, 0],
  freight: number[] = [];
let animateWorld: (time: number) => void = () => {};
let artTime = 0;
let previousDrawCalls = 0;
let repairPosts: Record<number, { x: number; z: number }> = {};
let details = new Float32Array(0),
  previousDetails = new Float32Array(0),
  remaining = new Float32Array(0),
  buildingState = new Float32Array(0);
let stock = [0, 0, 0, 0];
let settlementAge = 0,
  ageProgress = 0,
  ageHall = -1;
const ageName = () => AGES[settlementAge].name;
const unitTemplates = new Map<number, ClayUnits>();
const buildingName = (kind: number) =>
  buildingLabel(kind, settlementAge, research[0]);
const siteKind = (id: number) =>
  buildingState[id * 4 + 3] >= 0 ? buildingState[id * 4] : undefined;
const groups = new ControlGroups($("control-groups"), {
  selection: () =>
    selectedBuilding
      ? { type: "buildings", ids: [...selectedSites] }
      : { type: "units", ids: [...selected] },
  recall: ({ type, ids }) => {
    if (!ready) return false;
    const available =
      type === "units"
        ? ids.filter(commandable)
        : ids.filter((id) => siteKind(id) !== undefined);
    if (!available.length) {
      toast("Group unavailable · Troops are inside a building or vehicle");
      return false;
    }
    airOrders.cancel();
    stopTracking();
    cancelRally();
    cancelPlacement();
    setMoveMode(false);
    if (type === "buildings")
      selectBuilding("built:" + available[0], available);
    else {
      selected = new Set(available);
      updateSelection();
    }
    return true;
  },
  focus: focusSelection,
  notify: toast,
  age: () => settlementAge,
  unit: (id) => (alive(id) ? details[id * 5] : undefined),
  building: siteKind,
  unitName,
  buildingName,
});
const canTrain = (kind: number | null) =>
  hasRecruits(kind) && !(kind === 13 && settlementAge >= 5);
const showTraining = (kind: number, id: number) =>
  canTrain(kind) || (kind === 13 && !!training[id * 7]);
let placementKind: number | null = null;
let rallyPlacement: number | null = null;
let rallies = new Float32Array(0);
let rallyView: RallyView;
let airOrders: AirOrders;
let airEffects: AirEffects;
function cancelRally() {
  rallyPlacement = null;
  $("set-rally").setAttribute("aria-pressed", "false");
  canvas.classList.remove("moving-cursor");
}
function rallyProducers() {
  return selectedSites.filter((id) => canTrain(siteKind(id) ?? null));
}
function requestRally(x: number, z: number) {
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  if (b && canTrain(b.kind))
    worker.postMessage({ type: "setRally", buildings: rallyProducers(), x, z });
}
let towerPreview: { x: number; z: number } | undefined;
let flipBend = false;
let wallStart: { x: number; z: number } | null = null;
let placementRotation = 0;
let manualSpan = 0,
  placementSpan = 0;
const bridgeSpan = (id: number) => workplaces[id * WORKPLACE_SIZE + 9] || 12;
function resizeSpan(direction: number) {
  if (placementKind !== 3) return;
  if (!direction && !gridPlacement) setGridPlacement(true);
  manualSpan = direction
    ? Math.min(MAX_SPAN, Math.max(MIN_SPAN, placementSpan + direction * 2))
    : 0;
  refreshPlacement();
}
let gridPlacement = true;
let rawPlacementPoint: { x: number; z: number } | null = null;
function setPlacementPoint(p: { x: number; z: number }) {
  rawPlacementPoint = { x: p.x, z: p.z };
  if (placementKind === 3) {
    const row = gridPlacement ? Math.round(p.z) : p.z;
    if (!fog.sight(p.x, row)) {
      placementPoint = { x: p.x, z: row };
      placementSpan = manualSpan || MIN_SPAN;
      return;
    }
    const fit = crossing(row, placementRotation, manualSpan);
    placementSpan = fit.span;
    placementPoint =
      gridPlacement && Math.abs(p.x - riverX(row)) <= riverHalfWidth(row) + 4
        ? { x: fit.x, z: fit.z }
        : { x: p.x, z: row };
    return;
  }
  placementSpan = 0;
  const half = BUILDINGS[placementKind ?? 0].half;
  placementPoint = gridPlacement
    ? {
        x: Math.round((p.x - half) / 2) * 2 + half,
        z: Math.round((p.z - half) / 2) * 2 + half,
      }
    : { ...rawPlacementPoint };
}
function setGridPlacement(value: boolean) {
  gridPlacement = value;
  $("placement-grid").setAttribute("aria-pressed", String(value));
  $("placement-free").setAttribute("aria-pressed", String(!value));
  if (rawPlacementPoint) setPlacementPoint(rawPlacementPoint);
  refreshPlacement();
}
let buildingRotations = new Float32Array(0);
let buildingFlags = new Uint8Array(0);
const placementCursor = { x: 0, y: 0, active: false };
let placementPoint: { x: number; z: number } | null = null;
const baseBlocked = blocked.slice(),
  treeCells = new Uint8Array(blocked.length);
const builderIds = () =>
  [...selected].filter((id) => details[id * 5] === 1 || details[id * 5] === 14);
const workerIds = () => [...selected].filter((id) => details[id * 5] === 1);
const repairIds = () =>
  [...selected].filter(
    (id) => commandable(id) && [1, 10, 14].includes(details[id * 5]),
  );
const placesPerHome = () => homeCapacity(research[0]);

const homePlaces = (kind: number) =>
  kind === 25 ? 24 : kind === 0 ? placesPerHome() : 0;
function housingTotals() {
  let capacity = 0;
  for (let i = 0; i < buildingState.length; i += 4)
    if (buildingState[i + 3] >= 1) capacity += homePlaces(buildingState[i]);
  const count = population();
  return {
    population: count,
    capacity,
    housed: Math.min(count, capacity),
    needed: Math.max(0, count - capacity),
    available: Math.max(0, capacity - count),
  };
}
function queuedPopulation() {
  return Array.from(training)
    .filter((_, i) => i % 7 === 0)
    .reduce((a, b) => a + b, 0);
}
function housingSpace() {
  return Math.max(0, housingTotals().available - queuedPopulation());
}
const lastCycledWorker: Record<string, number> = {
  idle: -1,
  wood: -1,
  stone: -1,
};
function workersByActivity(activity: string) {
  const ids: number[] = [];
  const kind = ["wood", "stone", "bronze", "iron", "sulfur", "coal"].indexOf(
    activity,
  );
  for (let i = 0; i < details.length; i += 5) {
    if (details[i] !== 1 || !alive(i / 5)) continue;
    const phase = details[i + 1],
      target = details[i + 4];
    if (
      activity === "all" ||
      (activity === "build" && (phase === 5 || phase === 6)) ||
      (activity === "repair" && (phase === 8 || phase === 9))
    ) {
      ids.push(i / 5);
      continue;
    }
    if (activity === "idle") {
      if (phase === 0) ids.push(i / 5);
      continue;
    }
    if (phase < 2 || phase > 4) continue;
    if (
      phase !== 4 &&
      target <= -2 &&
      !freightSite(buildingState[(-2 - target) * 4])
    )
      continue;
    // A miner contributes to each mineral counter, but occupies one workplace.
    const cargo =
      phase === 4
        ? details[i + 3]
        : target <= -2
          ? workplaces[(-2 - target) * WORKPLACE_SIZE]
          : undefined;
    const matches =
      cargo === undefined
        ? resources[target]?.kind ===
          ["tree", "rock", "bronze", "iron", "sulfur", "coal"][kind]
        : cargo >= MINE_CARGO
          ? MINE_LOADS[cargo - MINE_CARGO][kind] > 0
          : cargo === kind;
    if (matches) ids.push(i / 5);
  }
  return ids;
}
function cycleWorker(activity: string) {
  const ids = workersByActivity(activity);
  if (!ids.length) return;
  const currentId =
    selected.size === 1 ? [...selected][0] : lastCycledWorker[activity];
  const index = ids.indexOf(currentId);
  const id = ids[(index + 1) % ids.length];
  lastCycledWorker[activity] = id;
  selectedBuilding = null;
  selected = new Set([id]);
  updateSelection();
  focusSelection();
}
const debug = {
  artStyle: "clay-diorama",
  mapSeed,
  mapKind,
  inspectSight: (x: number, z: number) => fog.sight(x, z),
  inspectTerrain: () => clayWorld.inspectFoundations(),
  inspectFootprint: () => economy.inspectFootprint(),
  inspectSmoke: () => economy.inspectSmoke(),
  inspectRange: () => buildingRange.inspect(),
  inspectUnitRanges: () => unitRanges.inspect(),
  inspectRoads: () => clayWorld.inspectRoads(),
  inspectOrders: () => ({
    routes: moveOverlay?.inspect() ?? [],
    preview: movePreview,
  }),
  inspectTowers: () => ({
    models: economy.inspectTowers(towerState),
    combat: Array.from(towerState),
    garrison: Array.from(garrison),
  }),
  inspectAudio: () => mixer.inspect(),
  inspectCombat: () => ({
    remembered: Array.from(scouting.remembered, (s) => ({ ...s })),
    mapColors,
    enemies: Array.from(enemies),
    rivalAges,
    sides: Array.from(sides),
    enemyInfo: Array.from(enemyInfo),
    rival: Array.from(rival),
    units: Array.from(combatState),
    buildings: Array.from(buildingHealth),
    battle: Array.from(battle),
    visuals: combatView.inspect(),
    flight: airEffects?.inspect(),
    watches: economy.watchStates(),
    buildingBars: economy.inspectHealthBars(),
  }),
  inspectArt: (id = 0) => ({
    appearance: clayRigs[id]?.appearance,
    opacity: clayRigs[id]?.cloak?.parts[0]?.material?.alpha ?? 1,
    stealthPulse: clayRigs[id]?.cloak?.halo.isEnabled()
      ? clayRigs[id].cloak?.halo.material?.alpha
      : 0,
    solid: clayRigs[id]?.cloak?.parts.every(
      (m) =>
        m.isVisible &&
        m.isEnabled() &&
        m.visibility === 1 &&
        m.material?.alpha === 1,
    ),
    repairSparks: clayRigs[id]?.sparks?.some((s) => s.isEnabled()) ?? false,
    position: clayRigs[id]?.root.position.asArray(),
    rigId: clayRigs[id]?.root.uniqueId,
    pick: debug.selectableBuildings.map((b) => {
      const hit = scene.pick(
        b.screenX,
        b.screenY,
        (m) => m.isEnabled() && m.metadata?.buildingKey !== undefined,
      );
      return { hit: hit?.hit, name: hit?.pickedMesh?.name };
    }),
    models: clayRigs[id]?.root.getChildMeshes().map((m) => m.name),
    wheels: clayRigs[id]?.wheels.map((w) => w.rotation.x),
    joints: clayRigs[id]?.legs.map((l) => l.rotation.x),
    arms: clayRigs[id]?.arms.map((l) => l.rotation.x),
    cargo: [
      clayRigs[id]?.wood?.isEnabled() ?? false,
      clayRigs[id]?.stone?.isEnabled() ?? false,
      clayRigs[id]?.bronze?.isEnabled() ?? false,
      clayRigs[id]?.iron?.isEnabled() ?? false,
      clayRigs[id]?.mixedOre?.isEnabled() ?? false,
    ],
    buildings: scene.meshes
      .filter((m) => m.metadata?.buildingKey !== undefined)
      .map((m) => ({
        name: m.name,
        enabled: m.isEnabled(),
        pickable: m.isPickable,
        vertices: m.getTotalVertices(),
        bounds: [
          m.getBoundingInfo().boundingBox.minimumWorld.asArray(),
          m.getBoundingInfo().boundingBox.maximumWorld.asArray(),
        ],
      })),
    water: scene
      .getMeshByName("flowing clay river")
      ?.getVerticesData(VertexBuffer.PositionKind)
      ?.slice(0, 6),
  }),
  artStats: { meshes: 0, vertices: 0, drawCalls: 0, selectionRings: 0 },
  age: 0,
  ageProgress: 0,
  ageHall: -1,
  ready: false,
  renderer: "",
  displayRestores: [] as string[],
  fps: 0,
  simMs: 0,
  selected: [] as number[],
  selectedBuilding: null as string | null,
  placement: null as null | {
    kind: number;
    x: number;
    z: number;
    mode: string;
    rotation: number;
    valid: boolean;
    meshes: number;
    vertices: number;
    visible: boolean;
    span: number;
    gridVisible: boolean;
    line?: import("./game/walls").Planned[];
    wood?: number;
    stone?: number;
    problem?: string;
    exit: { x: number; z: number } | null;
  },
  exitVisible: false,
  housing: {
    population: 8,
    capacity: 8,
    housed: 8,
    needed: 0,
    available: 0,
  },
  training: [] as number[],
  inspectRail: () => Array.from(railReport),
  inspectRivalRail: () => rivalLines.map((line) => line.inspect()),
  inspectShipping: () => shipping.slice(),
  inspectGrid: () => grid.slice(),
  inspectFleet: () => Array.from(harbor.state),
  inspectBeaches: () => Array.from(harbor.coast),
  inspectTankers: () => Array.from(tankerReport),
  inspectWorkplaces: () => Array.from(workplaces),
  trainingIds: [] as number[],
  rallies: [] as number[],
  rallyVisible: false,
  workerCounts: { idle: 3, wood: 0, stone: 0, bronze: 0, iron: 0 },
  selectableBuildings: [] as {
    key: string;
    name: string;
    x: number;
    z: number;
    screenX: number;
    screenY: number;
  }[],
  units: [] as {
    x: number;
    z: number;
    moving: boolean;
    screenX: number;
    screenY: number;
    kind: number;
    hp: number;
    alive: boolean;
    task: number;
    carry: number;
  }[],
  stock: [0, 0],
  resources: [] as {
    id: number;
    kind: string;
    x: number;
    z: number;
    remaining: number;
    screenX: number;
    screenY: number;
    capacity: number;
    growth: number;
    stage: string;
  }[],
  buildings: [] as {
    id: number;
    kind: number;
    x: number;
    z: number;
    progress: number;
    rotation: number;
    starting: boolean;
    exit: { x: number; z: number } | null;
  }[],
  camera: { x: 0, z: 0, radius: 0, alpha: 0 },
  project: (_x: number, _z: number) => ({ x: 0, y: 0 }),
  projectWorld: (x: number, y: number, z: number) => project(x, y, z),
  errors: [] as string[],
};
(window as any).__rts = debug;
window.addEventListener("error", (e) => debug.errors.push(e.message));
window.addEventListener("unhandledrejection", (e) =>
  debug.errors.push(String(e.reason)),
);
actionFeedback(
  () => paused,
  (message) => {
    sounds.command("knock", 0.72, 0.59);
    toast(message);
  },
);
function toast(message: string) {
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 2600);
}
function material(name: string, hex: string, rough = true) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = rough ? Color3.Black() : new Color3(0.2, 0.2, 0.2);
  return m;
}
function project(x: number, y: number, z: number) {
  const p = Vector3.Project(
    new Vector3(x, y, z),
    Matrix.Identity(),
    scene.getTransformMatrix(),
    camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight()),
  );
  return {
    x: (p.x * canvas.clientWidth) / engine.getRenderWidth(),
    y: (p.y * canvas.clientHeight) / engine.getRenderHeight(),
    z: p.z,
  };
}
function cursorGround(x: number, y: number) {
  const rect = canvas.getBoundingClientRect();
  const snap = defenseMode();
  const hit = scene.pick(x - rect.left, y - rect.top, (m) => {
    if (m === ground) return true;
    const id = m.metadata?.buildingId;
    return (
      snap &&
      id != null &&
      (wallTool(buildingState[id * 4]) ||
        (placementKind !== 29 && buildingState[id * 4] === 13)) &&
      buildingState[id * 4 + 3] >= 0
    );
  });
  const point = hit?.pickedPoint;
  // A click on a battlement belongs to its foundation, even with a low camera.
  const id = hit?.pickedMesh?.metadata?.buildingId;
  if (point && snap && id != null)
    return new Vector3(buildingState[id * 4 + 1], 0, buildingState[id * 4 + 2]);
  return point ?? null;
}
function replaceCanvas(next: HTMLCanvasElement) {
  const focused = document.activeElement === canvas;
  canvas.replaceWith(next);
  canvas = next;
  if (focused) canvas.focus({ preventScroll: true });
}
export async function startGame() {
  const renderer = new URLSearchParams(location.search).get("renderer");
  if (navigator.gpu && renderer !== "webgl") {
    try {
      const gpu = new WebGPUEngine(canvas, {
        antialias: true,
        adaptToDeviceRatio: false,
      });
      await gpu.initAsync();
      engine = gpu;
      debug.renderer = "WebGPU";
    } catch {
      // The old canvas may already be bound to a WebGPU context.
      replaceCanvas(canvas.cloneNode(false) as HTMLCanvasElement);
      engine = new Engine(canvas, true, { stencil: true });
      debug.renderer = "WebGL2";
    }
  } else {
    engine = new Engine(canvas, true, { stencil: true });
    debug.renderer = "WebGL2";
  }
  createScene();
  airOrders = new AirOrders((building, point) =>
    worker.postMessage({ type: "launch", building, ...point }),
  );
  startSimulation();
  setupControls();
  debug.project = (x, z) => project(x, height(x, z), z);
  startDisplay();
  window.addEventListener("resize", () => engine.resize());
}
function createScene() {
  engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
  scene = new Scene(engine);
  // Manual hover picking already handles our world and UI predicates.
  scene.skipPointerMovePicking = true;
  scene.clearColor = new Color4(0.74, 0.77, 0.64, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0025;
  scene.fogColor = new Color3(0.74, 0.77, 0.64);
  const params = new URLSearchParams(location.search);
  const preset = demoTown(params.get("demo"));
  const view = preset
    ? townView(preset.age, preset.buildings)
    : isModernDemo(params, mapKind, mapSeed)
      ? townView(6)
      : undefined;
  camera = new ArcRotateCamera(
    "commander",
    -Math.PI / 2 + 0.24,
    0.8,
    view?.radius ?? 61,
    new Vector3(
      peer?.seat ? field.rivalX - 8 : (view?.x ?? homeShift - 2),
      0,
      peer?.seat ? field.rivalZ + 6 : (view?.z ?? homeShiftZ + 4),
    ),
    scene,
  );
  camera.minZ = 0.3;
  camera.maxZ = 500;
  camera.lowerRadiusLimit = 18;
  camera.upperRadiusLimit = 116;
  camera.lowerBetaLimit = 0.32;
  camera.upperBetaLimit = 1.2;
  camera.inputs.clear();
  const ambient = new HemisphericLight("sky", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.8;
  ambient.groundColor = new Color3(0.31, 0.36, 0.25);
  ambient.diffuse = new Color3(1, 0.97, 0.89);
  const sun = new DirectionalLight(
    "morning",
    new Vector3(-0.6, -1, 0.45),
    scene,
  );
  // Enclose every map corner plus room for tree crowns and tall roofs.
  // This keeps shadows stable and avoids a full caster scan per update.
  const shadowRadius = HALF_MAP * Math.SQRT2 + 16;
  sun.position = sun.direction.normalizeToNew().scale(-shadowRadius);
  sun.shadowFrustumSize = shadowRadius * 2;
  sun.shadowMinZ = 0.3;
  sun.shadowMaxZ = shadowRadius * 2;
  sun.intensity = 0.85;
  sun.diffuse = new Color3(1, 0.93, 0.8);
  shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.bias = 0.001;
  shadows.normalBias = 0.025;
  shadows.setDarkness(0.18);
  limitSceneWork(scene, shadows);
  buildWorld();
  resourceView = new ResourceView(scene, shadows);
  fog = clayWorld.fog;
  buildUnitTemplates();
  economy = new EconomyView(
    scene,
    shadows,
    clayWorld.groundAt,
    sounds.watchFire,
  );
  harbor.attach(scene, shadows);
  railView = new RailView(scene, shadows, economy.attachEngine);
  rivalLines = field.rivals.map(
    (_, i) =>
      new RailView(scene, shadows, economy.attachEngine, factionColors[i + 1]),
  );
  coastalLine = new CoastalLine(
    scene,
    shadows,
    peer?.seat === 1,
    economy.attachEngine,
  );
  const markerMat = material("destination", "#efd291");
  markerMat.emissiveColor = new Color3(0.38, 0.25, 0.07);
  targetMarker = MeshBuilder.CreateTorus(
    "destination",
    { diameter: 2.4, thickness: 0.07, tessellation: 48 },
    scene,
  );
  targetMarker.material = markerMat;
  targetMarker.isPickable = false;
  targetMarker.setEnabled(false);
  combatView = new CombatView(scene, shadows, sounds.watchFire);
  moveOverlay = new MoveOverlay(scene);
  rallyView = new RallyView(scene);
  airEffects = new AirEffects(scene, camera, toast, sounds.skyBurst);
  buildingRange = new BuildingRange(scene);
  unitRanges = new UnitRanges(scene);
}
let restoringView = false;
let lastRestore = -Infinity;
function startDisplay() {
  const active = engine;
  watchDisplay(engine, canvas, (reason) => {
    if (engine !== active) return;
    if (performance.now() - lastRestore < 30000) {
      if (!paused) pause();
      toast("Graphics unavailable · Use Layouts → Restore 3D view");
      return;
    }
    restoreDisplay(reason);
  });
  engine.runRenderLoop(render);
}
// Only replace the display. The worker, selection, orders, HUD and road wear
// live outside the scene. The next complete snapshot repopulates every view,
// including when the player paused before the graphics failure.
function restoreDisplay(reason: string) {
  if (restoringView || !ready) return;
  const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
  let fallback: Engine;
  try {
    fallback = new Engine(replacement, true, { stencil: true });
  } catch (error) {
    if (!paused) pause();
    console.warn("Could not start compatibility mode", error);
    toast("Unable to restore graphics · Try Layouts → Restore 3D view again");
    return;
  }
  restoringView = true;
  lastRestore = performance.now();
  debug.displayRestores.push(debug.renderer + " · " + reason);
  const { alpha, beta, radius } = camera;
  const target = camera.target.clone();
  cancelPlacement();
  clearMovePreview();
  down = null;
  box.style.display = "none";
  engine.stopRenderLoop();
  engine.dispose();
  replaceCanvas(replacement);
  engine = fallback;
  engine.resize();
  debug.renderer = "WebGL2";
  unitTemplates.clear();
  unitNodes = [];
  clayRigs = [];
  createScene();
  camera.setTarget(target);
  camera.alpha = alpha;
  camera.beta = beta;
  camera.radius = radius;
  clayWorld.setAge(settlementAge);
  economy.setAge(settlementAge);
  if (settlementAge) {
    clayUnits = new ClayUnits(scene, shadows, settlementAge);
    unitTemplates.set(settlementAge, clayUnits);
  }
  setupCanvas();
  worker.postMessage({ type: "refreshView" });
}
function startSimulation() {
  const workerURL = new URL("./sim.worker.js", import.meta.url);
  workerURL.search = location.search;
  workerURL.searchParams.delete("duel");
  if (peer) {
    document.body.classList.add("head-to-head");
    workerURL.searchParams.set("duel", String(peer.seat));
  }
  workerURL.searchParams.set("seed", String(mapSeed));
  workerURL.searchParams.set(
    "build",
    new URL(import.meta.url).searchParams.get("build") ?? "local",
  );
  $("load-message").textContent = "Starting the simulation…";
  worker = new Worker(workerURL, {
    type: "module",
  });
  const network = peer
    ? attachMatch(peer, worker, () => {
        const old = worker;
        reset(STARTING_WARRIORS, undefined, false, false, true);
        ready = false;
        worker = new Worker(workerURL, { type: "module" });
        worker.onmessage = old.onmessage;
        worker.onerror = old.onerror;
        return worker;
      })
    : null;
  worker.onmessage = (e) => {
    const m = e.data;
    if (network?.(m)) return;
    if (m.type === "state") sounds.update(m, camera, clayWorld.roads, paused);
    else sounds.result(m);
    if (m.type === "state") {
      if (m.tick === 0 && buildingState.length) economy.clear();
      if (!!fog.mask !== m.fog || m.tick === 0) {
        $("dev-fog").textContent = m.fog ? "Fog of war on" : "Fog of war off";
        $("dev-fog").setAttribute("aria-pressed", String(m.fog));
      }
      fog.update(m.fog, m.vision);
      if (m.tick === 0) {
        scouting.clear();
        trainCamera.stop();
      }
      scouting.observe(m);
      previous =
        m.tick !== 0 && current.length === m.state.length ? current : m.state;
      current = m.state;
      const oldCombat = combatState;
      combatState = m.combat;
      healing = m.healing;
      towerState = m.towers;
      garrison = m.garrison;
      transport = m.transport;
      enemyInfo = m.enemyInfo;
      sides = m.sides;
      if (m.tick > 0 && rival[0] > 0) {
        if (m.rival[0] === -1)
          toast(
            field.rivals.length > 1
              ? "All rival towns defeated."
              : "Rival settlement defeated. No more raids will leave this camp.",
          );
        else
          rivalAges.forEach((age, i) => {
            if (age >= 0 && m.rivalAges[i] < 0)
              toast(rivalNames[i] + " has fallen.");
          });
      }
      rivalAges = m.rivalAges;
      rival = m.rival;
      if (m.tick === 0) {
        combatView.casualties.clear();
        combatView.projectiles.clear();
        airOrders.cancel();
        airEffects.reset();
      } else {
        for (let i = 0; i < buildingHealth.length; i += 2) {
          if (
            buildingHealth[i] > 0 &&
            m.health[i] === 0 &&
            buildingState[i * 2 + 3] >= 0
          ) {
            const j = i * 2,
              x = buildingState[j + 1],
              z = buildingState[j + 2],
              y = unitSurface(x, z);
            if (nearView(scene, new Vector3(x, y, z), 12))
              combatView.casualties.aftermath.collapse(
                buildingState[j],
                x,
                y,
                z,
                buildingRotations[i / 2] || 0,
              );
          }
        }
        // A fallen town may lose hundreds of sites in one snapshot. Spend
        // the debris budget on nearby sites and let every model disappear.
        let collapses = 0;
        for (let i = 0; i < m.enemies.length; i += 8) {
          if (!(enemies[i + 3] > 0 && m.enemies[i + 3] === 0)) continue;
          if (enemySite(enemyInfo[(3 * i) / 8])) {
            if (
              collapses >= 12 ||
              !nearView(
                scene,
                new Vector3(
                  enemies[i],
                  unitSurface(enemies[i], enemies[i + 1]),
                  enemies[i + 1],
                ),
                12,
              )
            )
              continue;
            collapses++;
          }
          combatView.enemyLoss(i / 8, unitSurface, m.enemies[i + 6] > 0);
        }
      }
      enemies = m.enemies;
      buildingHealth = m.health;
      battle = m.battle;
      rivalStrikeTarget = m.rivalStrikeTarget;
      const notice = $("recovery-notice");
      if (notice.dataset.status !== String(m.recovery)) {
        notice.dataset.status = String(m.recovery);
        notice.hidden = !m.recovery;
        notice.textContent =
          [
            "",
            "Storehouse lost · Gather 60 wood and 30 stone. Workers will deliver to the old site.",
            "Storehouse lost · Select a worker to build a replacement.",
            "No workers left · Train a worker at the storehouse.",
            "No workers left · Check your queues for housing and refunds.",
            "Settlement lost · Keep fighting, load a layout or reset the match.",
            "Finish rebuilding the storehouse to resume deliveries.",
          ][m.recovery] ?? "";
      }
      minimap.updateAttack(m.tick, battle);
      const previousCount = liveCount;
      liveCount = 0;
      let changedKind = unitNodes.length !== current.length / 4;
      for (let i = 0; i < current.length; i += 4) {
        if (m.tick !== 0 && oldCombat[i] > 0 && combatState[i] === 0)
          combatView.casualties.add(
            clayRigs[i / 4],
            i / 4,
            unitSurface,
            combatState[i + 3] > 0,
            enemySite(enemyInfo[oldCombat[i + 2] * 3]),
          );
        if (combatState[i] > 0) {
          liveCount++;
          if (oldCombat[i] <= 0) previous.set(current.subarray(i, i + 4), i);
        }
        if (details[(i / 4) * 5] !== m.details[(i / 4) * 5]) changedKind = true;
      }
      previousDetails =
        m.tick !== 0 && details.length === m.details.length
          ? details
          : m.details;
      details = m.details;
      repairPosts = m.repairPosts;
      const oldSelected = selected.size;
      selected = new Set([...selected].filter(commandable));
      if (selected.size !== oldSelected) updateSelection();
      else if (selected.size === 1) updateTransport();
      $("attack-alert").hidden = battle[0] <= 0;
      $("attack-notice").hidden = battle[0] <= 0;
      $("dev-raids").textContent = battle[3] ? "Raids on" : "Raids off";
      remaining = m.remaining;
      growth = m.growth;
      training = m.training;
      workplaces = m.workplaces;
      railReport = m.railReport;
      harbor.update(m.navy, m.age, m.research[0]);
      shipping = m.shipping;
      sawyers = m.sawyers;
      trainingIds = m.trainingIds;
      rallies = m.rallies;
      debug.rallies = Array.from(rallies);
      debug.training = Array.from(training);
      debug.trainingIds = Array.from(trainingIds);
      blocked.set(m.navigation);
      treeCells.set(m.treeCells);
      resourceView.update(remaining, growth);
      const goodsChanged =
        stock.length !== m.stock.length ||
        stock.some((n, i) => n !== m.stock[i]);
      stock = m.stock;
      grid = m.energy ?? [];
      if (m.powerTable) powerTable = m.powerTable;
      tankerReport = m.tankers;
      showEnergy(
        m.age,
        grid,
        m.research[0] || 0,
        m.buildings,
        m.health,
        paused,
        m.tick,
      );
      debug.stock = [...stock];
      const ageChanged = settlementAge !== m.age;
      settlementAge = m.age;
      unlocks = m.unlocks;
      if (research.length && m.research[0] > research[0] && m.tick > 0) {
        const id = completedProject(research[0], m.research[0]);
        if (id >= 0)
          toast(
            projects[id][0] +
              " researched · " +
              useDiscovery(id, settlementAge),
          );
      }
      // Apply queue edits as soon as the worker acknowledges them. The regular
      // statistics refresh is too slow for several consecutive clicks.
      const queueChanged =
        selectedBuilding &&
        (research[0] !== m.research[0] ||
          research[1] !== m.research[1] ||
          research[2] !== m.research[2] ||
          researchQueue.length !== m.researchQueue.length ||
          researchQueue.some((item, index) => item !== m.researchQueue[index]));
      const techChanged = research[0] !== m.research[0];
      research = m.research;
      researchQueue = m.researchQueue;
      freight = m.freight;
      clayWorld.setAge(settlementAge);
      ageProgress = m.ageProgress;
      ageHall = m.ageHall;
      debug.age = settlementAge;
      debug.ageProgress = ageProgress;
      debug.ageHall = ageHall;
      if (ageChanged) {
        economy.setAge(settlementAge);
        if (!unitTemplates.has(settlementAge))
          unitTemplates.set(
            settlementAge,
            new ClayUnits(scene, shadows, settlementAge),
          );
        clayUnits = unitTemplates.get(settlementAge)!;
        for (const n of unitNodes) n.dispose();
        unitNodes = [];
        clayRigs = [];
        if (settlementAge && m.tick > 0)
          toast(
            settlementAge === 6
              ? "Modern Age reached · Electric power"
              : settlementAge >= 5
                ? "Industrial Age reached · Steam & steel"
                : settlementAge === 4
                  ? "Gunpowder Age reached · Refine sulfur at a powder mill"
                  : settlementAge === 3
                    ? "Medieval Age reached · Spearmen upgraded to pikemen"
                    : `${ageName()} reached. Workers can now mine ${settlementAge === 2 ? "iron" : "bronze"}.`,
          );
      }
      buildingState = m.buildings;
      buildingRotations = m.rotations;
      indexCrossings();
      railView.update(m.rail, unitSurface, settlementAge, tankerReport);
      for (const [team, line] of rivalLines.entries()) {
        const trains = m.rivalTrains[team];
        line.update(
          trains?.rows ?? noTrains,
          unitSurface,
          m.rivalAges[team],
          trains?.tankers,
        );
      }
      desk.update(
        shipping,
        settlementAge,
        buildingState,
        railReport,
        m.stock,
        m.energy,
        tankerReport,
        paused,
        m.research[0] ?? 0,
      );
      coastalLine.update(shipping, settlementAge, buildingState);
      buildingFlags = m.buildingFlags;
      activityLog.update(
        m.tick,
        combatState,
        details,
        buildingState,
        buildingHealth,
        unitName,
        buildingName,
        settlementAge,
        rival[rival.length - 1] || 0,
      );
      buildingStatus.update(
        buildingState,
        buildingHealth,
        workplaces,
        details,
        paused,
        buildingFlags,
        stock,
      );
      constructionView.update(
        buildingState,
        details,
        buildingFlags,
        paused,
        buildingName,
      );
      if (m.tick === 0) clayWorld.roads.reset();
      clayWorld.updateBuildings(
        buildingState,
        buildingRotations,
        blocked,
        scouting.sites,
        bridgeSpan,
      );
      if (m.routes) moveOverlay.updateRoutes(m.routes, unitSurface, selected);
      clayWorld.updateTraffic(current, details);
      economy.update(
        buildingState,
        buildingRotations,
        buildingHealth,
        workplaces,
        research[0] || 0,
      );
      groups.sync(ageChanged || techChanged || changedKind);
      if (selectedSites.some((id) => siteKind(id) === undefined)) {
        selectedSites = selectedSites.filter(
          (id) => siteKind(id) !== undefined,
        );
        if (selectedBuilding && !getBuildingInfo(selectedBuilding))
          selectedBuilding = selectedSites.length
            ? "built:" + selectedSites[0]
            : null;
        updateSelection();
      } else if (techChanged && selectedSites.length > 1) updateSelection();
      // Counters need fewer DOM writes than the 30 Hz unit stream. Always
      // reflect purchases, age changes, queues and paused actions immediately.
      if (
        m.tick % 3 === 0 ||
        goodsChanged ||
        ageChanged ||
        queueChanged ||
        paused ||
        unitNodes.length !== current.length / 4
      )
        updateEconomyHUD();
      if (queueChanged && selectedBuilding) updateTraining();
      lastSnapshot = performance.now();
      if (changedKind || ageChanged) rebuildUnits(current.length / 4);
      else if (previousCount !== liveCount) updateArmyStatus();
      if (restoringView) {
        restoringView = false;
        startDisplay();
        toast("3D view restored · Compatibility mode");
      }
    }
    if (m.type === "ageResult")
      toast(
        m.result > 0
          ? m.dev
            ? "Settlement advanced to the next age"
            : "Researching the next age"
          : (
              {
                "-1": "Select a government hall.",
                "-2": "Complete the government hall first.",
                "-3": "Age research is already underway.",
                "-4": `Advancement needs ${ageCostLabel(settlementAge)}.`,
                "-5": "Modern Age is the latest playable age.",
                "-6": "Resume before researching.",
              } as Record<string, string>
            )[String(m.result)] || "Already in the latest playable age.",
      );
    if (m.type === "rallyResult") {
      if (m.accepted) {
        cancelRally();
        toast(
          m.total > 1
            ? `Rally point ${m.clear ? "cleared" : "set"} for ${m.accepted} of ${m.total} buildings.` +
                (m.accepted < m.total ? " Other exits cannot reach it." : "")
            : m.clear
              ? "Rally point cleared. Units will stay near the building."
              : "Rally point set. New units will head there.",
        );
      } else toast("Choose open ground reachable from this building’s exit.");
      updateTraining();
    }
    if (m.type === "trainingResult") {
      const reason =
        (
          {
            "-2": "Finish construction before training.",
            "-3": "Training queue is full.",
            "-4": "Unit limit reached.",
            "-5": "Not enough resources for another recruit.",
            "-6": "Resume the simulation before training.",
            "-7": "No housing available. Complete another house first.",
            "-8": "Fleet full · Two planes and one helicopter per town, including queued aircraft.",
          } as Record<string, string>
        )[m.blocked || m.result] || "Unable to train this unit.";
      if (m.total > 1) {
        toast(
          `Queued at ${m.queued} of ${m.total} buildings.` +
            (m.blocked ? " " + reason : ""),
        );
      } else {
        toast(
          m.result > 0
            ? m.cancel
              ? "Recruit cancelled. Resources refunded."
              : "Recruit added to the training queue."
            : reason,
        );
      }
      updateTraining();
    }
    if (m.type === "ready") {
      if (!peer)
        restoreValley((layout, match, staff) =>
          reset(STARTING_WARRIORS, layout, match, staff),
        );
      ready = true;
      debug.ready = true;
      $("loading").style.opacity = "0";
      $("loading").style.pointerEvents = "none";
      setTimeout(() => $("loading").classList.add("hidden"), 500);
      canvas.focus({ preventScroll: true });
    }
    if (m.type === "timing") {
      simMs = m.ms;
    }
    if (m.type === "orders" && m.accepted < m.total)
      toast(`${m.total - m.accepted} units cannot reach that destination`);
    if (m.type === "gathered")
      toast(
        m.accepted
          ? `${m.accepted} workers assigned to gather`
          : "No workers can reach that resource",
      );
    if (m.type === "builders")
      toast(
        m.accepted
          ? `${m.accepted} workers assigned to construction`
          : "Select workers near an unfinished building",
      );
    if (m.type === "rivalResult") {
      if (field.rivals.length > 1) {
        toast(
          rivalAges
            .map(
              (age, i) =>
                rivalNames[i] + " · " + (AGES[age]?.name ?? "Defeated"),
            )
            .join(" / "),
        );
        return;
      }
      const age = AGES[rival[rival.length - 1]].name;
      toast(
        (m.result < 0
          ? "No active rival settlement."
          : m.result === 0
            ? "Rival reached " + age + " · Town still developing"
            : "Rival ready · " + age + " · " + rival[3] + " workers") +
          m.summary,
      );
    }
    if (m.type === "shore") harbor.reset(m.coast);
    if (m.type === "devResult") toast(m.message);
    if (m.type === "demolished") {
      toast(
        m.result === 3
          ? "Move all units off the bridge before demolishing it."
          : m.result === 2
            ? "Keep a working storehouse: build a replacement before demolishing this one."
            : m.result === 1
              ? "Building demolished. Queued recruits refunded."
              : "Unable to demolish. Resume the game and select an existing building.",
      );
    }
    if (
      m.type === "relocationCheck" &&
      movingBuilding !== null &&
      m.key === relocationKey
    ) {
      relocationValid = m.result === 1;
      refreshPlacement();
    }
    if (m.type === "relocated") {
      if (m.result === 1) {
        cancelPlacement();
        toast("Building moved. Activities and queue preserved.");
      } else
        toast(
          (
            {
              "-3": "Move units off the bridge first.",
              "-4": "Enemies are blocking this site.",
              "-5": "Units need room to leave the site.",
              "-6": "Resume the game to move a building.",
            } as Record<string, string>
          )[String(m.result)] || "Choose a clear site with an open entrance.",
        );
    }
    if (m.type === "built") {
      if (m.id >= 0) {
        if (!m.repeat) cancelPlacement();
        toast(
          m.sections > 1
            ? m.sections + " sections placed."
            : "Foundation placed. Units move clear before construction begins.",
        );
      } else
        toast(
          (
            {
              "-1": "Choose a building type.",
              "-2": "Select at least one worker.",
              "-3": "Not enough wood or stone.",
              "-4": "Invalid site. Bridges must span water with both ends on clear banks.",
              "-5": "Workers cannot reach this site.",
              "-6": `All ${MAX_BUILDINGS} structure slots are in use. Demolish a structure to free one.`,
              "-7": "Resume the simulation before building.",
              "-8": "Units need a clear route out of this site. Leave space around it.",
              "-11": "Your settlement already has an ICBM silo.",
              "-9": "Only one government building is allowed. Your existing hall may still be under construction.",
            } as Record<string, string>
          )[String(m.id)] || "Unable to place building.",
        );
    }
    if (m.type === "error") {
      $("load-message").textContent = m.message;
      $("load-retry").hidden = false;
      debug.errors.push(m.message);
    }
  };
  worker.onerror = (e) => {
    $("load-message").textContent =
      "The simulation could not start. Reload the page to try again.";
    $("load-retry").hidden = false;
    debug.errors.push(e.message);
  };
}
function buildWorld() {
  const world = createClayWorld(scene, shadows, clayWorld?.roads);
  clayWorld = world;
  ground = world.ground;
  animateWorld = world.animate;
}
function buildUnitTemplates() {
  clayUnits = new ClayUnits(scene, shadows);
  unitTemplates.set(0, clayUnits);
  const ringMat = material("selection gold", "#f1d49a");
  ringMat.emissiveColor = new Color3(0.5, 0.35, 0.1);
  selectionRings = new SelectionRings(scene, ringMat);
}
function rebuildUnits(count: number) {
  // Simulation slots are stable across recruitment. Replace only the rig
  // in a reused slot, leaving other animations and selections intact.
  if (count < unitNodes.length) {
    for (const n of unitNodes) n.dispose();
    unitNodes = [];
    clayRigs = [];
    selected.clear();
    selectedBuilding = null;
    groups.clear();
  }
  for (let i = 0; i < count; i++) {
    if (clayRigs[i]?.kind === details[i * 5]) continue;
    unitNodes[i]?.dispose();
    const kind = details[i * 5];
    const rig = clayUnits.create(i, kind);
    clayRigs[i] = rig;
    unitNodes[i] = rig.root;
  }
  updateArmyStatus();
  updateSelection();
}
function updateArmyStatus() {
  const counts = new Uint32Array(recruits.length);
  for (let i = 0; i < unitNodes.length; i++)
    if (alive(i)) counts[details[i * 5]]++;
  $("population").textContent = String(population());
  $("army-status").textContent = recruits
    .flatMap((_, k) => {
      const n = counts[k];
      return n
        ? [
            n +
              " " +
              (n === 1
                ? unitName(k).toLowerCase()
                : unitGroup(k, settlementAge, research[0])),
          ]
        : [];
    })
    .join(" · ");
}
function updateSelection() {
  clearMovePreview();
  closeEconomyInfo();
  if (selected.size) selectedBuilding = null;
  if (rallyPlacement !== null && selectedBuilding !== `built:${rallyPlacement}`)
    cancelRally();
  const building = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  if (selectedBuilding && !building) selectedBuilding = null;
  if (!building) selectedSites = [];
  buildingTabs(
    $("building-tabs"),
    selectedSites,
    building?.id ?? -1,
    (id) => getBuildingInfo("built:" + id)!,
    (id) => selectBuilding("built:" + id, selectedSites),
  );
  groups.mark();
  debug.selected = [...selected];
  debug.selectedBuilding = selectedBuilding;
  sounds.select(
    selected,
    details[(selected.values().next().value ?? 0) * 5],
    selectedBuilding,
  );
  $("selected-building-label").hidden = !building;
  if (building && hoveredBuilding === building.id)
    $("resource-hint").hidden = true;
  if ($("building-details").dataset.selected !== selectedBuilding) {
    $<HTMLDetailsElement>("building-secondary").open = false;
    $("building-details").dataset.selected = selectedBuilding || "";
    if (building) {
      const vehicles = building.kind === 22 || building.kind === 26;
      $(vehicles ? "workplace-controls" : "building-secondary").before(
        $("training-panel"),
      );
      $("training-title").textContent = vehicles
        ? "BUILD VEHICLES"
        : "TRAIN UNITS";
      $("building-details").closest(".hud")!.scrollTop = 0;
    }
  }
  $("unit-summary").classList.toggle("hidden", !!building);
  $("building-details").classList.toggle("hidden", !building);
  $("selection-panel").classList.toggle("building-selected", !!building);
  $("selection-panel").classList.toggle(
    "hidden",
    !building && selected.size === 0,
  );
  $("formation-controls").classList.toggle("hidden", !!building);
  $("building-order-hint").classList.toggle("hidden", !building);
  $("formation-label").textContent = building
    ? ageName().toUpperCase()
    : formation.toUpperCase() + " FORMATION";
  $("selection-count").textContent = `${selected.size} SELECTED`;
  const workers = workerIds().length;
  const combat = [...selected].filter((id) => fighter(details[id * 5])).length;
  updateFoundry(!building && selected.size > 0, workers, combat, ageName());
  const riders = [...selected].filter((id) => details[id * 5] === 2).length;
  $("training-panel").classList.toggle(
    "hidden",
    !building || !showTraining(building.kind, building.id),
  );
  $("training-building").textContent = building
    ? buildingName(building.kind).toUpperCase()
    : "RECRUITMENT";

  $("orders-panel").classList.toggle("hidden", combat === 0);
  $("return-home").classList.toggle("hidden", !selectedAircraft().length);
  updateTransport();
  $("worker-panel").classList.toggle(
    "hidden",
    !builderIds().length || combat > 0,
  );
  $("worker-panel")
    .querySelector(".task-section")!
    .classList.toggle("hidden", !workers);
  $("worker-panel").querySelector(".panel-title span")!.textContent = workers
    ? "WORKERS"
    : "CONSTRUCTION";
  const counts = recruits.map(() => 0);
  for (const id of selected) counts[details[id * 5]]++;
  const sameKind = counts.findIndex((n) => n > 0 && n === selected.size);
  $("yard-ranges").hidden = sameKind !== 14 && building?.kind !== 26;
  $("boost-range").hidden = sameKind !== 14;
  $("home-ranges").hidden =
    building?.kind !== 26 &&
    selectedYard(selected, details, buildingState) === null;
  const icon = $<HTMLImageElement>("selected-portrait");
  icon.hidden = sameKind < 0;
  if (sameKind >= 0) icon.src = portrait(settlementAge, sameKind);
  const squad = $("selected-squad");
  squad.hidden = sameKind >= 0 || !selected.size;
  squad.innerHTML = squad.hidden ? "" : groupPicture(counts, settlementAge);
  const composition = $("unit-composition");
  composition.hidden = squad.hidden;
  if (squad.hidden) {
    composition.replaceChildren();
    $("unit-title").textContent =
      selected.size > 1
        ? `${selected.size} ${unitGroup(sameKind, settlementAge, research[0])}`
        : sameKind >= 0
          ? unitName(sameKind)
          : "";
  } else {
    $("unit-title").textContent = `${selected.size} units`;
    const types = counts
      .map((count, k) => ({ k, count }))
      .filter((t) => t.count)
      .sort((a, b) => b.count - a.count);
    const compact = types
      .slice(0, 4)
      .map(
        ({ k, count }) =>
          `<span aria-hidden="true"><img alt="" src="${portrait(settlementAge, k)}"/>${count}</span>`,
      )
      .join("");
    const list = types
      .map(
        ({ k, count }) =>
          `<span><b>${count}</b> ${count === 1 ? unitName(k) : unitGroup(k, settlementAge, research[0])}</span>`,
      )
      .join("");
    composition.innerHTML =
      compact +
      (types.length > 4
        ? `<small aria-hidden="true">+${types.length - 4}</small>`
        : "") +
      `<div class="unit-manifest">${list}</div>`;
  }
  $("unit-description").textContent = selected.size
    ? workers
      ? settlementAge
        ? settlementAge >= 5
          ? "Gather coal or staff industrial sites."
          : settlementAge >= 4
            ? "Gather resources, including raw sulfur for powder mills."
            : settlementAge >= 2
              ? "Gather wood, stone, bronze or iron."
              : "Gather wood, stone or bronze."
        : "Gather wood or stone. Bronze mining requires the Bronze Age."
      : riders === selected.size && settlementAge < 6
        ? "Mounted units · Faster movement"
        : "Ready to explore"
    : "Select workers or combat units to begin.";
  $("selection-title").textContent = selected.size
    ? airborne(sameKind)
      ? "SELECTED AIRCRAFT"
      : sameKind === 14
        ? "CONSTRUCTION"
        : workers === selected.size
          ? "SELECTED WORKERS"
          : workers
            ? "SELECTED UNITS"
            : "SELECTED WARBAND"
    : "SELECTED UNITS";
  $("unit-dots").innerHTML = Array.from(
    { length: Math.min(selected.size, 30) },
    () => "<i></i>",
  ).join("");
  for (const id of ["move-mode", "stop", "focus"])
    $<HTMLButtonElement>(id).disabled = selected.size === 0;
  $<HTMLButtonElement>("focus").disabled = !selected.size && !building;
  if (selected.size === 0) setMoveMode(false);
  if (!builderIds().length && placementKind !== null) cancelPlacement();
  updateEconomyHUD();
  updateBuildingStats();
  selectionHealth.update(selected, combatState, healing, paused);
  if (placementCursor.active && !down && ready)
    showResourceHint(placementCursor.x, placementCursor.y);
}
function getBuildingInfo(key: string) {
  const [type, rawId] = key.split(":");
  const id = Number(rawId);
  if (
    type === "built" &&
    Number.isInteger(id) &&
    id >= 0 &&
    id < buildingState.length / 4 &&
    buildingState[id * 4 + 3] >= 0
  ) {
    const at = id * 4,
      kind = buildingState[at];
    return {
      name: buildingName(kind),
      kind,
      x: buildingState[at + 1],
      z: buildingState[at + 2],
      half: BUILDINGS[kind].half,
      progress: buildingState[at + 3],
      rotation: buildingRotations[id] ?? 0,
      starting: (buildingFlags[id] & 1) !== 0,
      clearing: (buildingFlags[id] & 2) !== 0,
      id,
    };
  }
  return null;
}
function selectBuilding(key: string, sites?: number[]) {
  const b = getBuildingInfo(key);
  if (!b) return;
  selected.clear();
  selectedSites = sites ?? [b.id];
  selectedBuilding = key;
  setMoveMode(false);
  cancelPlacement();
  updateSelection();
}
function updateBuildingStats() {
  if (!selectedBuilding) return;
  const b = getBuildingInfo(selectedBuilding);
  if (!b) return;
  let assigned = 0,
    active = 0;
  if (!b.starting && b.progress < 1)
    for (let i = 0; i < details.length; i += 5) {
      if (
        (details[i] === 1 || details[i] === 14) &&
        details[i + 4] === b.id &&
        (details[i + 1] === 5 || details[i + 1] === 6)
      ) {
        assigned++;
        if (details[i + 1] === 6) active++;
      }
    }
  const complete = b.progress >= 1,
    percent = Math.min(100, Math.floor(b.progress * 100));
  const status = complete
    ? "Complete"
    : b.clearing
      ? "Clearing site"
      : paused
        ? "Paused"
        : active
          ? "Under construction"
          : assigned
            ? "Workers approaching"
            : "Awaiting workers";
  $("selection-title").textContent =
    selectedSites.length > 1 ? "SELECTED BUILDINGS" : "SELECTED BUILDING";
  $("selection-count").textContent = `${selectedSites.length} SELECTED`;
  $("building-name").textContent = b.name;
  $("building-origin").classList.add("hidden");
  $("building-status").classList.toggle(
    "hidden",
    complete && buildingHealth[b.id * 2] >= buildingHealth[b.id * 2 + 1],
  );
  $("building-construction").classList.toggle("hidden", complete);
  const hp = buildingHealth[b.id * 2] || 0,
    maxHp = buildingHealth[b.id * 2 + 1] || 1;
  $("building-health-fill").style.width =
    Math.max(0, Math.min(100, (hp / maxHp) * 100)) + "%";
  $("building-health-meter").setAttribute(
    "aria-valuenow",
    String(Math.ceil(hp)),
  );
  $("building-health-meter").setAttribute("aria-valuemax", String(maxHp));
  $("building-status").textContent = status;
  $("building-purpose").textContent =
    b.kind === 22 && settlementAge >= 6
      ? "Build freight trucks, armored carriers and tanks. The city power grid sets production speed."
      : [2, 5, 6, 12, 13].includes(b.kind)
        ? productionSummary(b.kind, settlementAge, research[0])
        : b.kind === 19 && settlementAge >= 5
          ? settlementAge >= 6
            ? "Light the streets with a solar streetlight."
            : "Light the streets with a cast-iron lamp."
          : b.kind === 21 && settlementAge >= 5
            ? "A bench for a street or plaza."
            : b.kind === 9 && knows(research[0], 30)
              ? "Train field medics. Resting people within 12 units regain an extra 9 HP per second."
              : b.kind === 8
                ? mineSummary(settlementAge)
                : b.kind >= 7
                  ? BUILDINGS[b.kind].description
                  : b.kind === 4
                    ? settlementAge < AGES.length - 1
                      ? "Advance your whole settlement to the " +
                        AGES[settlementAge + 1].name +
                        "."
                      : "Modern Age reached. The city hall oversees your settlement."
                    : b.kind === 3
                      ? complete
                        ? "A " +
                          buildingName(3).toLowerCase() +
                          " connecting the river banks."
                        : "Workers assemble the bridge from the bank. Opens when complete."
                      : b.kind === 0
                        ? "Houses up to " +
                          placesPerHome() +
                          " people when complete."
                        : complete
                          ? "Workers deliver resources here. Train new workers for your settlement."
                          : "Resource drop-off becomes available when construction is complete.";
  $("building-origin").textContent = b.starting
    ? "Starting settlement"
    : "Built by your workers";
  $("tower-controls").classList.toggle(
    "hidden",
    !garrisonSite(b.kind) || !complete,
  );
  workplacePanel.update(
    complete ? b.id : -1,
    b.kind,
    workplaces,
    details,
    paused,
    debug.workerCounts.idle,
    sawyers[b.id] ?? 0,
    stock,
    settlementAge,
    research[0],
    railReport,
  );
  desk.select(b.kind === 28 && complete ? b.id : -1);
  const gridStatus = $("grid-status");
  const demand = settlementAge >= 6 ? powerTable[b.kind] : 0;
  gridStatus.hidden = !demand && ![28, 29, 32, 34, 36, 37].includes(b.kind);
  if (demand)
    gridStatus.textContent = serviceStatus(b.kind, demand, grid, complete);
  if (b.kind === 28)
    gridStatus.textContent =
      settlementAge < 6
        ? "Local trains · 6 oil or 1 coal per trip"
        : "Electric depot · " +
          demand +
          " MW · " +
          (grid[14] === 3 && grid[20]
            ? "Express"
            : grid[19] >= 1
              ? "Full power"
              : "Reduced speed");
  if (b.kind === 29)
    gridStatus.textContent =
      railReport[b.id * 4] === 18
        ? "Siding · Collects within 14. Trucks can drop off here."
        : "Branch from a staffed line to extend pickup range.";
  if (b.kind === 36)
    gridStatus.textContent =
      b.progress < 1
        ? "Finish construction to cover the area."
        : gridStatus.textContent +
          " · Air cover within 38 · 60% interception chance. Overlaps do not stack.";
  if (b.kind === 34)
    gridStatus.textContent =
      b.progress < 1
        ? "Finish construction to reveal the whole map."
        : gridStatus.textContent + " · Full map visible";
  if (b.kind === 32)
    gridStatus.textContent =
      b.progress < 1
        ? "Finish construction to supply electricity."
        : `Station capacity · ${Math.round(grid[1] / Math.max(1, grid[6]))} / 60 MW · 24 MW without oil. City uses ${grid[2]} MW.`;
  if (b.kind === 37)
    gridStatus.textContent =
      b.progress < 1
        ? "Finish drilling to start production."
        : hp < maxHp * 0.5
          ? "Oil spill · −1/s · Repair to 50%"
          : drillStatus(
              oilPlatform(b.x, b.z, buildingRotations[b.id], research[0]),
              railReport,
              b.id,
            );
  const railService = railReport[b.id * 4] === 14;
  const freightGuide =
    settlementAge >= 5 && !railService && (b.kind === 6 || freightSite(b.kind));
  $("tractor-guide").hidden = !freightGuide;
  if (freightGuide) {
    const steam = knows(research[0], 21);
    const target = steam ? 22 : 15;
    const site = buildingState.findIndex(
      (kind, i) => i % 4 === 0 && kind === target && buildingState[i + 3] >= 1,
    );
    const modern = settlementAge >= 6;
    $("tractor-instructions").textContent = modern
      ? steam
        ? "Build freight trucks at a Vehicle plant. Right-click a mine or lodge to assign a truck."
        : "Research Steam power to unlock the Vehicle plant, then build freight trucks."
      : steam
        ? "Steam tractors replace freight carts. " +
          (site >= 0
            ? "Build them at the Factory."
            : "Build a Factory to produce tractors.")
        : "For steam tractors, research Steam power at the Academy, then build a Factory.";
    const open = $<HTMLButtonElement>("tractor-open");
    open.hidden = site < 0;
    open.dataset.site = String(site / 4);
    open.textContent = steam
      ? modern
        ? "Build trucks at the Vehicle plant →"
        : "Build tractors at the Factory →"
      : "Open Academy →";
  }
  if (workplace(b.kind)) {
    const yardCapacity = settlementAge >= 6 ? 12 : settlementAge === 5 ? 8 : 6;
    const cart = hasHauler(b.id);
    if (b.kind === 28 || b.kind === 14) {
      showCoverage(
        $("freight-status"),
        zones(b.kind, settlementAge, research[0]),
        buildingState,
        b.x,
        b.z,
        railReport[b.id * 4],
      );
    } else
      $("freight-status").textContent =
        settlementAge < 2 || !freightSite(b.kind)
          ? ""
          : railService
            ? "Train collects freight · " +
              freight[b.id] +
              " / " +
              yardCapacity +
              " loads waiting"
            : cart
              ? (settlementAge >= 6
                  ? "Truck"
                  : settlementAge >= 5
                    ? "Tractor"
                    : "Cart") +
                " handles deliveries · " +
                freight[b.id] +
                " / " +
                yardCapacity +
                " loads waiting"
              : "Right-click with a " +
                unitName(settlementAge >= 5 ? 13 : 6).toLowerCase() +
                " to collect loads.";
  }
  if (garrisonSite(b.kind))
    towerPanel.update(
      b.id,
      towerState,
      details,
      combatState,
      settlementAge,
      b.kind === 13,
    );
  $("building-progress-text").textContent = `${percent}%`;
  $("selected-building-label").textContent =
    `${b.name}${complete ? "" : ` · ${percent}%`}`;
  $("building-progress-fill").style.width = `${b.progress * 100}%`;
  $("building-progress").setAttribute("aria-valuenow", String(percent));
  $("building-cost").textContent = b.starting
    ? "Included at start"
    : buildPrice(b.kind);
  $("building-builders").textContent = complete
    ? "Complete"
    : `${active} building · ${assigned - active} approaching`;
  const buildSeconds = b.kind === 13 ? 30 : b.kind === 10 ? 5 : 18;
  $("building-time").textContent = complete
    ? b.starting
      ? "Already built"
      : `${buildSeconds}s with 1 worker`
    : paused
      ? "Paused"
      : active
        ? `~${Math.ceil(((1 - b.progress) * buildSeconds) / active)}s remaining`
        : assigned
          ? "Workers approaching"
          : "Waiting for workers";
  $("building-health").textContent =
    `${Math.ceil(buildingHealth[b.id * 2] ?? 0)} / ${buildingHealth[b.id * 2 + 1] ?? 0} HP`;
  const repairing = Array.from(details).filter(
    (value, i) => i % 5 === 1 && value === 9 && details[i + 3] === b.id,
  ).length;
  const supported = !!(buildingFlags[b.id] & 4);
  if (supported && !complete)
    $("building-health").textContent += " · Yard +50%";
  if (repairing)
    $("building-health").textContent += ` · ${repairing} repairing`;
  const damaged =
    complete && buildingHealth[b.id * 2] < buildingHealth[b.id * 2 + 1];
  $("building-status").classList.toggle("damaged", damaged);
  if (damaged)
    $("building-status").textContent =
      repairing || supported
        ? paused
          ? "Repair paused"
          : supported
            ? "Repairing · Yard service"
            : "Repairing"
        : "Needs repair";
  $("building-size").textContent =
    b.kind === 3
      ? `${bridgeSpan(b.id)} × 5`
      : `${halfWidth(b.kind) * 2} × ${b.half * 2}`;
  $("building-storage").classList.toggle(
    "hidden",
    b.kind !== 1 && b.kind !== 27,
  );
  const places = homePlaces(b.kind);
  $("building-housing").classList.toggle("hidden", !places);
  if (places) {
    let before = 0;
    for (let i = 0; i < b.id; i++)
      if (buildingState[i * 4 + 3] >= 1)
        before += homePlaces(buildingState[i * 4]);
    const housed = complete
      ? Math.min(places, Math.max(0, population() - before))
      : 0;
    $("house-occupancy").textContent = housed + " / " + places + " housed";
    $("house-availability").textContent = complete
      ? Math.max(
          0,
          places - Math.max(0, population() + queuedPopulation() - before),
        ) +
        " places available · " +
        queuedPopulation() +
        " recruits reserved settlement-wide"
      : places + " places become available when construction is complete.";
  }
  $("building-stored-coal").textContent = formatCount(stock[7] || 0);
  $("building-stored-metal").textContent = formatCount(stock[6] || 0);
  $("building-stored-sulfur").textContent = formatCount(stock[5] || 0);
  $("building-stored-gunpowder").textContent = formatCount(stock[4] || 0);
  $("building-stored-wood").textContent = formatCount(stock[0]);
  $("building-stored-stone").textContent = formatCount(stock[1]);
  $("building-stored-iron").textContent = String(Math.floor(stock[3] || 0));
  $("building-stored-bronze").textContent = String(
    Math.floor(stock[2] + 0.001),
  );
  $("building-order-hint").textContent = complete
    ? "Space focuses this building. Select workers with F1 to gather or build."
    : "Select workers with F1, then right-click this foundation to help build.";
  const protectedDepot =
    b.kind === 1 && b.progress >= 1 && completedDepots() <= 1;
  $<HTMLButtonElement>("demolish-building").disabled = paused || protectedDepot;
  $<HTMLButtonElement>("move-building").disabled = paused || b.clearing;
  $("demolish-building").textContent = protectedDepot
    ? "Keep one working storehouse"
    : "Demolish building";
  $("demolish-building").title = protectedDepot
    ? "Complete another storehouse first so workers can keep delivering resources."
    : "Remove building; queued recruits are refunded, construction costs are not.";
  updateTraining();
}
function selectAll() {
  selectedBuilding = null;
  selected = new Set(
    unitNodes
      .map((_, i) => i)
      .filter((i) => commandable(i) && fighter(details[i * 5])),
  );
  updateSelection();
  toast(`Selected all ${selected.size} combat units`);
}
function selectWorkers() {
  selectedBuilding = null;
  selected = new Set(
    unitNodes.map((_, i) => i).filter((i) => alive(i) && details[i * 5] === 1),
  );
  updateSelection();
  toast(`Selected ${selected.size} workers`);
}
type EconomyInfo =
  | "wood"
  | "stone"
  | "bronze"
  | "iron"
  | "metal"
  | "gunpowder"
  | "coal"
  | "sulfur"
  | "housing"
  | "population";
let economyInfo: EconomyInfo | null = null;
function completedDepots() {
  let count = 0;
  for (let i = 0; i < buildingState.length; i += 4)
    if (buildingState[i] === 1 && buildingState[i + 3] >= 1) count++;
  return count;
}
function closeEconomyInfo() {
  economyInfo = null;
  $("economy-info").classList.add("hidden");
  for (const id of [
    "info-wood",
    "info-stone",
    "info-bronze",
    "info-iron",
    "info-coal",
    "info-sulfur",
    "info-gunpowder",
    "info-metal",
    "housing-summary",
    "info-population",
  ])
    $(id).setAttribute("aria-expanded", "false");
}
function openEconomyInfo(kind: EconomyInfo) {
  const wasOpen = economyInfo === kind;
  selected.clear();
  selectedBuilding = null;
  updateSelection();
  if (wasOpen) return;
  economyInfo = kind;
  $("economy-info").classList.remove("hidden");
  $(kind === "housing" ? "housing-summary" : "info-" + kind).setAttribute(
    "aria-expanded",
    "true",
  );
  updateEconomyInfo();
}
function updateEconomyInfo() {
  if (!economyInfo) return;
  const h = housingTotals();
  let rows: [string, string | number][];
  let note: string;
  $("economy-info-title").textContent = {
    wood: "Wood stock",
    stone: "Stone stock",
    bronze: "Bronze stock",
    iron: "Iron stock",
    gunpowder: "Gunpowder supply",
    metal: "Refined metal",
    coal: "Coal",
    sulfur: "Raw sulfur",
    housing: "Settlement housing",
    population: "Your people",
  }[economyInfo];
  if (
    economyInfo === "wood" ||
    economyInfo === "stone" ||
    economyInfo === "bronze" ||
    economyInfo === "iron"
  ) {
    const kind = ["wood", "stone", "bronze", "iron"].indexOf(economyInfo);
    let carried = 0;
    for (let i = 0; i < details.length; i += 5) {
      if (![1, 6, 13].includes(details[i]) || !alive(i / 5) || !details[i + 2])
        continue;
      if (details[i + 3] >= MINE_CARGO)
        carried +=
          (MINE_LOADS[details[i + 3] - MINE_CARGO][kind] * details[i + 2]) / 10;
      else if (details[i + 3] === kind) carried += details[i + 2];
    }
    const inWorld = resources.reduce(
      (n, r, i) =>
        n +
        (r.kind === ["tree", "rock", "bronze", "iron"][kind]
          ? remaining[i] || 0
          : 0),
      0,
    );
    rows = [
      ["Available to spend", Math.floor(stock[kind])],
      ["Workers gathering", workersByActivity(economyInfo).length],
      ["Being carried", Math.floor(carried)],
      ["Last seen on map", Math.floor(inWorld)],
      ["Working storehouses", completedDepots()],
    ];
    note =
      kind === 3
        ? settlementAge >= 2
          ? "Workers mine these seams and deliver iron to the storehouse entrance. Exhausted iron deposits do not regrow."
          : "Reach the Iron Age at a government hall to unlock iron mining."
        : kind === 2
          ? settlementAge
            ? "Workers collect copper and tin. Each delivery adds bronze to your stockpile."
            : "Reach the Bronze Age at a government hall to unlock bronze mining."
          : kind === 0
            ? "Felled trees disappear. Staff a forester’s lodge to plant and harvest a steady supply of wood."
            : "Workers deliver stone to storehouses. Exhausted stone deposits disappear permanently.";
  } else if (economyInfo === "metal") {
    rows = [
      ["Metal in storage", formatCount(stock[6] || 0)],
      ["Iron available", formatCount(stock[3] || 0)],
      settlementAge < 5
        ? ["Industrial goal", formatCount(INDUSTRIAL_METAL)]
        : ["Modern cost", formatCount(AGES[5].cost[6])],
    ];
    note = `Staff a smelter to turn 10 iron into ${metalYield(research[0])} metal every ${refiningSeconds(research[0])}s per worker. You can also trade metal. Industrial costs 200 refined metal and Modern costs 350.`;
  } else if (economyInfo === "coal") {
    rows = [
      ["Coal in storage", formatCount(stock[7] || 0)],
      ["Coal miners", String(workersByActivity("coal").length)],
    ];
    note =
      "Mine dark deposits, upgrade a mine to level 5, build a coal mine or import coal. Factories use coal during production. Save 200 coal to advance to Modern.";
  } else if (economyInfo === "gunpowder" || economyInfo === "sulfur") {
    let posts = 0,
      traders = 0;
    for (let i = 0; i < buildingState.length; i += 4) {
      if (buildingState[i] !== 16 || buildingState[i + 3] < 1) continue;
      posts++;
      for (let j = 1; j < 7; j += 2)
        if (workplaces[(i / 4) * WORKPLACE_SIZE + j] >= 0) traders++;
    }
    rows = [
      ["Gunpowder", formatCount(stock[4] ?? 0)],
      ["Raw sulfur", formatCount(stock[5] ?? 0)],
      ["Trading posts", posts],
      ["Assigned traders", traders],
      ["Sulfur miners", workersByActivity("sulfur").length],
      [
        "Sulfur on map",
        formatCount(
          resources.reduce(
            (n, r, i) => n + (r.kind === "sulfur" ? remaining[i] || 0 : 0),
            0,
          ),
        ),
      ],
    ];
    note = `Deposits and level 4 mines supply raw sulfur. Each powder mill worker refines 10 sulfur into 5 gunpowder every ${refiningSeconds(research[0])}s. You can also import either resource.`;
  } else if (economyInfo === "housing") {
    rows = [
      ["People housed", h.housed],
      ["Housing capacity", h.capacity],
      ["Need housing", h.needed],
      ["Vacant places", h.available],
      [
        "Completed homes",
        buildingState.filter(
          (v, i) =>
            i % 4 === 0 && homePlaces(v) > 0 && buildingState[i + 3] >= 1,
        ).length,
      ],
    ];
    note = `Each completed house has ${placesPerHome()} places. Apartments add 24 places. Recruitment reserves housing immediately. ${queuedPopulation()} places reserved for queued units; ${housingSpace()} available for new units.`;
  } else {
    const kinds = recruits.map(() => 0);
    for (let i = 0; i < details.length; i += 5)
      if (alive(i / 5)) kinds[details[i]]++;
    rows = [
      ["Total people", h.population],
      ["Workers", kinds[1]],
      ...(!retired(0, settlementAge)
        ? [[unitName(0), kinds[0]] as [string, number]]
        : []),
      ...kinds.flatMap((n, k): [string, number][] =>
        k >= 2 && n ? [[unitName(k), n]] : [],
      ),
      [
        "Queued recruits",
        Array.from(training)
          .filter((_, i) => i % 7 === 0)
          .reduce((a, b) => a + b, 0),
      ],
    ];
    note =
      "Worker counters in the top bar cycle through idle workers, woodcutters and stone workers. Select a training ground to recruit combat units.";
  }
  $("economy-info-rows").innerHTML = rows
    .map(
      ([label, value]) =>
        "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>",
    )
    .join("");
  $("economy-info-note").textContent = note;
}
function updateEconomyHUD() {
  updateAgeUI();
  updateEconomyInfo();
  const housing = housingTotals();
  debug.housing = housing;
  $("population").textContent = formatCount(housing.population);
  $("housed-count").textContent = formatCount(housing.population);
  $("housing-capacity").textContent = formatCount(housing.capacity);
  $("housing-summary").title =
    `${housing.housed} of ${housing.population} people housed · ${housing.available} places available · ${placesPerHome()} places per completed home`;
  $("housing-summary").classList.toggle("shortage", housing.needed > 0);
  $<HTMLButtonElement>("dev-spawn").disabled = housingSpace() === 0;
  $("dev-spawn").title =
    housingSpace() === 0
      ? "Complete a house to add units. Queued recruits reserve housing."
      : "Spawn near the camera on open ground; uses one housing place.";
  for (const [activity, counter] of [
    ["idle", "idle-count"],
    ["wood", "wood-worker-count"],
    ["stone", "stone-worker-count"],
    ["bronze", "bronze-worker-count"],
    ["iron", "iron-worker-count"],
  ]) {
    const count = workersByActivity(activity).length;
    $(counter).textContent = formatCount(count);
    $<HTMLButtonElement>(`cycle-${activity}`).disabled = count === 0;
    debug.workerCounts[
      activity as "idle" | "wood" | "stone" | "bronze" | "iron"
    ] = count;
  }
  const total = workersByActivity("all").length;
  $("worker-total").textContent = $("all-worker-count").textContent =
    formatCount(total);
  $<HTMLButtonElement>("cycle-all").disabled = !total;
  $("wood-count").textContent = formatCount(stock[0]);
  for (const task of ["build", "repair"] as const) {
    const count = workersByActivity(task).length;
    $(task + "-worker-count").textContent = formatCount(count);
    $<HTMLButtonElement>("cycle-" + task).disabled = !count;
    $(`task-${task}-count`).textContent = String(count);
    $(`task-${task}-count`).setAttribute(
      "aria-label",
      `${count} workers assigned`,
    );
  }
  for (const task of ["wood", "stone", "bronze", "iron"] as const) {
    const count = debug.workerCounts[task];
    $(`task-${task}-count`).textContent = String(count);
    $(`task-${task}-count`).setAttribute(
      "aria-label",
      `${count} workers assigned`,
    );
  }
  $("stone-count").textContent = formatCount(stock[1]);
  $("bronze-count").textContent = formatCount(stock[2]);
  if (settlementAge >= 4) {
    const n = workersByActivity("sulfur").length;
    $("task-sulfur-count").textContent = String(n);
    $("sulfur-worker-count").textContent = formatCount(n);
    $<HTMLButtonElement>("cycle-sulfur").disabled = n === 0;
  }
  $("iron-count").textContent = formatCount(stock[3]);
  if (settlementAge >= 5) {
    const n = workersByActivity("coal").length;
    $("task-coal-count").textContent = String(n);
    $("coal-worker-count").textContent = formatCount(n);
    $<HTMLButtonElement>("cycle-coal").disabled = !n;
    $("coal-count").textContent = formatCount(stock[7] || 0);
  }
  $("sulfur-count").textContent = formatCount(stock[5] ?? 0);
  $("metal-count").textContent = formatCount(stock[6] ?? 0);
  $("gunpowder-count").textContent = formatCount(stock[4] ?? 0);
  const workers = builderIds().length;
  $("construction-controls").classList.toggle("hidden", workers === 0);
  for (const [kind, id] of buildIds.entries()) {
    const btn = $<HTMLButtonElement>("build-" + id);
    if (kind === 35) {
      const built = hasUniqueSite(kind);
      const label = btn.querySelector("strong")!;
      const name = built ? "Find silo" : buildingName(kind);
      if (label.textContent !== name) label.textContent = name;
      btn.classList.toggle("locate-site", built);
      const title = built
        ? "Select and center your ICBM silo"
        : BUILDINGS[kind].description;
      if (btn.title !== title) btn.title = title;
      if (built) {
        btn.disabled = false;
        if (btn.dataset.blocked) btn.dataset.blocked = "";
        continue;
      }
    }
    const credit = wallCredit(kind);
    const reason =
      workers === 0
        ? "Select a worker first."
        : kind === 3 && mapKind !== "river"
          ? "Bridges require a river."
          : kind === 4 && hasUniqueSite()
            ? "Your settlement already has a government hall."
            : !hasBuilding(unlocks, kind)
              ? "This building is locked."
              : paused
                ? "Resume to build."
                : missingStock(
                    [
                      BUILDINGS[kind].wood - (credit ? 5 : 0),
                      BUILDINGS[kind].stone - (credit ? 30 : 0),
                      kind === 20 ? STATUE_BRONZE : 0,
                    ],
                    stock,
                  );
    btn.disabled = !!reason;
    if (btn.dataset.blocked !== reason) btn.dataset.blocked = reason;
  }
}
function updateAgeUI() {
  updateUnlocks(
    settlementAge,
    mapKind === "river" ? unlocks : [unlocks[0] & ~(1 << 3), unlocks[1]],
    buildingName,
    research[0] || 0,
    rival[rival.length - 1] || 0,
    rivalAges,
  );
  $("build-government").title = hasUniqueSite()
    ? "Only one government building is allowed, including construction sites."
    : "Build your settlement’s government hall.";
  const age = AGES[settlementAge],
    latest = settlementAge === AGES.length - 1;
  $("age-name").textContent = age.name;
  updateGuide(
    settlementAge,
    research[0] || 0,
    stock,
    hasUniqueSite(),
    ageHall >= 0,
  );
  $("age-symbol").textContent = age.symbol;
  $("age-subtitle").textContent =
    ageHall >= 0
      ? "ADVANCING " + Math.floor(ageProgress * 100) + "%"
      : age.subtitle;
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  airOrders?.update(b, battle[5], paused);
  $("government-controls").classList.toggle("hidden", b?.kind !== 4);
  if (b?.kind === 4) updateRequirements(settlementAge, stock, ageHall >= 0);
  const button = $<HTMLButtonElement>("advance-age");
  const shortfall = missingStock(age.cost, stock);
  button.disabled =
    !b ||
    b.kind !== 4 ||
    b.progress < 1 ||
    latest ||
    ageHall >= 0 ||
    paused ||
    !!shortfall;
  button.dataset.blocked = latest
    ? "Modern Age is the latest playable age."
    : ageHall >= 0
      ? "Advancement is already underway."
      : b && b.progress < 1
        ? "Finish building the government hall."
        : shortfall;
  button.textContent = latest
    ? "Modern Age reached"
    : ageHall >= 0
      ? "Advancing…"
      : "Advance to " + AGES[settlementAge + 1].name;
  $("age-status").textContent = latest
    ? "Your settlement has reached the Modern Age."
    : ageHall >= 0
      ? (paused ? "Paused · " : "") +
        Math.floor(ageProgress * 100) +
        "% · " +
        Math.ceil((1 - ageProgress) * age.seconds) +
        "s remaining"
      : b && b.progress < 1
        ? "Finish construction to advance."
        : age.seconds + " seconds · Upgrades all buildings and units.";
  $("age-progress-fill").parentElement!.hidden = ageHall < 0;
  $("age-progress-fill").style.width = (latest ? 100 : ageProgress * 100) + "%";
  $<HTMLButtonElement>("dev-advance").disabled = latest;
  $("dev-advance").textContent = latest ? "Modern ✓" : "Advance age";
  $<HTMLButtonElement>("task-bronze").disabled = settlementAge === 0;
  $("task-bronze").title = settlementAge
    ? "Gather copper and tin for bronze at the nearest reachable deposit"
    : "Requires the Bronze Age";
  $<HTMLButtonElement>("task-iron").disabled = settlementAge < 2;
  $("task-iron").title =
    settlementAge >= 2
      ? "Mine the nearest reachable iron deposit"
      : "Requires the Iron Age";
}
// Each recruit has one producer type per age. Tabs still manage individual queues and rally points.
function selectedProducers(b: { id: number; kind: number }) {
  return selectedSites
    .filter((id) => siteKind(id) === b.kind)
    .sort(
      (a, c) =>
        training[a * 7] - training[c * 7] ||
        Number(c === b.id) - Number(a === b.id),
    );
}
function updateTraining() {
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  const producer = !!b && showTraining(b.kind, b.id);
  $("training-panel").classList.toggle("hidden", !producer);
  academyPanel.update(
    b?.kind === 15 && b.progress === 1 ? b.id : -1,
    research,
    researchQueue,
    paused,
    settlementAge,
    grid[8] ?? 1,
  );
  document
    .querySelector(".rally-controls")!
    .classList.toggle("hidden", !producer);
  $("building-secondary").querySelector("summary")!.textContent = producer
    ? "Details & rally point"
    : "Building details";
  if (!b || !producer) return;
  const targets = rallyProducers();
  const grouped = targets.length > 1;
  const hasRally = rallies[b.id * 3] === 1;
  const active = targets.filter((id) => rallies[id * 3] === 1);
  $("set-rally").textContent = grouped
    ? `Set rally for ${targets.length}`
    : "Set rally point";
  $("clear-rally").textContent = grouped ? "Clear all" : "Clear";
  $("rally-status").textContent =
    rallyPlacement === b.id
      ? b.kind === 33 && targets.every((id) => siteKind(id) === 33)
        ? "Click land or water to set a flight destination. Escape cancels."
        : "Click open ground to set a destination. Escape cancels."
      : grouped
        ? `${active.length} of ${targets.length} rally points set · Right-click to set all`
        : hasRally
          ? `Rally point set · ${Math.round(rallies[b.id * 3 + 1])}, ${Math.round(rallies[b.id * 3 + 2])}`
          : "New units wait near the building.";
  $<HTMLButtonElement>("clear-rally").disabled = !active.length;
  const housing = housingTotals(),
    reserved = population() + queuedPopulation();
  const producers = selectedProducers(b);
  const fleet = new Map<number, number>();
  if (producers.some((id) => siteKind(id) === 33)) {
    const count = (k: number) => fleet.set(k, (fleet.get(k) ?? 0) + 1);
    for (let i = 0; i < details.length / 5; i++)
      if (alive(i)) count(details[i * 5]);
    for (let at = 0; at < training.length; at += 7)
      for (let j = 0; j < training[at]; j++) count(training[at + 2 + j]);
  }
  showQueue({
    fleet,
    producers,
    completed: producers.filter((id) => buildingState[id * 4 + 3] >= 1),
    power: powerFactor(b.kind, grid),
    stock,
    b,
    training,
    trainingIds,
    tech: research[0],
    age: settlementAge,
    available: housing.available,
    reserved,
    space: Math.max(0, housing.capacity - reserved),
    paused,
    unitName,
  });
}
function requestTraining(kind: number) {
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  if (b && canTrain(b.kind))
    worker.postMessage({
      type: "train",
      buildings: selectedProducers(b),
      kind,
    });
}
function workerDescription(ids: number[]) {
  const states = [
    "Idle",
    "Moving",
    "Going to gather",
    "Gathering",
    "Returning cargo",
    "Going to build",
    "Building",
    "Defending",
    "Going to repair",
    "Repairing",
  ];
  if (ids.length === 1) {
    const id = ids[0],
      phase = details[id * 5 + 1],
      carry = Math.floor(details[id * 5 + 2] + 0.001),
      cargo = details[id * 5 + 3],
      kind = ["wood", "stone", "bronze", "iron", "sulfur", "coal"][cargo];
    if (cargo >= MINE_CARGO && carry)
      return `${states[phase]} · ${loadLabel(cargo)}`;
    if (!carry && details[id * 5 + 4] <= -2) {
      const site = -2 - details[id * 5 + 4],
        work = buildingState[site * 4];
      if (phase === 2)
        return "Going to the " + buildingName(work).toLowerCase();
      if (phase === 3)
        return workplaceActivity(
          work,
          settlementAge,
          workplaces[site * WORKPLACE_SIZE + 9],
          stock,
          cargo,
        );
    }
    return `${states[phase] ?? "Idle"}${carry ? ` · Carrying ${carry}/10 ${kind}` : ""}`;
  }
  const gathering = ids.filter((id) => details[id * 5 + 1] === 3).length,
    hauling = ids.filter((id) => details[id * 5 + 1] === 4).length,
    building = ids.filter(
      (id) => details[id * 5 + 1] === 5 || details[id * 5 + 1] === 6,
    ).length,
    repairing = ids.filter(
      (id) => details[id * 5 + 1] === 8 || details[id * 5 + 1] === 9,
    ).length,
    moving = ids.filter((id) => current[id * 4 + 3]).length;
  return repairing
    ? `${repairing} repairing · ${ids.length - repairing} other workers`
    : building
      ? `${building} building · ${ids.length - building} other workers`
      : gathering || hauling
        ? `${gathering} working · ${hauling} hauling · ${ids.length - gathering - hauling} moving / idle`
        : moving
          ? `${moving} workers on the move`
          : "Workers ready · Right-click a gatherable resource";
}
function cancelPlacement() {
  towerPreview = undefined;
  wallStart = null;
  movingBuilding = null;
  relocationKey = "";
  relocationValid = false;
  placementKind = null;
  placementPoint = null;
  manualSpan = placementSpan = 0;
  rawPlacementPoint = null;
  placementRotation = 0;
  placementCursor.active = false;
  debug.placement = null;
  economy?.hideGhost();
  $("placement-banner").classList.add("hidden");
  canvas.classList.remove("moving-cursor");
}
function uniqueSiteId(kind: number) {
  for (let i = 0; i < buildingState.length; i += 4)
    if (buildingState[i] === kind && buildingState[i + 3] >= 0) return i / 4;
  return -1;
}
function hasUniqueSite(kindId = 4) {
  return uniqueSiteId(kindId) >= 0;
}
function beginPlacement(kind: number) {
  if (!hasBuilding(unlocks, kind)) return;
  clearActionCursor();
  movingBuilding = null;
  if (kind === 35) {
    const id = uniqueSiteId(35);
    if (id >= 0) {
      airEffects.stopFollowing();
      selectBuilding("built:" + id);
      focusSelection();
      camera.radius = Math.min(camera.radius, 38);
      return;
    }
  }
  if (kind === 4 && hasUniqueSite()) {
    toast("Your settlement already has a government building.");
    return;
  }
  if (!builderIds().length) {
    toast("Select a worker or construction vehicle first.");
    return;
  }
  const b = BUILDINGS[kind];
  if (
    (kind === 20 && stock[2] < STATUE_BRONZE) ||
    stock[0] + 0.001 < b.wood - (wallCredit(kind) ? 5 : 0) ||
    stock[1] + 0.001 < b.stone - (wallCredit(kind) ? 30 : 0)
  ) {
    toast(`Requires ${buildPrice(kind)}.`);
    return;
  }
  setMoveMode(false);
  wallStart = null;
  flipBend = false;
  placementKind = kind;
  manualSpan = 0;
  placementRotation = 0;
  setPlacementPoint(camera.target);
  placementCursor.active = false;
  $("guide").classList.add("hidden");
  refreshPlacement();
  $("placement-banner").classList.remove("hidden");
  canvas.classList.add("moving-cursor");
}
function rotatedInside(
  px: number,
  pz: number,
  x: number,
  z: number,
  rotation: number,
  h: number,
  w = h,
) {
  const dx = px - x,
    dz = pz - z,
    c = Math.cos(rotation),
    s = Math.sin(rotation);
  if (h === 2) {
    const tie = (v: number, d: number) =>
      Math.abs(Math.abs(v) - 2) < 0.0001 ? v * d < 0 : Math.abs(v) < 2;
    return (
      tie(dx * c - dz * s, Math.abs(c) > 0.5 ? c : -s) &&
      tie(dx * s + dz * c, Math.abs(s) > 0.5 ? s : c)
    );
  }
  return Math.abs(dx * c - dz * s) < w && Math.abs(dx * s + dz * c) < h;
}
function siteResources(kind: number, x: number, z: number, rotation: number) {
  const cs = Math.cos(rotation),
    sn = Math.sin(rotation);
  const w = kind === 3 ? placementSpan / 2 : halfWidth(kind),
    h = kind === 3 ? 2.4 : BUILDINGS[kind].half;
  const margin = kind === 3 ? 1.85 : wallTool(kind) ? 1.45 : 2.05;
  // Match tree_in_driveway in the simulation. Heavy vehicles turn across the door.
  const driveway =
    hasRecruits(kind) && kind !== 33 ? (kind === 22 || kind === 26 ? 6 : 3) : 0;
  let trees = 0;
  for (let id = 0; id < resources.length; id++) {
    if (!(remaining[id] > 0.001)) continue;
    const r = resources[id];
    if (Math.abs(x - r.x) > w + 10 || Math.abs(z - r.z) > w + 10) continue;
    const dx = r.x - x,
      dz = r.z - z,
      u = Math.abs(dx * cs - dz * sn),
      v = Math.abs(dx * sn + dz * cs);
    if (r.kind === "tree") {
      if (
        (u < (kind === 5 ? 2 : w) + margin &&
          v < (kind === 5 ? 2 : h) + margin) ||
        (u < driveway && Math.abs(dx * sn + dz * cs - 7) < 3)
      )
        trees++;
    } else if (
      Math.max(0, u - w) ** 2 + Math.max(0, v - h) ** 2 <
      r.radius ** 2
    )
      return { trees, mineral: resourceName(r.kind) };
  }
  return { trees, mineral: "" };
}
function validPlacement(
  kind: number,
  x: number,
  z: number,
  rotation = placementRotation,
  replace = -1,
) {
  if (!fog.sight(x, z)) return false;
  if (movingBuilding !== null) {
    const key = [movingBuilding, x, z, rotation, placementSpan].join(":");
    if (
      key !== relocationKey ||
      performance.now() - relocationCheckedAt > 500
    ) {
      if (key !== relocationKey) relocationValid = false;
      relocationKey = key;
      relocationCheckedAt = performance.now();
      worker.postMessage({
        type: "checkRelocation",
        span: placementSpan,
        key,
        building: movingBuilding,
        x,
        z,
        rotation,
      });
    }
    return !paused && relocationValid;
  }
  if (replace < 0 && structureCount() >= MAX_BUILDINGS) return false;
  if ((kind === 4 || kind === 35) && hasUniqueSite(kind) && replace < 0)
    return false;
  const seams: number[] = [];
  const b = BUILDINGS[kind],
    length = kind === 3 ? placementSpan / 2 : halfWidth(kind),
    h = wallTool(kind) ? 2 : b.half + 0.6,
    w = h + (length - b.half),
    cs = Math.abs(Math.cos(rotation)),
    sn = Math.abs(Math.sin(rotation)),
    extentX =
      kind === 3 ? 0 : Math.max(length, w) * cs + Math.max(b.half, h) * sn,
    extentZ =
      kind === 3 ? 0 : Math.max(length, w) * sn + Math.max(b.half, h) * cs;
  for (let i = 0; i < buildingState.length; i += 4) {
    if (buildingState[i + 3] < 0 || i / 4 === replace) continue;
    const actualAngle = buildingRotations[i / 4] ?? 0;
    if (canTrain(buildingState[i]) && buildingState[i] !== 33) {
      const exit = exitPoint(
        buildingState[i + 1],
        buildingState[i + 2],
        actualAngle,
      );
      if (
        kind === 3
          ? Math.abs(
              (exit.x - x) * Math.cos(rotation) -
                (exit.z - z) * Math.sin(rotation),
            ) <
              length + 1.4 &&
            Math.abs(
              (exit.x - x) * Math.sin(rotation) +
                (exit.z - z) * Math.cos(rotation),
            ) < 3.8
          : rotatedInside(
              exit.x,
              exit.z,
              x,
              z,
              rotation,
              b.half + 1.4,
              length + 1.4,
            )
      )
        return false;
    }
    if (
      masonryJoint(
        kind,
        x,
        z,
        rotation,
        buildingState[i],
        buildingState[i + 1],
        buildingState[i + 2],
        actualAngle,
      )
    ) {
      seams.push(i);
      continue;
    }
    const joined =
      (kind === 29 && buildingState[i] === 29) ||
      (kind !== 29 &&
        buildingState[i] !== 29 &&
        wallTool(kind) &&
        wallTool(buildingState[i]) &&
        (isFort(kind) || isFort(buildingState[i])));
    const pad = joined ? -0.005 : 0.1;
    const otherBridge = buildingState[i] === 3;
    const bh =
      (joined
        ? 2
        : otherBridge
          ? bridgeSpan(i / 4) / 2
          : halfWidth(buildingState[i])) + pad;
    let overlaps = true;
    for (const axis of [
      rotation,
      rotation + Math.PI / 2,
      actualAngle,
      actualAngle + Math.PI / 2,
    ]) {
      const distance = Math.abs(
        (x - buildingState[i + 1]) * Math.cos(axis) -
          (z - buildingState[i + 2]) * Math.sin(axis),
      );
      const width = (joined ? 2 : length) + pad;
      const ra =
        width * Math.abs(Math.cos(rotation - axis)) +
        (kind === 3 ? 2.6 : joined ? width : b.half + pad) *
          Math.abs(Math.sin(rotation - axis));
      const rb =
        bh * Math.abs(Math.cos(actualAngle - axis)) +
        (otherBridge
          ? 2.6
          : joined
            ? bh
            : BUILDINGS[buildingState[i]].half + pad) *
          Math.abs(Math.sin(actualAngle - axis));
      if (distance >= ra + rb) {
        overlaps = false;
        break;
      }
    }
    if (overlaps) return false;
  }
  if (
    paused ||
    !builderIds().length ||
    (kind === 20 && stock[2] < STATUE_BRONZE) ||
    stock[0] + 0.001 <
      b.wood -
        (replace >= 0 ? BUILDINGS[buildingState[replace * 4]].wood : 0) ||
    stock[1] + 0.001 <
      b.stone -
        (replace >= 0 ? BUILDINGS[buildingState[replace * 4]].stone : 0) ||
    Math.abs(x) + extentX >= BUILD_LIMIT ||
    Math.abs(z) + extentZ >= BUILD_LIMIT
  )
    return false;
  if (kind === 3) {
    const cell = cellIndex;
    if (
      fordDistance(z) < 7 + length * Math.abs(Math.sin(rotation)) ||
      !terrainBlocked[cell(x, z)] ||
      Math.abs(x) +
        length * Math.abs(Math.cos(rotation)) +
        2.6 * Math.abs(Math.sin(rotation)) >=
        BUILD_LIMIT ||
      Math.abs(z) +
        length * Math.abs(Math.sin(rotation)) +
        2.6 * Math.abs(Math.cos(rotation)) >=
        BUILD_LIMIT
    )
      return false;
    const sn = Math.sin(rotation),
      cs = Math.cos(rotation);
    for (const side of [-1, 1])
      for (const lateral of [-2, 0, 2]) {
        const px = x + side * length * cs + lateral * sn,
          pz = z - side * length * sn + lateral * cs;
        if (
          (isBlocked(px, pz) && !treeCells[cell(px, pz)]) ||
          terrainBlocked[cell(px, pz)]
        )
          return false;
      }
    for (let i = 0; i < blocked.length; i++) {
      const dx = (i % GRID_SIZE) * 2 - EDGE - x,
        dz = Math.floor(i / GRID_SIZE) * 2 - EDGE - z;
      if (
        Math.abs(dx * cs - dz * sn) < length + 0.35 &&
        Math.abs(dx * sn + dz * cs) < 2.75 &&
        blocked[i] &&
        !treeCells[i] &&
        !terrainBlocked[i]
      )
        return false;
    }
    return true;
  }
  if (replace >= 0) return true;
  const minX = Math.max(0, Math.floor((x - extentX + HALF_MAP) / 2)),
    minZ = Math.max(0, Math.floor((z - extentZ + HALF_MAP) / 2));
  for (
    let gz = minZ;
    gz < GRID_SIZE && gz * 2 - EDGE <= z + extentZ + 0.001;
    gz++
  )
    for (
      let gx = minX;
      gx < GRID_SIZE && gx * 2 - EDGE <= x + extentX + 0.001;
      gx++
    ) {
      const i = gz * GRID_SIZE + gx;
      if (
        (terrainBlocked[i] ||
          (blocked[i] &&
            !treeCells[i] &&
            !seams.some((j) =>
              rotatedInside(
                gx * 2 - EDGE,
                gz * 2 - EDGE,
                buildingState[j + 1],
                buildingState[j + 2],
                buildingRotations[j / 4],
                buildingState[j] === 13 ? 4.6 : 2,
              ),
            ))) &&
        rotatedInside(gx * 2 - EDGE, gz * 2 - EDGE, x, z, rotation, h, w)
      )
        return false;
    }
  if (hasRecruits(kind) && kind !== 33) {
    const p = exitPoint(x, z, rotation);
    if (
      isBlocked(p.x, p.z) &&
      (!treeCells[cellIndex(p.x, p.z)] ||
        Math.max(Math.abs(p.x), Math.abs(p.z)) >= BUILD_LIMIT)
    )
      return false;
  }
  return true;
}
function defenseMode() {
  return (
    movingBuilding === null && settlementAge >= 2 && wallTool(placementKind)
  );
}
function wallCredit(kind: number) {
  return (
    (kind === 5 || kind === 11) &&
    settlementAge >= 2 &&
    buildingState.some(
      (k, i) => i % 4 === 0 && k === 10 && buildingState[i + 3] >= 0,
    )
  );
}
function structureCount() {
  let count = 0;
  for (let i = 3; i < buildingState.length; i += 4)
    if (buildingState[i] >= 0) count++;
  return count;
}
function currentWall() {
  if (!defenseMode() || placementKind === null || !rawPlacementPoint)
    return null;
  const plan = planLine(
    placementKind,
    wallStart,
    rawPlacementPoint,
    gridPlacement,
    placementRotation,
    flipBend,
    lineSites(buildingState, buildingRotations),
    (x, z) => clayWorld.roads.strength(x, z),
  );
  const { pieces, wood, stone } = plan;
  const freeSlots = MAX_BUILDINGS - structureCount();
  const added = pieces.filter((p) => p.replace < 0).length;
  let problem = plan.problem;
  if (!problem && pieces.length === 0)
    problem = "Drag from here to extend the line";
  if (pieces.some((p) => p.blocked))
    problem = "Keep the gate passage clear and separate towers";
  for (const piece of pieces) {
    const { mineral } = siteResources(
      piece.kind,
      piece.x,
      piece.z,
      piece.rotation,
    );
    if (mineral) {
      piece.blocked = true;
      problem = "Mine the " + mineral.toLowerCase() + " deposit first";
      continue;
    }
    if (
      !validPlacement(
        piece.kind,
        piece.x,
        piece.z,
        piece.rotation,
        piece.replace,
      )
    )
      piece.blocked = true;
  }
  if (!problem && pieces.some((p) => p.blocked))
    problem = "Blocked site · Adjust the red sections";
  if (added > freeSlots)
    problem = `Needs ${added} new slots · Shorten the line or demolish structures`;
  if (stock[0] + 0.001 < wood || stock[1] + 0.001 < stone)
    problem = "Not enough resources for the full line";
  if (paused) problem = "Resume to build";
  return { ...plan, freeSlots, added, problem, valid: !problem };
}
function refreshPlacement() {
  if (placementKind === null || !placementPoint) return;
  if (placementKind === 3 && rawPlacementPoint)
    setPlacementPoint(rawPlacementPoint);
  const wall = currentWall(),
    first = wall?.pieces[0],
    { x, z } = first ?? placementPoint,
    b = BUILDINGS[placementKind],
    info = wall ? null : siteResources(placementKind, x, z, placementRotation),
    valid =
      wall?.valid ?? (!info?.mineral && validPlacement(placementKind, x, z));
  towerPreview = wall?.pieces.find((p) => p.kind === 5);
  const banner = $("placement-banner");
  banner.classList.toggle("defense-plan", !!wall);
  banner.classList.toggle("bridge-plan", placementKind === 3);
  const energySite =
    placementKind === 37 ||
    placementKind === 32 ||
    (settlementAge >= 6 && !!powerTable[placementKind]);
  banner.classList.toggle("energy-plan", energySite);
  banner.classList.toggle(
    "blocked-plan",
    !!wall && !valid && !!wall.pieces.length,
  );
  if (wall) {
    economy.showDefense(wall.pieces, valid);
    const summary = describeLine(placementKind, wall);
    if (banner.innerHTML !== summary) banner.innerHTML = summary;
  } else {
    economy.showGhost(
      placementKind,
      x,
      z,
      valid,
      placementRotation,
      gridPlacement,
      placementSpan,
    );
    const degrees = Math.round((placementRotation * 180) / Math.PI) % 360;
    const { trees, mineral } = info!;
    const full = movingBuilding === null && structureCount() >= MAX_BUILDINGS;
    const power =
      settlementAge >= 6 && movingBuilding === null
        ? powerPreview(placementKind, powerTable[placementKind], grid)
        : "";
    const note = full
      ? `All ${MAX_BUILDINGS} slots used · Demolish a structure first`
      : !fog.sight(x, z)
        ? "Scout this site first"
        : mineral
          ? "Mine the " + mineral.toLowerCase() + " deposit first"
          : !valid
            ? "Checking site / blocked"
            : placementKind === 37
              ? drillPreview(
                  buildingState,
                  railReport,
                  x,
                  z,
                  oilPlatform(x, z, placementRotation, research[0]),
                  knows(research[0], 46),
                )
              : trees
                ? "Clears " + trees + " tree" + (trees === 1 ? "" : "s")
                : power || "Units move clear";
    if (placementKind === 3) {
      const label =
        full || !fog.sight(x, z) || mineral
          ? note
          : valid
            ? "Both banks clear"
            : "Span the river with both ends on clear ground";
      const key = [placementSpan, manualSpan, gridPlacement, valid, label].join(
        "|",
      );
      if (
        banner.dataset.bridge !== key ||
        !banner.querySelector("[data-span]")
      ) {
        banner.dataset.bridge = key;
        banner.innerHTML = `
          <div>
            <strong>Bridge span</strong>
            <button data-span="-1" aria-label="Shorten bridge" ${placementSpan <= MIN_SPAN ? "disabled" : ""}>−</button>
            <b>${placementSpan}</b>
            <button data-span="1" aria-label="Lengthen bridge" ${placementSpan >= MAX_SPAN ? "disabled" : ""}>+</button>
            <button data-span="0" aria-pressed="${!manualSpan}">Auto fit</button>
          </div>
          <small class="${valid ? "ok" : "issue"}">${label}</small>
          · G ${gridPlacement ? "free placement" : "snap to river"} · Q/E rotate · [ ] resize`;
      }
    } else if (energySite) {
      const action = movingBuilding === null ? "Build" : "Move";
      const text = `${action} ${buildingName(placementKind)} · ${note}${valid && trees && power ? " · " + power : ""}\n${gridPlacement ? "Grid" : "Free"} (G) · ${degrees}° · Q/E or wheel to rotate · Esc to cancel`;
      if (banner.textContent !== text) banner.textContent = text;
    } else
      banner.textContent = `${movingBuilding === null ? "Place" : "Move"} ${b.name} · ${gridPlacement ? "Grid" : "Free"} (G) · ${degrees}° · Q/E or wheel: rotate · Shift: fine · Click to ${movingBuilding === null ? "build" : "move"} · ${note} · Esc to cancel`;
  }
  debug.placement = {
    kind: placementKind,
    span: placementSpan,
    mode: gridPlacement ? "grid" : "free",
    x,
    z,
    rotation: first?.rotation ?? placementRotation,
    valid,
    line: wall?.pieces,
    wood: wall?.wood,
    stone: wall?.stone,
    problem: wall?.problem,
    meshes: economy.preview.meshes,
    vertices: economy.preview.vertices,
    visible: economy.preview.visible,
    gridVisible: economy.preview.gridVisible,
    exit: canTrain(placementKind)
      ? exitPoint(x, z, placementRotation, placementKind)
      : null,
  };
}
function rotatePlacement(delta: number) {
  placementRotation =
    (((placementRotation + delta) % (Math.PI * 2)) + Math.PI * 2) %
    (Math.PI * 2);
  refreshPlacement();
}
function clearActionCursor() {
  canvas.classList.remove("attack-cursor", "enter-cursor", "full-cursor");
  canvas.style.removeProperty("cursor");
}
function hasHauler(site: number) {
  return details.some(
    (kind, i) =>
      i % 5 === 0 &&
      (kind === 6 || kind === 13) &&
      details[i + 4] === site &&
      alive(i / 5),
  );
}
function buildingEntry(id: number, damaged: boolean) {
  if (!selected.size || buildingState[id * 4 + 3] < 1) return;
  const kind = buildingState[id * 4];
  const has = (test: (kind: number) => boolean) => {
    for (const unit of selected)
      if (commandable(unit) && test(details[unit * 5])) return true;
    return false;
  };
  if (garrisonSite(kind) && has((k) => canGarrison(k, settlementAge))) {
    // A guard walking to the building already owns its slot.
    let open = 0;
    for (let i = 0; i < 4; i++) if (towerState[id * 8 + 2 * i] < 0) open++;
    return open
      ? {
          open: true,
          text: `Right-click to enter · ${open} ${open === 1 ? "place" : "places"} free`,
        }
      : { open: false, text: "Garrison full" };
  }
  if (damaged && repairIds().length) return;
  if (!damaged && workplace(kind) && has((k) => k === 1)) {
    const { capacity, count } = staffing(kind, workplaces, id * WORKPLACE_SIZE);
    if (count < capacity)
      return { open: true, text: "Right-click to assign workers" };
    if (!freightSite(kind) || !has((k) => k === 6 || k === 13))
      return { open: false, text: "Fully staffed" };
  }
  if (freightSite(kind) && has((k) => k === 6 || k === 13)) {
    return hasHauler(id)
      ? { open: false, text: "Freight already assigned" }
      : { open: true, text: "Right-click to assign deliveries" };
  }
}
function canLoad() {
  if (settlementAge < 6) return false;
  for (const id of selected)
    if (commandable(id) && infantry(details[id * 5])) return true;
  return false;
}
function showResourceHint(x: number, y: number) {
  clearActionCursor();
  hoveredBuilding = null;
  hoveredUnits.clear();
  const hint = $("resource-hint");
  if (
    moveMode ||
    placementKind !== null ||
    airOrders.aiming ||
    rallyPlacement !== null
  ) {
    hint.hidden = true;
    return;
  }
  const hit = scene.pick(
    x,
    y,
    (m) =>
      m.isEnabled() &&
      m.isVisible &&
      ((m.metadata?.unitId !== undefined &&
        commandable(m.metadata.unitId) &&
        (isCarrier(m.metadata.unitId) ||
          unitHasZone(details[m.metadata.unitId * 5], settlementAge))) ||
        m.metadata?.navalKey !== undefined ||
        m.metadata?.resourceId !== undefined ||
        m.metadata?.buildingId !== undefined ||
        m.metadata?.enemyId !== undefined),
  );
  if (!hit?.hit) {
    hint.hidden = true;
    return;
  }
  const data = hit.pickedMesh!.metadata;
  if (data.unitId !== undefined) hoveredUnits.add(data.unitId);
  if (data.navalKey !== undefined) {
    hint.textContent = harbor.hint(data.navalKey);
    canvas.style.cursor = "pointer";
  } else if (data.unitId !== undefined && isCarrier(data.unitId)) {
    const boarding = canLoad();
    const open = showCarrierHint(
      hint,
      data.unitId,
      transport,
      details,
      research[0],
      boarding,
    );
    if (boarding)
      canvas.classList.add(open > 0 ? "enter-cursor" : "full-cursor");
  } else if (data.unitId !== undefined) {
    hint.textContent = unitName(details[data.unitId * 5]);
  } else if (data.buildingId !== undefined) {
    hoveredBuilding = data.buildingId;
    const id = data.buildingId,
      damaged = buildingHealth[id * 2] < buildingHealth[id * 2 + 1];
    const entry = buildingEntry(id, damaged);
    const building = buildingState[id * 4 + 3] < 1;
    let action = entry?.text;
    if (entry)
      canvas.classList.add(entry.open ? "enter-cursor" : "full-cursor");
    else if (building && builderIds().length) {
      canvas.style.cursor = workCursors.build;
      action = "Right-click to build";
    } else if (!building && damaged && repairIds().length) {
      canvas.style.cursor = workCursors.repair;
      action = "Right-click to repair";
    }
    if (!damaged && selectedBuilding === "built:" + id) {
      hint.hidden = true;
      return;
    }
    hint.textContent = `${buildingName(buildingState[id * 4])}${buildingStatus.hint(id)}${damaged && !building ? ` · ${Math.ceil(buildingHealth[id * 2])}/${buildingHealth[id * 2 + 1]} HP · Needs repair` : ""}${action ? " · " + action : ""}`;
  } else if (data.enemyId !== undefined) {
    canvas.classList.add("attack-cursor");
    const id = data.enemyId;
    hint.textContent = `${field.rivals.length > 1 ? rivalNames[(sides[id] & 3) - 1] + " · " : ""}${enemyHint(id, enemyInfo, rival, sides[id])} · ${Math.ceil(enemies[id * 8 + 3])}/${enemies[id * 8 + 4]} HP`;
  } else if (data.resourceId !== undefined) {
    const id = data.resourceId,
      r = resources[id];
    const amount = remaining[id] ?? 0,
      blocked = gatherBlock(r.kind, settlementAge, amount);
    const hasWorkers = workerIds().length > 0;
    if (hasWorkers) {
      if (blocked) canvas.classList.add("full-cursor");
      else
        canvas.style.cursor =
          r.kind === "tree" ? workCursors.wood : workCursors.mine;
    }
    const action = hasWorkers
      ? r.kind === "tree"
        ? "Right-click to cut wood"
        : "Right-click to mine"
      : "Right-click with workers";
    hint.textContent = [
      resourceName(r.kind),
      Math.ceil(amount) + " remaining",
      resourceStage(id, amount, growth[id]),
      !blocked && r.kind === "sulfur" ? "Refine at a powder mill" : "",
      blocked || action,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  overlayLayout.tooltip(hint, x, y);
}
function setMoveMode(value: boolean) {
  clearActionCursor();
  if (value && placementKind !== null) cancelPlacement();
  dropoff = -1;
  moveMode = value;
  $("move-mode").classList.toggle("active", value);
  canvas.classList.toggle("moving-cursor", value);
}
function moveTo(x: number, z: number, append = false, facing?: number) {
  if (!selected.size) {
    toast("Select units before giving an order");
    return;
  }
  const ids = [...selected];
  const n = ids.length;
  let cx = 0,
    cz = 0;
  for (const id of ids) {
    cx += current[id * 4];
    cz += current[id * 4 + 1];
  }
  cx /= n;
  cz /= n;
  const angle = facing ?? Math.atan2(x - cx, z - cz);
  const slots = formationSlots(n, x, z, angle, formation);
  const remaining = new Set(ids);
  const orders = slots.map((p) => {
    let best = -1,
      dist = Infinity;
    for (const id of remaining) {
      const d = (current[id * 4] - p.x) ** 2 + (current[id * 4 + 1] - p.z) ** 2;
      if (d < dist) {
        dist = d;
        best = id;
      }
    }
    remaining.delete(best);
    return { id: best, ...p };
  });
  // Keep the entire formation together when only the front ranks are engaged.
  const withdraw =
    moveMode ||
    ids.some((id) => fighter(details[id * 5]) && details[id * 5 + 1] === 7);
  worker.postMessage({ type: "move", orders, append, facing, withdraw });
  targetMarker.position.set(x, unitSurface(x, z) + 0.14, z);
  targetMarker.setEnabled(true);
  markerTime = elapsed;
  setMoveMode(false);
  toast(
    withdraw
      ? "Withdrawing"
      : append
        ? "Waypoint queued"
        : `${n} ${n === 1 ? "unit" : "units"} moving`,
  );
}
function focusSelection() {
  trainCamera.stop();
  if (selectedBuilding) {
    const b = getBuildingInfo(selectedBuilding);
    if (b) {
      camera.target.x = b.x;
      camera.target.z = b.z;
    }
    return;
  }
  if (!selected.size) return;
  let x = 0,
    z = 0;
  for (const id of selected) {
    x += current[id * 4];
    z += current[id * 4 + 1];
  }
  camera.target.x = x / selected.size;
  camera.target.z = z / selected.size;
}
function selectedAircraft() {
  return [...selected].filter((id) => {
    const kind = details[id * 5];
    return kind === 20 || kind === 21;
  });
}
function stopSelection() {
  sounds.command("knock", 0.65, 0.78);
  worker.postMessage({ type: "stop", ids: [...selected] });
  setMoveMode(false);
  toast("Selected units halted");
}
function pause() {
  if (peer) return;
  paused = !paused;
  mixer.pause(paused);
  buildingStatus.update(
    buildingState,
    buildingHealth,
    workplaces,
    details,
    paused,
    buildingFlags,
    stock,
  );
  selectionHealth.update(selected, combatState, healing, paused);
  constructionView.update(
    buildingState,
    details,
    buildingFlags,
    paused,
    buildingName,
  );
  worker.postMessage({ type: "pause", paused });
  $("paused-banner").hidden = !paused;
  $("pause").textContent = paused ? "▷" : "Ⅱ";
  $("pause").setAttribute(
    "aria-label",
    paused ? "Resume simulation" : "Pause simulation",
  );
  $("pause").title = paused ? "Resume simulation (P)" : "Pause simulation (P)";
  updateEconomyHUD();
  updateBuildingStats();
}
function reset(
  count = STARTING_WARRIORS,
  layout?: Layout,
  matchRival = false,
  staffed = false,
  rematch = false,
) {
  if (peer && !rematch) return;
  clearMovePreview();
  moveOverlay.reset();
  cancelRally();
  rallies = new Float32Array(0);
  // Reset replaces unit identities, unlike recruitment which only appends them.
  for (const n of unitNodes) n.dispose();
  unitNodes = [];
  clayRigs = [];
  selectedBuilding = null;
  cancelPlacement();
  economy.clear();
  buildingState = new Float32Array(0);
  crossings.length = 0;
  constructionView.update(
    buildingState,
    details,
    buildingFlags,
    false,
    buildingName,
  );
  blocked.set(baseBlocked);
  if (matchRival) toast("Matching rival towns…");
  if (!rematch)
    worker.postMessage({ type: "reset", count, layout, matchRival, staffed });
  paused = false;
  selected.clear();
  groups.clear();
  updateSelection();
  setMoveMode(false);
  $("paused-banner").hidden = true;
  $("pause").textContent = "Ⅱ";
  $("pause").setAttribute("aria-label", "Pause simulation");
  $("pause").title = "Pause simulation (P)";
  camera.target.set(
    peer?.seat
      ? field.rivalX - 8
      : count === STARTING_WARRIORS
        ? homeShift - 2
        : -11,
    0,
    peer?.seat
      ? field.rivalZ + 6
      : count === STARTING_WARRIORS
        ? homeShiftZ + 4
        : 6,
  );
  camera.radius = count === STARTING_WARRIORS ? 61 : 94;
  if (layout?.preset) {
    const view = townView(layout.age, layout.buildings);
    camera.target.set(view.x, 0, view.z);
    camera.radius = view.radius;
  }
  camera.alpha = -Math.PI / 2 + 0.24;
  camera.beta = 0.8;
  targetMarker.setEnabled(false);
  $("benchmark").textContent =
    count === 200 ? "Return to settlement" : "Test 200 units";
  toast(
    count === 200
      ? "200-unit performance test loaded"
      : layout?.preset
        ? towns[layout.age].name + " loaded"
        : "Battlefield reset",
  );
}
let down: {
  x: number;
  y: number;
  button: number;
  alpha: number;
  beta: number;
  rotation: number;
  ground: { x: number; z: number } | null;
} | null = null;
const box = $("selection-box");
function setupCanvas() {
  let dragged = false;
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerleave", () => {
    placementCursor.active = false;
    hoveredBuilding = null;
    hoveredUnits.clear();
    $("resource-hint").hidden = true;
    clearActionCursor();
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!ready) return;
    canvas.focus({ preventScroll: true });
    stopTracking();
    canvas.setPointerCapture(e.pointerId);
    down = {
      x: e.clientX,
      y: e.clientY,
      button: e.button,
      alpha: camera.alpha,
      beta: camera.beta,
      rotation: placementRotation,
      ground: cursorGround(e.clientX, e.clientY),
    };
    if (e.button === 0 && defenseMode() && down.ground) {
      setPlacementPoint(down.ground);
      wallStart = rawPlacementPoint;
      flipBend = false;
      refreshPlacement();
    }
    dragged = false;
    if (e.button === 1) e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (harbor.aiming && !down) {
      harbor.preview(viewGround(e.clientX, e.clientY));
      return;
    }
    placementCursor.x = e.clientX;
    placementCursor.y = e.clientY;
    placementCursor.active = true;
    if (airOrders.aiming && down?.button !== 1) {
      airOrders.aim(cursorGround(e.clientX, e.clientY));
      return;
    }
    if (placementKind !== null) {
      if (down?.button === 1) {
        placementCursor.active = false;
        placementRotation =
          (((down.rotation + (e.clientX - down.x) * 0.008) % (Math.PI * 2)) +
            Math.PI * 2) %
          (Math.PI * 2);
        refreshPlacement();
        return;
      }
      const p = cursorGround(e.clientX, e.clientY);
      if (p) {
        setPlacementPoint(p);
        refreshPlacement();
      }
      return;
    }
    if (!down) showResourceHint(e.clientX, e.clientY);
    if (!down) return;
    const dx = e.clientX - down.x,
      dy = e.clientY - down.y;
    if (Math.hypot(dx, dy) > 5) dragged = true;
    if (
      dragged &&
      down.ground &&
      selected.size &&
      rallyPlacement === null &&
      dropoff < 0 &&
      (down.button === 2 || (down.button === 0 && moveMode))
    ) {
      const tip = cursorGround(e.clientX, e.clientY),
        origin = down.ground;
      if (tip && Math.hypot(tip.x - origin.x, tip.z - origin.z) > 0.3) {
        const angle = Math.atan2(tip.x - origin.x, tip.z - origin.z),
          slots = formationSlots(
            selected.size,
            origin.x,
            origin.z,
            angle,
            formation,
          );
        movePreview = { x: origin.x, z: origin.z, angle, slots };
        moveOverlay.preview(slots, origin, angle, unitSurface);
        $("resource-hint").hidden = true;
      }
      return;
    }
    if (down.button === 1) {
      camera.alpha = down.alpha - dx * 0.006;
      camera.beta = Math.max(0.35, Math.min(1.15, down.beta - dy * 0.004));
    }
    if (down.button === 0 && !moveMode && dragged) {
      box.style.display = "block";
      box.style.left = Math.min(down.x, e.clientX) + "px";
      box.style.top = Math.min(down.y, e.clientY) + "px";
      box.style.width = Math.abs(dx) + "px";
      box.style.height = Math.abs(dy) + "px";
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!down) return;
    const start = down;
    down = null;
    box.style.display = "none";
    if (canvas.hasPointerCapture(e.pointerId))
      canvas.releasePointerCapture(e.pointerId);
    if (start.button === 1) return;
    if (
      !dragged &&
      !paused &&
      placementKind === null &&
      !airOrders.aiming &&
      dropoff < 0 &&
      harbor.click(
        viewGround(e.clientX, e.clientY),
        start.button,
        e.clientX,
        e.clientY,
      )
    )
      return;
    if (dropoff >= 0) {
      const car = dropoff,
        point = cursorGround(e.clientX, e.clientY);
      if (start.button === 0 && point) {
        worker.postMessage({ type: "dropoff", car, x: point.x, z: point.z });
        targetMarker.position.set(
          point.x,
          unitSurface(point.x, point.z) + 0.14,
          point.z,
        );
        markerTime = elapsed;
        targetMarker.setEnabled(true);
      }
      setMoveMode(false);
      updateTransport();
      return;
    }
    if (airOrders.aiming) {
      if (start.button === 2) airOrders.cancel();
      else airOrders.aim(cursorGround(e.clientX, e.clientY), true);
      return;
    }
    if (movePreview) {
      const target = movePreview;
      clearMovePreview();
      moveTo(target.x, target.z, e.shiftKey, target.angle);
      return;
    }
    if (rallyPlacement !== null) {
      if (start.button === 2) {
        cancelRally();
        updateTraining();
        return;
      }
      const p = cursorGround(e.clientX, e.clientY);
      if (p) requestRally(p.x, p.z);
      return;
    }
    if (placementKind !== null) {
      if (start.button === 2) {
        cancelPlacement();
        return;
      }
      const p = cursorGround(e.clientX, e.clientY);
      if (p) {
        setPlacementPoint(p);
        const wall = currentWall(),
          { x, z } = wall?.pieces[0] ?? placementPoint!;
        wallStart = null;
        if (
          wall?.valid ??
          (!siteResources(placementKind, x, z, placementRotation).mineral &&
            validPlacement(placementKind, x, z))
        )
          worker.postMessage({
            type: movingBuilding === null ? "build" : "relocate",
            building: movingBuilding,
            ids: builderIds(),
            kind: placementKind,
            line: wall?.pieces,
            span: placementSpan,
            repeat: !!wall && e.shiftKey,
            rotation: placementRotation,
            x,
            z,
          });
        else
          toast(
            wall
              ? wall.problem
              : siteResources(placementKind, x, z, placementRotation).mineral
                ? "Mine the deposit before building here."
                : placementKind === 3
                  ? "Choose clear banks or increase the bridge span."
                  : "Choose clear land and leave room for the marked unit exit.",
          );
      }
      return;
    }
    if (start.button === 2 || (start.button === 0 && moveMode)) {
      if (start.button === 2 && selectedBuilding) {
        const b = getBuildingInfo(selectedBuilding);
        if (b && canTrain(b.kind)) {
          const p = cursorGround(e.clientX, e.clientY);
          if (p) requestRally(p.x, p.z);
          return;
        }
      }
      if (start.button === 2 && !moveMode) {
        const boarding = canLoad();
        const aircraftOnly =
          selected.size > 0 &&
          [...selected].every((id) => airborne(details[id * 5]));
        const hit = scene.pick(
          e.clientX,
          e.clientY,
          (m) =>
            m.isEnabled() &&
            m.isVisible &&
            (aircraftOnly
              ? m.metadata?.enemyId !== undefined
              : (m.metadata?.unitId !== undefined &&
                  ((boarding && isCarrier(m.metadata.unitId)) ||
                    ([...selected].some((id) => details[id * 5] === 5) &&
                      !selected.has(m.metadata.unitId)))) ||
                m.metadata?.resourceId !== undefined ||
                m.metadata?.buildingId !== undefined ||
                m.metadata?.enemyId !== undefined),
        );
        if (hit?.hit) {
          const data = hit.pickedMesh!.metadata;
          if (data.enemyId !== undefined)
            sounds.command(settlementAge >= 6 ? "click" : "clash", 0.74, 0.94);
          else if (data.unitId !== undefined || data.buildingId !== undefined)
            sounds.command("knock", 0.65, 1.14);
          if (data.unitId !== undefined && boarding && isCarrier(data.unitId)) {
            const car = data.unitId;
            const distance = (i: number) =>
              (current[i * 4] - current[car * 4]) ** 2 +
              (current[i * 4 + 1] - current[car * 4 + 1]) ** 2;
            const ids = [...selected]
              .filter((i) => commandable(i) && infantry(details[i * 5]))
              .sort((a, b) => distance(a) - distance(b));
            worker.postMessage({ type: "board", car, ids });
            selected = new Set([car]);
            setMoveMode(false);
            $("resource-hint").hidden = true;
            updateSelection();
            return;
          }
          if (data.unitId !== undefined) {
            worker.postMessage({
              type: "support",
              ids: [...selected].filter((id) => details[id * 5] === 5),
              target: data.unitId,
            });
            return;
          }
          if (
            data.buildingId !== undefined &&
            freightSite(buildingState[data.buildingId * 4]) &&
            [...selected].some((id) => [6, 13].includes(details[id * 5]))
          ) {
            worker.postMessage({
              type: "support",
              ids: [...selected].filter((id) =>
                [6, 13].includes(details[id * 5]),
              ),
              target: data.buildingId,
              cart: true,
            });
            if (!workerIds().length) return;
          }
          if (data.enemyId !== undefined) {
            worker.postMessage({
              type: "attack",
              snipersOnly:
                settlementAge >= 6 &&
                selected.size > 0 &&
                [...selected].every((id) => details[id * 5] === 4),
              ids: [...selected].filter((id) => fighter(details[id * 5])),
              enemy: data.enemyId,
            });
            return;
          }
          if (data.resourceId !== undefined) {
            const ids = workerIds();
            const blocked = gatherBlock(
              resources[data.resourceId].kind,
              settlementAge,
              remaining[data.resourceId],
            );
            if (!ids.length)
              toast("Only workers can gather. Select workers with F1.");
            else if (blocked) toast(blocked);
            else
              worker.postMessage({
                type: "gather",
                ids,
                node: data.resourceId,
              });
            return;
          }
          if (
            data.buildingId !== undefined &&
            garrisonSite(buildingState[data.buildingId * 4]) &&
            buildingState[data.buildingId * 4 + 3] >= 1 &&
            [...selected].some((id) =>
              canGarrison(details[id * 5], settlementAge),
            )
          ) {
            worker.postMessage({
              type: "garrison",
              building: data.buildingId,
              ids: [...selected].filter(
                (id) =>
                  canGarrison(details[id * 5], settlementAge) &&
                  commandable(id),
              ),
            });
            selectBuilding(`built:${data.buildingId}`);
            return;
          }
          if (
            data.buildingId !== undefined &&
            buildingState[data.buildingId * 4 + 3] >= 1 &&
            buildingHealth[data.buildingId * 2] <
              buildingHealth[data.buildingId * 2 + 1] &&
            repairIds().length
          ) {
            worker.postMessage({
              type: "repair",
              ids: repairIds(),
              building: data.buildingId,
            });
            return;
          }
          if (
            data.buildingId !== undefined &&
            workplace(buildingState[data.buildingId * 4]) &&
            buildingState[data.buildingId * 4 + 3] >= 1 &&
            workerIds().length
          ) {
            worker.postMessage({
              type: "assignWorkplace",
              building: data.buildingId,
              ids: workerIds(),
            });
            selectBuilding(`built:${data.buildingId}`);
            return;
          }
          if (
            data.buildingId !== undefined &&
            buildingState[data.buildingId * 4 + 3] < 1
          ) {
            worker.postMessage({
              type: "assignBuild",
              ids: builderIds(),
              building: data.buildingId,
            });
            return;
          }
        }
      }
      const p = cursorGround(e.clientX, e.clientY);
      if (p) moveTo(p.x, p.z, e.shiftKey);
      else toast("Choose a destination inside the battlefield");
      return;
    }
    if (start.button === 0) {
      // Pick actual unit/building geometry first, so a nearby unit does not steal a roof click.
      if (!dragged) {
        const hit = scene.pick(
          e.clientX,
          e.clientY,
          (m) =>
            m.isEnabled() &&
            m.isVisible &&
            (m.metadata?.buildingKey !== undefined ||
              m.metadata?.unitId !== undefined),
        );
        if (hit?.hit && hit.pickedMesh?.metadata?.buildingKey !== undefined) {
          const key = hit.pickedMesh.metadata.buildingKey;
          const site = getBuildingInfo(key);
          if (e.shiftKey && selectedBuilding && site) {
            if (selectedSites.includes(site.id)) {
              selectedSites = selectedSites.filter((id) => id !== site.id);
              if (selectedBuilding === key)
                selectedBuilding = selectedSites.length
                  ? "built:" + selectedSites[0]
                  : null;
              updateSelection();
            } else selectBuilding(key, [...selectedSites, site.id]);
          } else selectBuilding(key);
          return;
        }
      }
      selectedBuilding = null;
      const hits: number[] = [];
      if (dragged) {
        const minx = Math.min(start.x, e.clientX),
          maxx = Math.max(start.x, e.clientX),
          miny = Math.min(start.y, e.clientY),
          maxy = Math.max(start.y, e.clientY);
        unitNodes.forEach((u, i) => {
          if (!commandable(i)) return;
          const p = project(
            u.position.x,
            u.position.y + (airborne(details[i * 5]) ? 0 : 0.9),
            u.position.z,
          );
          if (p.x >= minx && p.x <= maxx && p.y >= miny && p.y <= maxy)
            hits.push(i);
        });
      } else {
        const unitHit = scene.pick(
          e.clientX,
          e.clientY,
          (m) =>
            m.isEnabled() && m.isVisible && m.metadata?.unitId !== undefined,
        );
        if (unitHit?.hit) {
          hits.push(unitHit.pickedMesh!.metadata.unitId);
        } else {
          let best = -1,
            dist = 28;
          unitNodes.forEach((u, i) => {
            if (!commandable(i)) return;
            const p = project(
              u.position.x,
              u.position.y + (airborne(details[i * 5]) ? 0 : 0.95),
              u.position.z,
            );
            const d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
            if (d < dist) {
              best = i;
              dist = d;
            }
          });
          if (best >= 0) hits.push(best);
        }
      }
      if (!e.shiftKey) selected.clear();
      for (const id of hits) {
        if (e.shiftKey && !dragged && selected.has(id)) selected.delete(id);
        else selected.add(id);
      }
      updateSelection();
    }
  });
  canvas.addEventListener("pointercancel", () => {
    if (wallStart) cancelPlacement();
    down = null;
    clearMovePreview();
    box.style.display = "none";
  });
  canvas.addEventListener("dblclick", (e) => {
    if (!ready || moveMode || placementKind !== null || rallyPlacement !== null)
      return;
    const hit = scene.pick(
      e.clientX,
      e.clientY,
      (m) =>
        m.isEnabled() &&
        m.isVisible &&
        (m.metadata?.unitId !== undefined ||
          m.metadata?.buildingKey !== undefined),
    );
    const id = hit?.pickedMesh?.metadata?.unitId;
    if (id === undefined || !commandable(id)) return;
    const kind = details[id * 5];
    if (!e.shiftKey) selected.clear();
    for (let i = 0; i < current.length / 4; i++)
      if (commandable(i) && details[i * 5] === kind) selected.add(i);
    selectedBuilding = null;
    updateSelection();
    toast(`Selected all ${unitName(kind).toLowerCase()} units`);
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (placementKind !== null) {
        rotatePlacement(e.deltaY * (e.shiftKey ? 0.0005 : 0.003));
        return;
      }
      airEffects.stopFollowing();
      camera.radius = Math.max(
        18,
        Math.min(116, camera.radius * Math.exp(e.deltaY * 0.001)),
      );
    },
    { passive: false },
  );
}
function setupControls() {
  setupCanvas();
  $("restore-view").onclick = () => restoreDisplay("Manual restore");
  window.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    if (
      !ready ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLInputElement
    )
      return;
    if (groups.handle(e, placementKind === 3)) return;
    const k = e.key.toLowerCase();
    if (k === "escape" || k === " ") stopTracking();
    if (k === "escape" && airOrders.aiming) {
      airOrders.cancel();
      return;
    }
    if (
      [
        " ",
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "f1",
        "f2",
      ].includes(k)
    )
      e.preventDefault();
    keys.add(k);
    if (e.repeat) return;
    if (placementKind === 3 && ["[", "]", "0"].includes(k)) {
      resizeSpan(k === "[" ? -1 : k === "]" ? 1 : 0);
      e.preventDefault();
      return;
    }
    if (k === "tab" && defenseMode()) {
      e.preventDefault();
      flipBend = !flipBend;
      refreshPlacement();
      return;
    }
    if (k === "g" && builderIds().length) {
      e.preventDefault();
      setGridPlacement(!gridPlacement);
    }
    if (k === "f2") selectAll();
    if (k === "f1") selectWorkers();
    if (k === "escape") {
      if (dropoff >= 0) {
        setMoveMode(false);
        updateTransport();
        return;
      }
      if (movePreview) {
        down = null;
        clearMovePreview();
        return;
      }
      if (rallyPlacement !== null) {
        cancelRally();
        updateTraining();
        return;
      }
      if (placementKind !== null) {
        down = null;
        cancelPlacement();
        return;
      }
      selected.clear();
      selectedBuilding = null;
      updateSelection();
      setMoveMode(false);
      $("guide").classList.add("hidden");
    }
    if (k === "m" && selected.size) {
      setMoveMode(!moveMode);
      if (moveMode) toast("Click a destination to move without engaging");
    }
    if (k === "x" && selected.size) stopSelection();
    if (k === " ") {
      e.preventDefault();
      focusSelection();
    }
    if (k === "p") pause();
    if (placementKind !== null && (k === "q" || k === "e")) e.preventDefault();
    if (k === "h") $("guide").classList.toggle("hidden");
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => {
    keys.clear();
    down = null;
    clearMovePreview();
    box.style.display = "none";
  });
  document.addEventListener("visibilitychange", () => keys.clear());
  for (const kind of [
    "wood",
    "stone",
    "bronze",
    "iron",
    "coal",
    "sulfur",
    "gunpowder",
    "metal",
    "population",
    "housing",
  ] as const)
    $(kind === "housing" ? "housing-summary" : "info-" + kind).onclick = () =>
      openEconomyInfo(kind);
  $("close-economy-info").onclick = closeEconomyInfo;
  $("dev-all").onclick = () => worker.postMessage({ type: "devGrantAll" });
  $("dev-wood").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 0 });
  $("dev-stone").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 1 });
  $("dev-bronze").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 2 });
  $("dev-iron").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 3 });
  $("dev-coal").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 7 });
  $("dev-sulfur").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 5 });
  $("dev-metal").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 6 });
  $("dev-gunpowder").onclick = () =>
    worker.postMessage({ type: "devGrant", kind: 4 });
  $("tractor-open").onclick = () => {
    selectBuilding("built:" + $("tractor-open").dataset.site);
    focusSelection();
  };
  $("dev-raid").onclick = () => worker.postMessage({ type: "spawnRaid" });
  $("dev-advance").onclick = () => worker.postMessage({ type: "devAdvance" });
  $("advance-age").onclick = () => {
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (b) worker.postMessage({ type: "advanceAge", building: b.id });
  };
  $("dev-staff").onclick = () => worker.postMessage({ type: "devStaffIdle" });
  $("dev-spawn").onclick = () =>
    worker.postMessage({
      type: "devSpawn",
      kind: Number($<HTMLSelectElement>("dev-unit").value),
      x: camera.target.x,
      z: camera.target.z,
    });
  $("select-all").onclick = selectAll;
  $("select-workers").onclick = selectWorkers;
  $("demolish-building").onclick = () => {
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (b && !paused) worker.postMessage({ type: "demolish", building: b.id });
  };
  $("move-building").onclick = () => {
    clearActionCursor();
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (!b || paused || b.clearing) return;
    setMoveMode(false);
    cancelRally();
    movingBuilding = b.id;
    relocationKey = "";
    relocationValid = false;
    placementKind = b.kind;
    manualSpan = b.kind === 3 ? bridgeSpan(b.id) : 0;
    placementRotation = b.rotation;
    setPlacementPoint({ x: b.x, z: b.z });
    placementCursor.active = false;
    refreshPlacement();
    $("placement-banner").classList.remove("hidden");
    canvas.classList.add("moving-cursor");
  };
  $("placement-banner").onclick = (e) => {
    const target = (e.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-span]",
    );
    if (target) resizeSpan(Number(target.dataset.span));
  };
  $("placement-grid").onclick = () => setGridPlacement(true);
  $("placement-free").onclick = () => setGridPlacement(false);
  buildIds.forEach(
    (id, kind) => ($("build-" + id).onclick = () => beginPlacement(kind)),
  );
  for (const [task, id] of [
    "task-build",
    "task-wood",
    "task-stone",
    "task-bronze",
    "task-repair",
    "task-iron",
    "task-sulfur",
    "task-coal",
  ].entries())
    $(id).onclick = () => {
      cancelPlacement();
      worker.postMessage({ type: "nearestTask", ids: workerIds(), task });
    };
  recruits.forEach(
    (r, kind) => ($("train-" + r.id).onclick = () => requestTraining(kind)),
  );
  $("set-rally").onclick = () => {
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (!b) return;
    cancelPlacement();
    rallyPlacement = b.id;
    $("set-rally").setAttribute("aria-pressed", "true");
    canvas.classList.add("moving-cursor");
    updateTraining();
    toast("Click a destination for new recruits. Escape cancels.");
  };
  $("clear-rally").onclick = () => {
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (b) {
      cancelRally();
      worker.postMessage({ type: "clearRally", buildings: rallyProducers() });
    }
  };
  for (const [id, next] of [
    ["dev-match-rival", false],
    ["dev-advance-rival", true],
  ] as const) {
    $(id).onclick = () => {
      toast("Developing rival settlement…");
      worker.postMessage({ type: "devGrowRival", next });
    };
  }
  $("dev-fog").onclick = () => {
    const enabled = !fog.mask;
    worker.postMessage({ type: "fog", enabled });
    const url = new URL(location.href);
    if (enabled) url.searchParams.delete("fog");
    else url.searchParams.set("fog", "off");
    history.replaceState(null, "", url);
  };
  $("dev-raids").onclick = () =>
    worker.postMessage({ type: "raids", enabled: !battle[3] });
  $("dev-enemy").onclick = () =>
    worker.postMessage({
      type: "spawnEnemy",
      kind: Number($<HTMLSelectElement>("dev-enemy-kind").value),
    });
  $("attack-alert").onclick = () => {
    stopTracking();
    camera.target.set(battle[1], 0, battle[2]);
  };
  $("attack-notice").onclick = $("attack-alert").onclick;
  $("cancel-training").onclick = () => {
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (b && canTrain(b.kind))
      worker.postMessage({ type: "cancelTraining", building: b.id });
  };
  $("training-queue").onclick = (event) => {
    const slot = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "button[data-recruit]",
    );
    const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
    if (slot && !slot.disabled && b && !paused)
      worker.postMessage({
        type: "cancelTraining",
        building: b.id,
        recruit: Number(slot.dataset.recruit),
      });
  };
  $("stop").onclick = stopSelection;
  $("return-home").onclick = () => {
    setMoveMode(false);
    sounds.command("click", 0.65, 0.84);
    worker.postMessage({ type: "returnAircraft", ids: selectedAircraft() });
  };
  $("focus").onclick = focusSelection;
  $("worker-stop").onclick = stopSelection;
  $("worker-focus").onclick = $("building-focus").onclick = focusSelection;
  for (const button of Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      "#worker-summary button[id^=cycle-]",
    ),
  ))
    button.onclick = () => cycleWorker(button.id.slice(6));
  $("move-mode").onclick = () => {
    setMoveMode(!moveMode);
    if (moveMode) toast("Click a destination to move without engaging");
  };
  $("pause").onclick = pause;
  $("reset").onclick = () => confirmReset(() => reset());
  const exit = $<HTMLDialogElement>("exit-match");
  let resumeAfterCancel = false;
  $("return-menu").onclick = () => {
    resumeAfterCancel = !peer && !paused;
    if (resumeAfterCancel) pause();
    exit.showModal();
  };
  $("exit-cancel").onclick = () => exit.close();
  exit.onclose = () => {
    if (resumeAfterCancel && paused) pause();
    resumeAfterCancel = false;
  };
  if (!peer) $("exit-confirm").onclick = () => location.replace("./");
  setupLayoutControls(
    () =>
      captureLayout(
        settlementAge,
        buildingState,
        buildingRotations,
        buildingHealth,
        rallies,
        workplaces,
        research[0],
        shipping,
        grid[14],
      ),
    (layout, matchRival, staffed) =>
      reset(STARTING_WARRIORS, layout, matchRival, staffed),
    () => !!battle[3],
    toast,
  );
  $("benchmark").onclick = () =>
    reset(unitNodes.length === 200 ? STARTING_WARRIORS : 200);
  $("help-toggle").onclick = () => $("guide").classList.toggle("hidden");
  $("close-guide").onclick = $("begin").onclick = () =>
    $("guide").classList.add("hidden");
  $<HTMLSelectElement>("formation").onchange = (e) => {
    formation = (e.target as HTMLSelectElement).value;
    $("formation-label").textContent = formation.toUpperCase() + " FORMATION";
  };
  $("map-name").textContent = maps[mapKind].name.toUpperCase();
  $("dev-valley").onclick = () => {
    const wasPaused = paused;
    if (!wasPaused) pause();
    keys.clear();
    chooseMap(mapKind, !!battle[3], () => {
      if (!wasPaused && paused) pause();
      canvas.focus({ preventScroll: true });
    });
  };
  setupMinimapDrag();
  mini.addEventListener("contextmenu", (e) => e.preventDefault());
  mini.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return;
    if (e.button === 2) {
      const target = minimap.target(e.clientX, e.clientY);
      if (!paused && target && !airOrders.aiming && placementKind === null)
        harbor.steer(target);
      return;
    }
    if (e.button !== 0) return;
    const p = minimap.target(e.clientX, e.clientY);
    if (p) {
      stopTracking();
      if (airOrders.aiming) airOrders.aim(p, true);
      camera.target.set(p.x, 0, p.z);
      sounds.command("click", 0.65, 0.84);
    }
  });
}
let miniTime = 0;
let miniAngle = Infinity;
function viewGround(x: number, y: number) {
  // Extend the camera outline beyond the map and clip it at the minimap edge.
  const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera);
  const distance = ray.origin.y / Math.max(0.001, -ray.direction.y);
  return {
    x: ray.origin.x + ray.direction.x * distance,
    z: ray.origin.z + ray.direction.z * distance,
  };
}
// March routes sample the height thousands of times. Collect the few decks
// once per snapshot, including relocated, rotated or freshly completed bridges.
const crossings: {
  x: number;
  z: number;
  angle: number;
  sin: number;
  cos: number;
  span: number;
}[] = [];
function indexCrossings() {
  crossings.length = 0;
  for (let i = 0; i < buildingState.length; i += 4) {
    if (buildingState[i] !== 3 || buildingState[i + 3] < 1) continue;
    const angle = buildingRotations[i / 4] ?? 0;
    crossings.push({
      x: buildingState[i + 1],
      z: buildingState[i + 2],
      angle,
      sin: Math.sin(angle),
      cos: Math.cos(angle),
      span: bridgeSpan(i / 4),
    });
  }
}
function unitSurface(x: number, z: number) {
  for (const b of crossings) {
    const dx = x - b.x,
      dz = z - b.z,
      lz = dx * b.sin + dz * b.cos;
    if (Math.abs(lz) >= 2.75) continue;
    const lx = dx * b.cos - dz * b.sin;
    if (Math.abs(lx) < b.span / 2 + 0.2)
      return bridgeSurface(
        lx,
        lz,
        b.x,
        b.z,
        b.angle,
        settlementAge,
        clayWorld.groundAt,
        b.span,
      );
  }
  return clayWorld.groundAt(x, z);
}
let poseFrame = -1;
const posed = new WeakSet<ClayRig>();
function render() {
  debug.artStats.meshes = scene.meshes.length;
  debug.artStats.vertices = scene.getTotalVertices();
  const totalDrawCalls = (engine as any)._drawCalls?.current ?? 0;
  debug.artStats.drawCalls = totalDrawCalls - previousDrawCalls;
  previousDrawCalls = totalDrawCalls;
  const frameSeconds = engine.getDeltaTime() / 1000;
  // Reuse shadows for an extra frame in the widest view of a large town.
  // Keep the normal refresh rate while zoomed in or placing a building.
  const shadowMap = shadows.getShadowMap();
  const wideView = camera.radius >= 68 && unitNodes.length >= 96;
  const cadence =
    wideView && placementKind === null ? 3 : unitNodes.length >= 96 ? 2 : 1;
  if (shadowMap && shadowMap.refreshRate !== cadence)
    shadowMap.refreshRate = cadence;
  const dt = Math.min(frameSeconds, 0.06);
  elapsed += dt;
  harbor.frame(dt, elapsed);
  if (!paused) artTime += dt;
  animateWorld(artTime);
  if (!peer && ready && frames % 20 === 0) {
    const preferences = clayWorld.roads.routingPreferences();
    if (preferences)
      worker.postMessage({ type: "roadPreferences", preferences }, [
        preferences.buffer,
      ]);
  }
  const speed = camera.radius * 0.53 * dt;
  const forward = new Vector3(
    -Math.cos(camera.alpha),
    0,
    -Math.sin(camera.alpha),
  );
  const right = new Vector3(-Math.sin(camera.alpha), 0, Math.cos(camera.alpha));
  // Keyboard steering takes over while the mouse is parked on an edge.
  const horizontal =
    Number(keys.has("d") || keys.has("arrowright")) -
    Number(keys.has("a") || keys.has("arrowleft"));
  const vertical =
    Number(keys.has("w") || keys.has("arrowup")) -
    Number(keys.has("s") || keys.has("arrowdown"));
  const keyboard = horizontal !== 0 || vertical !== 0;
  if (keyboard) airEffects.stopFollowing();
  const across = keyboard ? horizontal : edgePan.right;
  const ahead = keyboard ? vertical : edgePan.forward;
  if (across || ahead || placementKind !== null || airEffects.following)
    trainCamera.stop();
  else trainCamera.update(camera, railView, coastalLine, tankerReport, dt);
  const dx = right.x * across + forward.x * ahead;
  const dz = right.z * across + forward.z * ahead;
  const length = Math.max(1, Math.hypot(dx, dz));
  camera.target.x = Math.max(
    -HALF_MAP + 8,
    Math.min(HALF_MAP - 8, camera.target.x + (dx / length) * speed),
  );
  camera.target.z = Math.max(
    -HALF_MAP + 8,
    Math.min(HALF_MAP - 8, camera.target.z + (dz / length) * speed),
  );
  if (placementKind !== null) {
    const change =
      (Number(keys.has("e")) - Number(keys.has("q"))) *
      dt *
      (keys.has("shift") ? 0.3 : 1.5);
    if (change) rotatePlacement(change);
    if (placementCursor.active) {
      const p = cursorGround(placementCursor.x, placementCursor.y);
      if (p) setPlacementPoint(p);
    }
    refreshPlacement();
  } else {
    if (keys.has("q")) camera.alpha -= dt * 0.9;
    if (keys.has("e")) camera.alpha += dt * 0.9;
  }
  const pose = Math.floor(artTime * 24);
  const newPose = pose !== poseFrame;
  poseFrame = pose;
  selectionRings.begin(selected.size);
  const blend = Math.min(1, (performance.now() - lastSnapshot) / (1000 / 30));
  for (let i = 0; i < unitNodes.length; i++) {
    const n = unitNodes[i],
      at = i * 4;
    if (!alive(i)) {
      n.setEnabled(false);
      continue;
    }
    const x = previous[at] + (current[at] - previous[at]) * blend,
      z = previous[at + 1] + (current[at + 1] - previous[at + 1]) * blend;
    const walking = current[at + 3] === 1 && !paused;
    const tower = garrison[i * 2 + 1] === 1 ? garrison[i * 2] : -1;
    const px = tower >= 0 ? current[at] : x,
      pz = tower >= 0 ? current[at + 1] : z;
    const plane = details[i * 5] === 20;
    const flying = plane || details[i * 5] === 21;
    const lift = flying ? details[i * 5 + 3] : 0;
    const lastLift =
      flying && previousDetails[i * 5] === details[i * 5]
        ? previousDetails[i * 5 + 3]
        : lift;
    const altitude = lastLift + (lift - lastLift) * blend;
    const py =
      tower >= 0
        ? economy.garrisonHeight(tower)
        : flying
          ? aircraftHeight(x, z, plane, altitude, unitSurface)
          : airborne(details[i * 5])
            ? droneHeight(
                x,
                z,
                enemies,
                combatState[at + 2],
                8,
                0,
                unitSurface,
                enemySite(enemyInfo[combatState[at + 2] * 3]),
              )
            : unitSurface(x, z);
    if (!n.position.equalsToFloats(px, py, pz)) n.position.set(px, py, pz);
    const visible =
      !aboard(i) && (unitNodes.length < 80 || nearView(scene, n.position, 10));
    n.setEnabled(visible);
    if (!visible) {
      posed.delete(clayRigs[i]);
      continue;
    }
    if (n.metadata?.tower !== tower) {
      n.metadata = { tower };
      for (const mesh of n.getChildMeshes())
        mesh.metadata =
          tower >= 0
            ? { buildingId: tower, buildingKey: `built:${tower}` }
            : { unitId: i };
    }
    const delta = Math.atan2(
      Math.sin(current[at + 2] - n.rotation.y),
      Math.cos(current[at + 2] - n.rotation.y),
    );
    if (Math.abs(delta) > 0.0001)
      n.rotation.y += delta * Math.min(1, dt * (plane && !lift ? 30 : 14));
    if (plane && !paused) {
      // Pitch into the climb and bank into the return circuit. Keep the
      // wheels level throughout taxiing and the ground roll.
      const pitch =
        Math.sign(lastLift - lift) * Math.sin(Math.PI * altitude) * 0.27;
      const bank = -Math.max(-0.4, Math.min(0.4, delta * 2)) * altitude;
      n.rotation.x += (pitch - n.rotation.x) * Math.min(1, dt * 15);
      n.rotation.z += (bank - n.rotation.z) * Math.min(1, dt * 10);
    }
    // Clay poses are sampled at 24 Hz, independently of position interpolation.
    if (newPose || !posed.has(clayRigs[i])) {
      posed.add(clayRigs[i]);
      clayUnits.animate(
        clayRigs[i],
        artTime,
        i,
        walking,
        details[i * 5 + 1],
        details[i * 5 + 2],
        details[i * 5 + 3],
        paused,
        wideView,
      );
    }
    if (selected.has(i)) selectionRings.add(details[i * 5], n.position);
  }
  debug.artStats.selectionRings = selectionRings.draw();
  airEffects.render(
    airOrders.point,
    battle,
    paused ? 0 : dt,
    unitSurface,
    rivalStrikeTarget,
  );
  combatView.update(
    enemies,
    enemyInfo,
    sides,
    rival,
    scouting,
    buildingState,
    combatState,
    clayRigs,
    artTime,
    dt,
    paused,
    unitSurface,
    selected,
    garrison,
    transport,
    settlementAge,
    wideView,
    airEffects,
  );
  economy.animate(
    artTime,
    airEffects.opening(battle),
    combatView.enemyAir,
    grid[6] ? Math.min(grid[1], grid[2]) / (60 * grid[6]) : 0,
  );
  if (targetMarker?.isEnabled()) {
    const age = elapsed - markerTime;
    if (age > 1.3) targetMarker.setEnabled(false);
    else {
      const scale = 1 + age * 0.6;
      targetMarker.scaling.setAll(scale);
      targetMarker.visibility = 1 - age / 1.3;
    }
  }
  const exitBuilding = selectedBuilding
    ? getBuildingInfo(selectedBuilding)
    : null;
  if (placementKind === null) {
    economy.highlightBuilding(hoveredBuilding ?? exitBuilding?.id ?? null);
    if (exitBuilding && canTrain(exitBuilding.kind))
      economy.showExit(
        exitBuilding.x,
        exitBuilding.z,
        exitBuilding.rotation,
        exitBuilding.kind,
      );
    else economy.hideExit();
  }
  // Placement owns the preview. Outside placement, pin the selected
  // source until deselection, including a vehicle's home yard.
  const pinned =
    exitBuilding && zones(exitBuilding.kind, settlementAge, research[0]).length
      ? exitBuilding.id
      : null;
  const rangeUnits = unitRanges.show(
    placementKind !== null || pinned !== null ? null : selected,
    hoveredUnits,
    settlementAge,
    unitNodes,
    details,
    transport,
    unitSurface,
    repairPosts,
  );
  const rangeId =
    pinned ??
    (rangeUnits
      ? selectedYard(rangeUnits, details, buildingState)
      : hoveredBuilding);
  const rangeKind =
    placementKind !== null
      ? towerPreview
        ? 5
        : placementKind
      : rangeId != null
        ? buildingState[rangeId * 4]
        : null;
  const rangeSite =
    placementKind !== null
      ? (towerPreview ?? placementPoint)
      : rangeId != null && buildingState[rangeId * 4 + 3] >= 0
        ? {
            x: buildingState[rangeId * 4 + 1],
            z: buildingState[rangeId * 4 + 2],
          }
        : null;
  buildingRange.show(
    rangeSite,
    zones(
      rangeKind,
      settlementAge,
      research[0],
      rangeId != null &&
        placementKind === null &&
        settlementAge >= 6 &&
        rangeKind !== null &&
        garrisonSite(rangeKind)
        ? Array.from({ length: 4 }, (_, j) =>
            towerState[rangeId * 8 + 2 * j + 1] === 1
              ? details[towerState[rangeId * 8 + 2 * j] * 5]
              : -1,
          )
        : undefined,
      rangeId != null && railReport[rangeId * 4] === 18,
    ),
    buildingState,
    buildingRotations,
    unitSurface,
  );
  const shownExit =
    canTrain(placementKind) && placementPoint
      ? exitPoint(
          placementPoint.x,
          placementPoint.z,
          placementRotation,
          placementKind,
        )
      : exitBuilding && canTrain(exitBuilding.kind)
        ? exitPoint(
            exitBuilding.x,
            exitBuilding.z,
            exitBuilding.rotation,
            exitBuilding.kind,
          )
        : null;
  const rallyTarget =
    exitBuilding && rallies[exitBuilding.id * 3] === 1
      ? {
          x: rallies[exitBuilding.id * 3 + 1],
          z: rallies[exitBuilding.id * 3 + 2],
        }
      : null;
  rallyView.update(shownExit, rallyTarget, unitSurface);
  debug.rallyVisible = rallyView.visible();
  debug.exitVisible = !!shownExit;
  scene.render();
  overlayLayout.beginFrame();
  const b = selectedBuilding ? getBuildingInfo(selectedBuilding) : null;
  const labelBottom = buildingStatus.position(
    (id) => economy.healthAnchor(id),
    project,
    overlayLayout,
    b?.id,
  );
  if (b) {
    const p = project(
      b.x,
      economy.healthAnchor(b.id)?.y ?? clayWorld.groundAt(b.x, b.z) + 5,
      b.z,
    );
    const label = $("selected-building-label");
    p.y = Math.min(p.y, labelBottom);
    const studying =
      buildingState[b.id * 4] === 15 &&
      research[1] >= 0 &&
      (!research[2] ||
        details.some(
          (v, i) => i % 5 === 4 && v === b.id && details[i - 4] === 12,
        ));
    overlayLayout.world(label, p, b.progress >= 1 && !studying);
  }
  constructionView.position(project, clayWorld.groundAt, overlayLayout);
  const nextReady =
    settlementAge < AGES.length - 1 &&
    ageHall < 0 &&
    AGES[settlementAge].cost.every((v, i) => stock[i] + 0.001 >= v);
  if (worldBadges.due())
    worldBadges.update(
      clayRigs.map((r, id) => ({
        position:
          r.kind === 15 || r.kind === 21 || (!paused && healing[id] > 0)
            ? combatView.healthAnchor(id)
            : {
                x: r.root.position.x,
                y: r.root.position.y + 2.25,
                z: r.root.position.z,
              },
        task: details[id * 5 + 1],
        healing: !paused && healing[id] > 0,
        worker: r.kind === 1,
        freightName:
          r.kind === 6 || r.kind === 13 ? unitName(r.kind).toLowerCase() : "",
        freeCart:
          (r.kind === 6 || r.kind === 13) &&
          details[id * 5 + 4] < 0 &&
          !details[id * 5 + 2],
        academy: r.kind === 12 ? details[id * 5 + 4] : -1,
        alive: alive(id) && !aboard(id),
        tower: garrison[id * 2 + 1] === 1,
      })),
      transport,
      Array.from({ length: buildingState.length / 4 }, (_, id) => id)
        .filter(
          (id) =>
            (buildingState[id * 4] === 4 || buildingState[id * 4] === 15) &&
            buildingState[id * 4 + 3] >= 1 &&
            buildingHealth[id * 2] > 0,
        )
        .map((id) => ({
          id,
          academy: buildingState[id * 4] === 15,
          point: {
            x: buildingState[id * 4 + 1],
            z: buildingState[id * 4 + 2],
            y: (economy.healthAnchor(id)?.y || 0) + 0.85,
          },
        })),
      research,
      paused,
      nextReady ? AGES[settlementAge + 1].name : null,
      ageHall >= 0
        ? {
            hall: ageHall,
            progress: ageProgress,
            name: AGES[settlementAge + 1].name,
            seconds: AGES[settlementAge].seconds,
            paused,
          }
        : null,
    );
  worldBadges.position(project, overlayLayout);
  frames++;
  fpsTime += frameSeconds;
  if (fpsTime > 0.6) {
    if (
      placementCursor.active &&
      !airOrders.aiming &&
      (hoveredUnits.size ||
        hoveredBuilding !== null ||
        canvas.style.cursor ||
        canvas.matches(".attack-cursor,.enter-cursor,.full-cursor"))
    )
      showResourceHint(placementCursor.x, placementCursor.y);
    updateBuildingStats();
    fps = Math.round(frames / fpsTime);
    $("fps").textContent = String(fps);
    frames = 0;
    fpsTime = 0;
    debug.fps = fps;
    debug.simMs = simMs;
    debug.camera = {
      x: camera.target.x,
      z: camera.target.z,
      radius: camera.radius,
      alpha: camera.alpha,
    };
    debug.units = unitNodes.map((n, i) => {
      const p = project(
        n.position.x,
        n.position.y +
          (airborne(details[i * 5])
            ? 0
            : [2, 8, 9].includes(details[i * 5])
              ? 1.7
              : 0.95),
        n.position.z,
      );
      return {
        x: current[i * 4],
        z: current[i * 4 + 1],
        moving: !!current[i * 4 + 3],
        screenX: p.x,
        screenY: p.y,
        kind: details[i * 5],
        hp: combatState[i * 4],
        angle: current[i * 4 + 2],
        healing: !paused && healing[i] > 0,
        alive: alive(i),
        garrison: garrison[i * 2] ?? -1,
        inTower: garrison[i * 2 + 1] === 1,
        carrier: transport[i * 2] ?? -1,
        aboard: aboard(i),
        unloading: transport[i * 2 + 1] === 2,
        task: details[i * 5 + 1],
        carry: details[i * 5 + 2],
      };
    });
    if (selected.size) {
      const workers = workerIds();
      if (!$("boost-range").hidden && !$("yard-ranges").hidden) {
        const id = selected.values().next().value;
        const post = id === undefined ? undefined : repairPosts[id];
        const mode = id === undefined ? -1 : details[id * 5 + 3];
        const label =
          mode === -2
            ? "18 · Double build speed · Auto-repair stopped"
            : mode >= 0
              ? "18 · Double build speed when stopped"
              : post
                ? "18 · Auto-repair from parking spot"
                : "18 · Auto-repair and double build speed when parked";
        if ($("boost-range").textContent !== label)
          $("boost-range").textContent = label;
        const detached =
          selectedYard(selected, details, buildingState) === null;
        if ($("home-ranges").hidden !== detached)
          $("home-ranges").hidden = detached;
      }
      const moving = [...selected].filter((i) => current[i * 4 + 3]).length;
      $("unit-description").textContent = paused
        ? "Simulation paused"
        : workers.length
          ? workerDescription(workers)
          : moving
            ? `Combat units · ${moving} on the move`
            : [...selected].every((id) => details[id * 5] === 2)
              ? unitGroup(2, settlementAge, research[0]).replace(
                  /^./,
                  (letter) => letter.toUpperCase(),
                ) +
                " · Speed " +
                (knows(research[0], 18) ? "9.2" : "8")
              : [...selected].some((id) => details[id * 5] === 2)
                ? "Mixed formation · Standing by"
                : "Combat units · Standing by";
      if ([...selected].some((id) => details[id * 5 + 1] === 7))
        $("unit-description").textContent = [...selected].every((i) =>
          airborne(details[i * 5]),
        )
          ? [...selected].some((i) => details[i * 5] === 20)
            ? "Strike run · Right-click terrain to withdraw"
            : "Single-use attack · Right-click terrain to withdraw"
          : "Engaging raider";
      if (selected.size === 1) {
        const id = [...selected][0];
        const hint = specialistInfo(
          details[id * 5],
          details[id * 5 + 1],
          details[id * 5 + 2],
          details[id * 5 + 4],
          settlementAge,
          research[0],
          research[1],
        );
        if (
          hint &&
          !paused &&
          (details[id * 5 + 1] !== 7 ||
            (details[id * 5] === 4 && settlementAge >= 6))
        )
          $("unit-description").textContent = hint;
        if ([7, 9, 11].includes(details[id * 5]) && details[id * 5 + 1] === 7)
          $("unit-description").textContent = "Attacking an enemy building";
        if (details[id * 5] === 3)
          $("unit-description").textContent +=
            ` · Range ${rangedReach(settlementAge)}`;
      }
    }
    selectionHealth.update(selected, combatState, healing, paused);
    debug.stock = [...stock];
    debug.resources = resources.map((r, id) => {
      const p = project(
        r.x,
        height(r.x, r.z) + (r.kind === "tree" ? 3 : r.radius * 0.7),
        r.z,
      );
      return {
        id,
        kind: r.kind,
        x: r.x,
        z: r.z,
        remaining: remaining[id],
        capacity: RESOURCE_CAPACITY[r.kind],
        growth: growth[id],
        stage: resourceStage(id, remaining[id], growth[id]),
        screenX: p.x,
        screenY: p.y,
      };
    });
    debug.buildings = Array.from(
      { length: buildingState.length / 4 },
      (_, id) => ({
        id,
        kind: buildingState[id * 4],
        x: buildingState[id * 4 + 1],
        z: buildingState[id * 4 + 2],
        progress: buildingState[id * 4 + 3],
        rotation: buildingRotations[id] ?? 0,
        starting: (buildingFlags[id] & 1) !== 0,
        exit:
          buildingState[id * 4] === 1 || buildingState[id * 4] === 2
            ? exitPoint(
                buildingState[id * 4 + 1],
                buildingState[id * 4 + 2],
                buildingRotations[id] ?? 0,
              )
            : null,
      }),
    ).filter((b) => b.progress >= 0);
    const buildingKeys = debug.buildings.map((b) => `built:${b.id}`);
    debug.selectableBuildings = buildingKeys.map((key) => {
      const b = getBuildingInfo(key)!;
      const p = project(
        b.x,
        b.kind === 3
          ? unitSurface(b.x, b.z)
          : clayWorld.groundAt(b.x, b.z) +
              (garrisonSite(b.kind)
                ? 4.01
                : b.kind === 2 || b.kind === 8
                  ? 0.12
                  : 2.5),
        b.z,
      );
      return { key, name: b.name, x: b.x, z: b.z, screenX: p.x, screenY: p.y };
    });
  }
  miniTime += dt;
  if (
    (miniTime > (minimap.alerting ? 0.05 : 0.12) ||
      camera.alpha !== miniAngle) &&
    ready
  ) {
    miniAngle = camera.alpha;
    minimap.draw(camera.alpha, {
      navy: harbor.state,
      fog: fog.mask,
      remembered: scouting.remembered,
      sides,
      enemyInfo,
      growth,
      remaining,
      enemies,
      current,
      combatState,
      selected,
      buildingState,
      buildingRotations,
      bridgeSpan,
      rival,
      canvas,
      viewGround,
    });
    miniTime = 0;
  }
}
