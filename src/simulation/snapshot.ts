import { rivalTrains } from "./rival-trains";
import { projects } from "../game/technologies";
import { BUILDINGS, WORKPLACE_SIZE } from "../game/buildings";
import { TOWN_HEADER, TASK_STRIDE } from "../game/rival";
import { field } from "../world/river";
import { resources } from "../world/world";
import { GRID_SIZE, cellIndex } from "../world/map-size";
import type { API } from "./api";
let sentPowerTable = false;
// Keep only the last observation of a resource. Distant harvesting must
// not update the minimap or the totals in the player's economy panel.
const lastAmount = new Float32Array(resources.length);
const lastGrowth = new Float32Array(resources.length);
const resourceCells = resources.map((r) => cellIndex(r.x, r.z));

// Copy WASM memory before transferring buffers; never detach the WASM heap.
export function sendSnapshot(
  api: API,
  tick: number,
  paused: boolean,
  fog: boolean,
  forceRoutes = false,
) {
  const n = api.unit_count();
  const length = api.navy_count();
  const navy = new Float32Array(
    api.memory.buffer,
    api.navy_ptr(),
    length,
  ).slice();
  // Host ID and transport state per unit, separate from tower slots.
  const transport = new Int32Array(
    api.memory.buffer,
    api.transport_ptr(),
    n * 2,
  ).slice();
  const garrison = new Float32Array(
    api.memory.buffer,
    api.garrison_ptr(),
    n * 2,
  ).slice();
  const rival = new Float32Array(
    api.memory.buffer,
    api.enemy_town_ptr(),
    TOWN_HEADER + TASK_STRIDE * api.enemy_count() + 1,
  ).slice();
  const sides = new Uint8Array(
    api.memory.buffer,
    api.rival_sides_ptr(),
    api.enemy_count(),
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
    21, // five battle values plus two eight-value map effects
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
  // Only detached vehicles on a call need a second position for their range.
  const repairPosts: Record<number, { x: number; z: number }> = {};
  for (let id = 0; id < n; id++) {
    if (details[id * 5] !== 14 || details[id * 5 + 3] !== -1) continue;
    const x = api.repair_post(id, 0);
    if (Number.isFinite(x)) repairPosts[id] = { x, z: api.repair_post(id, 1) };
  }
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
  const treeCells = new Uint8Array(
    api.memory.buffer,
    api.tree_cells_ptr(),
    GRID_SIZE * GRID_SIZE,
  ).slice();
  const navigation = new Uint8Array(
    api.memory.buffer,
    api.navigation_ptr(),
    GRID_SIZE * GRID_SIZE,
  ).slice();
  // Cargo type (0 timber, 4 mixed ore), then three pairs of worker ID and progress.
  const workplaces = new Float32Array(
    api.memory.buffer,
    api.workplaces_ptr(),
    api.building_count() * WORKPLACE_SIZE,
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
  // One parallel row per train. Keep the existing pose stride intact.
  const tankers = new Float32Array(
    api.memory.buffer,
    api.rail_tankers_ptr(),
    api.rail_len(),
  ).slice();
  const railReport = new Float32Array(
    api.memory.buffer,
    api.rail_report_ptr(),
    api.rail_report_len(),
  ).slice();
  const vision = new Uint8Array(
    api.memory.buffer,
    api.vision_ptr(),
    GRID_SIZE * GRID_SIZE,
  ).slice();
  for (let id = 0; id < remaining.length; id++) {
    const sight = vision[resourceCells[id]];
    if (sight === 2) {
      lastAmount[id] = remaining[id];
      lastGrowth[id] = growth[id];
    } else if (fog) {
      remaining[id] = sight === 0 ? 0 : lastAmount[id];
      growth[id] = sight === 0 ? -1 : lastGrowth[id];
    }
  }
  for (let i = 0; i < enemies.length; i += 8) {
    if (
      enemies[i + 3] < 0 ||
      (fog && vision[cellIndex(enemies[i], enemies[i + 1])] !== 2)
    ) {
      // Preserve IDs and distinguish leaving sight from a death.
      enemies.fill(0, i, i + 8);
      enemies[i + 3] = -1;
    }
  }
  // One shared table from the game rules covers both placement and inspection.
  const powerTable =
    sentPowerTable && tick !== 0
      ? undefined
      : BUILDINGS.map((_, kind) => api.grid_demand(kind));
  sentPowerTable = true;
  postMessage(
    {
      powerTable,
      navy,
      fog,
      vision,
      type: "state",
      tankers,
      railReport,
      rail: new Float32Array(
        api.memory.buffer,
        api.rail_ptr(),
        api.rail_len(),
      ).slice(),
      rallies,
      combat,
      towers,
      garrison,
      transport,
      rivalTrains: field.rivals.map((_, team) =>
        rivalTrains(api, team, fog, vision),
      ),
      rivalAges: field.rivals.map((_, i) => api.rival_status(i)),
      sides,
      enemyInfo,
      rival,
      healing,
      routes,
      enemies,
      health,
      battle,
      rivalStrikeTarget: api.rival_strike_target(),
      state,
      details,
      repairPosts,
      remaining,
      growth,
      navigation,
      treeCells,
      training,
      workplaces,
      trainingIds,
      buildings,
      rotations,
      buildingFlags,
      shipping:
        api.age() >= 5
          ? Array.from({ length: 17 }, (_, i) => api.freight_info(i))
          : [],
      energy:
        api.age() >= 5
          ? Array.from({ length: 24 }, (_, i) => api.grid_info(i))
          : [],
      stock: [
        api.stock(0),
        api.stock(1),
        api.stock(2),
        api.stock(3),
        ...(api.age() >= 4
          ? [
              api.stock(4),
              api.stock(5),
              api.stock(6),
              ...(api.age() >= 5 ? [api.stock(7)] : []),
            ]
          : []),
      ],
      age: api.age(),
      recovery: api.recovery_state(),
      unlocks: [api.unlocks() >>> 0, api.unlock_word(1) >>> 0],
      research:
        api.age() >= 1
          ? Array.from({ length: projects.length + 3 }, (_, i) =>
              api.research_info(i),
            )
          : [],
      researchQueue:
        api.age() >= 1
          ? Array.from(
              { length: api.research_info(projects.length + 3) },
              (_, i) => api.research_info(projects.length + 4 + i),
            )
          : [],
      sawyers: Array.from({ length: buildings.length / 4 }, (_, i) =>
        buildings[i * 4] === 7 || buildings[i * 4] === 14 ? api.sawyers(i) : 0,
      ),
      freight: Array.from({ length: buildings.length / 4 }, (_, i) =>
        [7, 8, 23].includes(buildings[i * 4]) ? api.buffered_loads(i) : 0,
      ),
      ageProgress: api.age_progress(),
      ageHall: api.age_hall(),
      tick,
    },
    [
      vision.buffer,
      tankers.buffer,
      railReport.buffer,
      state.buffer,
      rallies.buffer,
      combat.buffer,
      towers.buffer,
      garrison.buffer,
      transport.buffer,
      navy.buffer,
      sides.buffer,
      enemyInfo.buffer,
      rival.buffer,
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
      treeCells.buffer,
      training.buffer,
      workplaces.buffer,
      trainingIds.buffer,
    ],
  );
}
