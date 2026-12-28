/** Exported Rust/WASM interface. Keep signatures aligned with simulation/*.rs. */
export type API = {
  memory: WebAssembly.Memory;
  shore_count(): number;
  shore_ptr(): number;
  navy_count(): number;
  navy_ptr(): number;
  navy_order(action: number, id: number, x: number, z: number): number;
  duel_switch(): void;
  duel_start(): void;
  duel_sites(): void;
  duel_step(tick: number): number;
  duel_hash(): number;
  set_fog: (value: number) => void;
  vision_ptr: () => number;
  freight_info: (field: number) => number;
  freight_order: (
    site: number,
    from: number,
    to: number,
    reserve: number,
    mode: number,
  ) => number;
  rail_tankers_ptr: () => number;
  rail_report_len: () => number;
  rail_report_ptr: () => number;
  rail_ptr: () => number;
  rival_rail_len: (team: number) => number;
  rival_rail_ptr: (team: number, tanker: number) => number;
  rail_len: () => number;
  age: () => number;
  recovery_state: () => number;
  unlocks: () => number;
  unlock_word: (word: number) => number;
  buffered_loads: (building: number) => number;
  assign_support: (unit: number, target: number) => number;
  age_progress: () => number;
  age_hall: () => number;
  advance_age: (building: number) => number;
  dev_advance: () => number;
  dev_prepare_town: () => void;
  dev_rail_army: () => number;
  dev_staff_layout: (townPreset: number) => number;
  dev_match_layout: (x: number, z: number) => number;
  add_rival: (x: number, z: number) => number;
  rival_status: (team: number) => number;
  rival_sides_ptr: () => number;
  dev_grow_rival: (next: number, matchCrews?: number) => number;
  dev_grant_all: () => void;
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
  set_raid_seed: (seed: number) => void;
  set_rival_start: (x: number, z: number) => void;
  add_front: (z: number, exitX: number, exitZ: number) => void;
  add_ford: (west: number, z: number) => void;
  set_blocked: (x: number, z: number, v: number) => void;
  spawn: (x: number, z: number) => number;
  can_place: (kind: number, x: number, z: number) => number;
  can_relocate: (
    building: number,
    x: number,
    z: number,
    rotation: number,
    span?: number,
  ) => number;
  relocate_building: (
    building: number,
    x: number,
    z: number,
    rotation: number,
    span?: number,
  ) => number;
  work_nearest: (id: number, task: number) => number;
  assign_repair: (id: number, building: number) => number;
  launch: (id: number, x: number, z: number) => number;
  set_rally: (building: number, x: number, z: number) => number;
  clear_rally: (building: number) => number;
  rally_ptr: () => number;
  spawn_kind: (kind: number, x: number, z: number) => number;
  unit_combat_ptr: () => number;
  healing_ptr: () => number;
  towers_ptr: () => number;
  transport_ptr: () => number;
  board_unit: (id: number, car: number) => number;
  unload_unit: (car: number, id: number) => number;
  unload_at: (car: number, x: number, z: number) => number;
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
    flags: number,
    angle: number,
  ) => number;
  enemies_ptr: () => number;
  enemy_count: () => number;
  building_health_ptr: () => number;
  battle_ptr: () => number;
  rival_strike_target: () => number;
  enemy_town_ptr: () => number;
  enable_raids: (enabled: number) => void;
  spawn_raid: () => number;
  raid_wave: () => number;
  spawn_enemy: (x: number, z: number) => number;
  attack_enemy: (id: number, enemy: number) => number;
  move_unit: (id: number, x: number, z: number, flags: number) => number;
  stop_unit: (id: number) => void;
  return_aircraft: (id: number) => number;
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
  start_line: () => void;
  line_piece: (
    kind: number,
    x: number,
    z: number,
    angle: number,
    replace: number,
  ) => void;
  build_line: (id: number) => number;
  build_rotated: (
    id: number,
    kind: number,
    x: number,
    z: number,
    rotation: number,
    span?: number,
  ) => number;
  rotations_ptr: () => number;
  restore_building: (
    kind: number,
    x: number,
    z: number,
    rotation: number,
    progress: number,
    health: number,
    span?: number,
  ) => number;
  building_flags_ptr: () => number;
  add_starting_building: (
    kind: number,
    x: number,
    z: number,
    rotation: number,
    span?: number,
  ) => number;
  demolish: (building: number) => number;
  assign_build: (id: number, building: number) => number;
  grid_policy: (mode: number) => number;
  grid_demand: (kind: number) => number;
  grid_info: (field: number) => number;
  stock: (kind: number) => number;
  details_ptr: () => number;
  repair_post: (id: number, axis: number) => number;
  resources_ptr: () => number;
  buildings_ptr: () => number;
  resource_count: () => number;
  building_count: () => number;
  growth_ptr: () => number;
  tree_cells_ptr: () => number;
  navigation_ptr: () => number;
  training_ptr: () => number;
  research_info: (i: number) => number;
  restore_technologies: (mask: number) => number;
  edit_research: (site: number, index: number, action: number) => number;
  select_research: (site: number, index: number) => number;
  upgrade_mine: (site: number) => number;
  restore_mine_level: (site: number, level: number) => number;
  set_trade_route: (
    site: number,
    index: number,
    from: number,
    to: number,
  ) => number;
  set_trade: (site: number, from: number, to: number) => number;
  workplaces_ptr: () => number;
  sawyers: (site: number) => number;
  dev_staff_idle: () => number;
  assign_workplace: (worker: number, building: number) => number;
  training_ids_ptr: () => number;
  cancel_recruit: (building: number, recruit: number) => number;
  train: (building: number, kind: number) => number;
  cancel_training: (building: number) => number;
};
