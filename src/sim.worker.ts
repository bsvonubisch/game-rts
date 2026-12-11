import {
  terrainBlocked,
  riverX,
  STARTING_WARRIORS,
  startingBuildings,
  spawnPositions,
  resources,
  workerPositions,
  RESOURCE_CAPACITY,
  resourceKind,
} from "./world";
type API = {
  memory: WebAssembly.Memory;
  age: () => number;
  age_progress: () => number;
  age_hall: () => number;
  advance_age: (building: number) => number;
  dev_advance: () => number;
  dev_grant: (kind: number, amount: number) => number;
  dev_spawn: (kind: number, x: number, z: number) => number;
  init: () => void;
  road_preferences_ptr: () => number;
  add_terrain_bridge: (
    x: number,
    z: number,
    angle: number,
    width: number,
  ) => number;
  set_blocked: (x: number, z: number, v: number) => void;
  spawn: (x: number, z: number) => number;
  can_place: (kind: number, x: number, z: number) => number;
  work_nearest: (id: number, task: number) => number;
  assign_repair: (id: number, building: number) => number;
  set_rally: (building: number, x: number, z: number) => number;
  clear_rally: (building: number) => number;
  rally_ptr: () => number;
  spawn_kind: (kind: number, x: number, z: number) => number;
  unit_combat_ptr: () => number;
  healing_ptr: () => number;
  towers_ptr: () => number;
  garrison_ptr: () => number;
  garrison_unit: (id: number, building: number) => number;
  ungarrison: (building: number, unit: number) => number;
  enemy_info_ptr: () => number;
  spawn_enemy_kind: (kind: number, x: number, z: number) => number;
  refresh_routes: () => number;
  routes_ptr: () => number;
  move_unit_facing: (
    id: number,
    x: number,
    z: number,
    append: number,
    angle: number,
  ) => number;
  enemies_ptr: () => number;
  enemy_count: () => number;
  building_health_ptr: () => number;
  battle_ptr: () => number;
  enable_raids: (enabled: number) => void;
  spawn_raid: () => number;
  raid_wave: () => number;
  spawn_enemy: (x: number, z: number) => number;
  attack_enemy: (id: number, enemy: number) => number;
  move_unit: (id: number, x: number, z: number, append: number) => number;
  stop_unit: (id: number) => void;
  step: (dt: number) => void;
  state_ptr: () => number;
  unit_count: () => number;
  spawn_worker: (x: number, z: number) => number;
  add_resource: (
    kind: number,
    x: number,
    z: number,
    radius: number,
    amount: number,
  ) => number;
  gather: (id: number, node: number) => number;
  build_rotated: (
    id: number,
    kind: number,
    x: number,
    z: number,
    rotation: number,
  ) => number;
  rotations_ptr: () => number;
  building_flags_ptr: () => number;
  add_starting_building: (
    kind: number,
    x: number,
    z: number,
    rotation: number,
  ) => number;
  demolish: (building: number) => number;
  assign_build: (id: number, building: number) => number;
  stock: (kind: number) => number;
  details_ptr: () => number;
  resources_ptr: () => number;
  buildings_ptr: () => number;
  resource_count: () => number;
  building_count: () => number;
  growth_ptr: () => number;
  navigation_ptr: () => number;
  training_ptr: () => number;
  training_ids_ptr: () => number;
  cancel_recruit: (building: number, recruit: number) => number;
  train: (building: number, kind: number) => number;
  cancel_training: (building: number) => number;
};
let api: API;
let paused = false;
let tick = 0;
function snapshot(forceRoutes = false) {
  const n = api.unit_count();
  const garrison = new Float32Array(
    api.memory.buffer,
    api.garrison_ptr(),
    n * 2,
  ).slice();
  const enemyInfo = new Float32Array(
    api.memory.buffer,
    api.enemy_info_ptr(),
    api.enemy_count() * 3,
  ).slice();
  const towers = new Float32Array(
    api.memory.buffer,
    api.towers_ptr(),
    api.building_count() * 8,
  ).slice();
  const healing = new Uint8Array(
    api.memory.buffer,
    api.healing_ptr(),
    n,
  ).slice();
  let routes: Float32Array | undefined;
  if (forceRoutes || paused || tick % 6 === 0) {
    const count = api.refresh_routes();
    routes = new Float32Array(
      api.memory.buffer,
      api.routes_ptr(),
      count,
    ).slice();
  }
  const rallies = new Float32Array(
    api.memory.buffer,
    api.rally_ptr(),
    api.building_count() * 3,
  ).slice();
  const combat = new Float32Array(
    api.memory.buffer,
    api.unit_combat_ptr(),
    n * 4,
  ).slice();
  const enemies = new Float32Array(
    api.memory.buffer,
    api.enemies_ptr(),
    api.enemy_count() * 8,
  ).slice();
  const health = new Float32Array(
    api.memory.buffer,
    api.building_health_ptr(),
    api.building_count() * 2,
  ).slice();
  const battle = new Float32Array(
    api.memory.buffer,
    api.battle_ptr(),
    5,
  ).slice();
  const state = new Float32Array(
    api.memory.buffer,
    api.state_ptr(),
    n * 4,
  ).slice();
  const details = new Float32Array(
    api.memory.buffer,
    api.details_ptr(),
    n * 5,
  ).slice();
  const remaining = new Float32Array(
    api.memory.buffer,
    api.resources_ptr(),
    api.resource_count(),
  ).slice();
  const buildings = new Float32Array(
    api.memory.buffer,
    api.buildings_ptr(),
    api.building_count() * 4,
  ).slice();
  const rotations = new Float32Array(
    api.memory.buffer,
    api.rotations_ptr(),
    api.building_count(),
  ).slice();
  const buildingFlags = new Uint8Array(
    api.memory.buffer,
    api.building_flags_ptr(),
    api.building_count(),
  ).slice();
  const growth = new Float32Array(
    api.memory.buffer,
    api.growth_ptr(),
    api.resource_count(),
  ).slice();
  const navigation = new Uint8Array(
    api.memory.buffer,
    api.navigation_ptr(),
    56 * 56,
  ).slice();
  const training = new Float32Array(
    api.memory.buffer,
    api.training_ptr(),
    api.building_count() * 7,
  ).slice();
  const trainingIds = new Uint32Array(
    api.memory.buffer,
    api.training_ids_ptr(),
    api.building_count() * 5,
  ).slice();
  postMessage(
    {
      type: "state",
      rallies,
      combat,
      towers,
      garrison,
      enemyInfo,
      healing,
      routes,
      enemies,
      health,
      battle,
      state,
      details,
      remaining,
      growth,
      navigation,
      training,
      trainingIds,
      buildings,
      rotations,
      buildingFlags,
      stock: [api.stock(0), api.stock(1), api.stock(2), api.stock(3)],
      age: api.age(),
      ageProgress: api.age_progress(),
      ageHall: api.age_hall(),
      tick,
    },
    [
      state.buffer,
      rallies.buffer,
      combat.buffer,
      towers.buffer,
      garrison.buffer,
      enemyInfo.buffer,
      healing.buffer,
      ...(routes ? [routes.buffer] : []),
      enemies.buffer,
      health.buffer,
      battle.buffer,
      details.buffer,
      remaining.buffer,
      buildings.buffer,
      rotations.buffer,
      buildingFlags.buffer,
      growth.buffer,
      navigation.buffer,
      training.buffer,
      trainingIds.buffer,
    ],
  );
}
function reset(count: number) {
  api.init();
  for (let z = 0; z < 56; z++)
    for (let x = 0; x < 56; x++)
      if (terrainBlocked[z * 56 + x]) api.set_blocked(x, z, 1);
  api.add_terrain_bridge(riverX(13), 13, 0, 2.57 * 1.25);
  for (const r of resources)
    api.add_resource(
      resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      RESOURCE_CAPACITY[r.kind],
    );
  for (const b of startingBuildings)
    api.add_starting_building(b.kind, b.x, b.z, b.rotation);
  const positions = spawnPositions(count);
  for (const [i, p] of positions.entries())
    api.spawn_kind(
      count === STARTING_WARRIORS ? [0, 0, 3, 3, 2][i] : 0,
      p.x,
      p.z,
    );
  // The army benchmark gets actual completed houses too; it never creates an unhoused army.
  if (count !== STARTING_WARRIORS) {
    let capacity = 8;
    for (let z = 49; z >= -49 && capacity < count; z -= 8)
      for (let x = 49; x >= -49 && capacity < count; x -= 8) {
        if (
          positions.some(
            (p) => Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 5,
          ) ||
          !api.can_place(0, x, z)
        )
          continue;
        if (api.add_starting_building(0, x, z, 0) >= 0) capacity += 8;
      }
  }
  if (count === STARTING_WARRIORS)
    for (const p of workerPositions) api.spawn_worker(p.x, p.z);
  api.enable_raids(
    Number(
      count === STARTING_WARRIORS &&
        new URL(self.location.href).searchParams.get("raids") !== "off",
    ),
  );
  tick = 0;
  api.step(0);
  snapshot();
}
onmessage = (e: MessageEvent) => {
  if (!api) return;
  const m = e.data;
  if (m.type === "raids") {
    api.enable_raids(Number(m.enabled));
    api.step(0);
    snapshot();
  }
  if (m.type === "spawnRaid") {
    const count = api.spawn_raid();
    api.step(0);
    snapshot();
    postMessage({
      type: "devResult",
      message: count
        ? `Raid ${api.raid_wave()}: ${count} attackers`
        : "Six attackers are already active.",
    });
  }
  if (m.type === "spawnEnemy") {
    api.spawn_enemy_kind(m.kind ?? 0, 43, 13);
    api.step(0);
    snapshot();
  }
  if (m.type === "garrison") {
    let accepted = 0;
    for (const id of m.ids)
      accepted += Number(api.garrison_unit(id, m.building) > 0);
    api.step(0);
    snapshot(true);
    postMessage({
      type: "devResult",
      message: accepted
        ? `${accepted} archers heading to the tower. Empty slots are reserved while they approach.`
        : "Choose a completed, reachable tower with an empty slot and ground archers selected.",
    });
  }
  if (m.type === "ungarrison") {
    const count = api.ungarrison(m.building, m.unit ?? 0xffffffff);
    api.step(0);
    snapshot(true);
    postMessage({
      type: "devResult",
      message: count
        ? `${count} archers released from the tower.`
        : "No archers could leave the tower.",
    });
  }
  if (m.type === "attack") {
    for (const id of m.ids) api.attack_enemy(id, m.enemy);
    api.step(0);
    snapshot();
  }
  if (m.type === "nearestTask") {
    let accepted = 0;
    for (const id of m.ids)
      accepted += Number(api.work_nearest(id, m.task) > 0);
    api.step(0);
    snapshot();
    postMessage({
      type: "devResult",
      message: accepted
        ? `${accepted} workers assigned to nearest ${["construction", "wood", "stone", "bronze", "repair", "iron"][m.task]}`
        : (m.task === 3 && api.age() === 0) || (m.task === 5 && api.age() < 2)
          ? m.task === 5
            ? "Iron mining requires the Iron Age."
            : "Bronze mining requires the Bronze Age."
          : m.task === 4
            ? "No reachable damaged buildings to repair."
            : "No reachable work of this type.",
    });
  }
  if (m.type === "repair") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.assign_repair(id, m.building);
    api.step(0);
    snapshot();
    postMessage({
      type: "devResult",
      message: accepted
        ? `${accepted} workers assigned to repair`
        : "Choose a damaged, completed building that workers can reach.",
    });
  }
  if (m.type === "setRally" || m.type === "clearRally") {
    const accepted =
      m.type === "setRally"
        ? api.set_rally(m.building, m.x, m.z)
        : api.clear_rally(m.building);
    api.step(0);
    snapshot();
    postMessage({
      type: "rallyResult",
      accepted,
      clear: m.type === "clearRally",
    });
  }
  if (m.type === "train" || m.type === "cancelTraining") {
    const result = paused
      ? -6
      : m.type === "train"
        ? api.train(m.building, m.kind)
        : m.recruit !== undefined
          ? api.cancel_recruit(m.building, m.recruit)
          : api.cancel_training(m.building);
    api.step(0);
    snapshot();
    postMessage({
      type: "trainingResult",
      result,
      cancel: m.type === "cancelTraining",
    });
  }
  if (
    m.type === "roadPreferences" &&
    m.preferences instanceof Uint8Array &&
    m.preferences.length === 56 * 56
  )
    new Uint8Array(api.memory.buffer, api.road_preferences_ptr(), 56 * 56).set(
      m.preferences,
    );
  if (m.type === "advanceAge" || m.type === "devAdvance") {
    const result =
      m.type === "devAdvance"
        ? api.dev_advance()
        : paused
          ? -6
          : api.advance_age(m.building);
    api.step(0);
    snapshot();
    postMessage({ type: "ageResult", result, dev: m.type === "devAdvance" });
  }
  if (m.type === "devGrant") {
    const result = api.dev_grant(m.kind, 500);
    api.step(0);
    snapshot();
    postMessage({
      type: "devResult",
      message: result
        ? "Added 500 " + ["wood", "stone", "bronze", "iron"][m.kind]
        : "Resource grant failed",
    });
  }
  if (m.type === "devSpawn") {
    const id = api.dev_spawn(m.kind, m.x, m.z);
    api.step(0);
    snapshot();
    postMessage({
      type: "devResult",
      message:
        id >= 0
          ? "Spawned " +
            [
              "warrior",
              "worker",
              "horse rider",
              api.age() ? "crossbow unit" : "archer",
            ][m.kind]
          : id === -2
            ? "No housing available. Complete another house first."
            : "No room to spawn, or unit limit reached",
    });
  }
  if (m.type === "demolish") {
    const result = paused ? 0 : api.demolish(m.building);
    api.step(0);
    snapshot();
    postMessage({ type: "demolished", result });
  }
  if (m.type === "move") {
    let accepted = 0;
    for (const order of m.orders)
      accepted +=
        typeof m.facing === "number"
          ? api.move_unit_facing(
              order.id,
              order.x,
              order.z,
              m.append ? 1 : 0,
              m.facing,
            )
          : api.move_unit(order.id, order.x, order.z, m.append ? 1 : 0);
    api.step(0);
    snapshot(true);
    postMessage({ type: "orders", accepted, total: m.orders.length });
  }
  if (m.type === "stop") {
    for (const id of m.ids) api.stop_unit(id);
    api.step(0);
    snapshot(true);
  }
  if (m.type === "gather") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.gather(id, m.node);
    postMessage({ type: "gathered", accepted, total: m.ids.length });
  }
  if (m.type === "build") {
    if (paused) {
      postMessage({ type: "built", id: -7 });
      return;
    }
    const id = api.build_rotated(
      m.ids[0] ?? -1,
      m.kind,
      m.x,
      m.z,
      m.rotation ?? 0,
    );
    if (id >= 0) for (const unit of m.ids.slice(1)) api.assign_build(unit, id);
    api.step(0);
    snapshot();
    postMessage({ type: "built", id });
  }
  if (m.type === "assignBuild") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.assign_build(id, m.building);
    postMessage({ type: "builders", accepted });
  }
  if (m.type === "reset") {
    paused = false;
    reset(m.count);
  }
  if (m.type === "pause") paused = m.paused;
};
try {
  const response = await fetch("./simulation.wasm");
  if (!response.ok) throw new Error("Simulation could not be loaded");
  const result = await WebAssembly.instantiate(await response.arrayBuffer());
  api = result.instance.exports as unknown as API;
  reset(STARTING_WARRIORS);
  postMessage({ type: "ready" });
  setInterval(() => {
    if (!paused) {
      const start = performance.now();
      api.step(1 / 30);
      tick++;
      snapshot();
      if (tick % 30 === 0)
        postMessage({ type: "timing", ms: performance.now() - start });
    }
  }, 1000 / 30);
} catch (error) {
  postMessage({ type: "error", message: String(error) });
}
