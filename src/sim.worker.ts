import { deployTown } from "./simulation/town-start";
import {
  modernCity,
  cityFormation,
  isModernDemo,
  cityPopulation,
} from "./game/modern-demo";
import {
  field,
  fordRows,
  riverX,
  riverHalfWidth,
  mapKind,
  mapSeed,
} from "./world/river";
import { GRID_SIZE } from "./world/map-size";
import { unitLabel } from "./game/roster";
import type { API } from "./simulation/api";
import { adaptLayout, demoTown, validLayout, type Layout } from "./game/layout";
import { sendSnapshot } from "./simulation/snapshot";
import {
  terrainBlocked,
  STARTING_WARRIORS,
  startingBuildings,
  spawnPositions,
  resources,
  workerPositions,
  RESOURCE_CAPACITY,
  resourceKind,
} from "./world/world";
import { Lockstep } from "./multiplayer/lockstep";
let api: API;
let match: Lockstep | undefined;
let seat = 0;
let initializing = false;
let issuing = false;
function reply(m: unknown) {
  if (seat === localSeat || !duel) postMessage(m);
}
function selectSeat(next: number) {
  if (next !== seat) {
    api.duel_switch();
    seat = next;
  }
}
let paused = false;
let tick = 0;
const bootParams = new URL(self.location.href).searchParams;
const duel = bootParams.has("duel");
const localSeat = Number(bootParams.get("duel") === "1");
const defaultRaids = bootParams.get("raids") !== "off";
let raidsEnabled = defaultRaids;
let fog = bootParams.get("fog") !== "off";
function snapshot(forceRoutes = false) {
  if (initializing || issuing) return;
  sendSnapshot(api, tick, paused, fog, forceRoutes);
}
function reset(
  count: number,
  layout?: Layout,
  matchRival = false,
  staffed = false,
) {
  api.init();
  const px = (x: number) => (seat ? field.rivalX - (x - field.homeX) : x);
  const pz = (z: number) => (seat ? field.rivalZ + (z - field.homeZ) : z);
  api.set_rival_start(
    seat ? field.homeX : field.rivalX,
    seat ? field.homeZ : field.rivalZ,
  );
  api.set_raid_seed(
    duel ? mapSeed : crypto.getRandomValues(new Uint32Array(1))[0],
  );
  for (const [x, z] of field.rivals.slice(1)) api.add_rival(x, z);
  for (const [z, exitX, exitZ] of field.fronts) api.add_front(z, exitX, exitZ);
  for (let z = 0; z < GRID_SIZE; z++)
    for (let x = 0; x < GRID_SIZE; x++) {
      const terrain = terrainBlocked[z * GRID_SIZE + x];
      if (terrain) api.set_blocked(x, z, terrain);
    }
  for (const z of fordRows) api.add_ford(riverX(z) - riverHalfWidth(z), z);
  for (const r of resources)
    api.add_resource(
      resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      RESOURCE_CAPACITY[r.kind],
    );
  if (layout) {
    layout = adaptLayout(layout);
    for (let i = 0; i < layout.age; i++) api.dev_advance();
    if (layout.age >= 1)
      api.restore_technologies(
        layout.technologies ??
          (layout.buildings.some((b) => b.kind === 16) ? 1 : 0),
      );
    for (const b of layout.buildings) {
      const site = api.restore_building(
        b.kind,
        b.x,
        b.z,
        b.rotation,
        b.progress,
        b.health,
        b.span,
      );
      if (site < 0) continue;
      if (b.kind === 8) api.restore_mine_level(site, b.mineLevel ?? 3);
      if (b.kind === 16) {
        if (b.trade) api.set_trade(site, ...b.trade);
        b.routes?.forEach((route, index) => {
          if (route) api.set_trade_route(site, index, ...route);
        });
      }
    }
    if (layout.gridPolicy !== undefined) api.grid_policy(layout.gridPolicy);
    // All tracks must exist before binding a terminal to its feeder.
    for (const [id, b] of layout.buildings.entries()) {
      if (b.rally) api.set_rally(id, ...b.rally);
      if (b.coastal) {
        const [from, to, reserve, running] = b.coastal;
        api.freight_order(id, from, to, reserve, running ? 3 : 4);
      }
    }
  } else {
    for (const b of startingBuildings) {
      // The central bridge is shared in world space. Only town sites mirror.
      const x = b.kind === 3 ? b.x : px(b.x),
        z = b.kind === 3 ? b.z : pz(b.z);
      api.add_starting_building(b.kind, x, z, b.rotation, b.span);
    }
  }
  const convoy = layout?.preset && deployTown(api, layout, staffed);
  const positions = convoy ? [] : spawnPositions(count);
  for (const [i, p] of positions.entries())
    api.spawn_kind(
      count === STARTING_WARRIORS ? [0, 0, 3, 3, 2][i] : 0,
      px(p.x),
      pz(p.z),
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
  if (!convoy && count === STARTING_WARRIORS)
    for (const p of workerPositions) api.spawn_worker(px(p.x), pz(p.z));
  // The benchmark runs without a rival. Normal matches always have one.
  if (!layout) raidsEnabled = defaultRaids;
  tick = 0;
  const vacant =
    layout && staffed ? api.dev_staff_layout(Number(!!layout.preset)) : 0;
  const matched = layout && matchRival && count === STARTING_WARRIORS;
  const missed = matched ? api.dev_match_layout(field.homeX, field.homeZ) : 0;
  if (!duel && count === STARTING_WARRIORS)
    api.enable_raids(Number(raidsEnabled));
  api.set_fog(Number(fog));
  const len = api.shore_count();
  if (!duel || seat === localSeat) {
    const coast = new Float32Array(
      api.memory.buffer,
      api.shore_ptr(),
      len,
    ).slice();
    postMessage({ type: "shore", coast }, [coast.buffer]);
  }
  if (
    !duel &&
    layout?.preset &&
    (bootParams.get("navy") === "1" ||
      bootParams.get("fleet") === "1" ||
      layout.age >= 5)
  ) {
    if (api.navy_order(0, 0, 0, 0) > 0 && layout.age >= 2)
      api.navy_order(10, 0, 0, 0);
    if (bootParams.get("fleet") === "1") api.navy_order(15, 0, 0, 0);
  }
  const summary = vacant
    ? " · " + vacant + (vacant === 1 ? " unfilled post" : " unfilled posts")
    : staffed
      ? " · Staffed"
      : "";
  const result = !matched
    ? ""
    : missed < 0
      ? " · Rival started small"
      : missed
        ? " · " + missed + " rival sites did not fit"
        : field.rivals.length === 1
          ? " · Rival matched"
          : " · Rival towns matched";
  if (layout)
    postMessage({
      type: "devResult",
      message:
        "Layout loaded · " +
        api.building_count() +
        " structures" +
        summary +
        result,
    });
  api.step(0);
  snapshot();
}
function growRival(next: boolean, matchCrews = false, summary = "") {
  const result = api.dev_grow_rival(Number(next), Number(matchCrews));
  api.step(0);
  snapshot(true);
  postMessage({ type: "rivalResult", result, summary });
}
function command(m: any) {
  if (m.type === "refreshView") return snapshot(true);
  if (m.type === "devGrowRival") return growRival(m.next);
  if (m.type === "fog") {
    fog = !!m.enabled;
    api.set_fog(Number(fog));
    snapshot();
    return;
  }
  if (m.type === "raids") {
    raidsEnabled = m.enabled;
    api.enable_raids(Number(raidsEnabled));
    api.step(0);
    snapshot();
  }
  if (m.type === "spawnRaid") {
    const count = api.spawn_raid();
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message: count
        ? `Raid ${api.raid_wave()}: ${count} attackers`
        : "No open ground for a test raid.",
    });
  }
  if (m.type === "spawnEnemy") {
    api.spawn_enemy_kind(
      m.kind ?? 0,
      field.kind === "river"
        ? riverX(13) + riverHalfWidth(13) + 6
        : field.rivalX - 34,
      13,
    );
    api.step(0);
    snapshot();
  }
  if (m.type === "navy") {
    let result = 0,
      accepted = 0;
    for (const id of m.action === 2 ? m.ids : [0]) {
      result = api.navy_order(m.action, id, m.x, m.z);
      if (result > 0) accepted++;
    }
    const fail = [
      "Select troops to board",
      "A Bronze Age harbor is needed",
      "Only one home dock per town",
      "Choose a clear beach within reach of your town",
      "Need 100 wood and 40 stone",
      "Bring the boat to shore first",
      "Choose infantry or workers without other seats",
      "Transport full",
      "No land route to the boarding point",
      "Choose connected open water. Ships cannot cross land or bridges.",
      "Wait until boarding finishes",
      "Unload passengers before dismantling",
      "Cargo boats need an Iron Age harbor",
      "Choose another reachable beach near supplies, 20–148 away",
      "Pause freight and wait for the boat to return first",
      "Need 120 wood and 60 stone for a cargo route",
      "Research Boatbuilding at the Academy first",
      "Need more resources to commission this ship",
      "Commission an escort first",
      "No ship available to escort",
      "Your harbor already has this vessel",
      "No free berth nearby",
      "Need 65 wood and 20 stone to replace the transport",
    ];
    const messages = [
      "Harbor founded",
      "Harbor founded",
      accepted + " boarding",
      "Landing ordered",
      "Returning to harbor",
      "Unloading on shore",
      "Under way",
      "Orders cancelled",
      "Dock dismantled",
      "Return setting changed",
      "Cargo service started",
      "",
      "",
      "Collection point set",
      "Cargo orders updated",
      "Escort commissioned",
      "Sailing to station",
      "Patrolling from home port",
      "Guarding the transport",
      "Guarding the cargo route",
      "Returning for repairs",
      "Replacement transport launched",
      "Sailing · Freight paused",
      "Returning cargo to port",
    ];
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: accepted ? messages[m.action] : fail[-result],
    });
    return;
  }
  if (m.type === "board" || m.type === "unload" || m.type === "dropoff") {
    let message: string;
    if (m.type === "board") {
      let accepted = 0;
      for (const id of m.ids) if (api.board_unit(id, m.car) > 0) accepted++;
      message = accepted
        ? `${accepted} boarding${accepted < m.ids.length ? " · Remaining units stay on foot" : ""}`
        : "Carrier full or unreachable.";
    } else if (m.type === "dropoff") {
      message = api.unload_at(m.car, m.x, m.z)
        ? "Carrier will unload on arrival."
        : "Choose a reachable drop-off point.";
    } else {
      const count = api.unload_unit(m.car, m.unit ?? 0xffffffff);
      message = count
        ? `${count} ${count === 1 ? "seat" : "seats"} freed.`
        : "No exit space. Move the carrier to open ground.";
    }
    api.step(0);
    snapshot(true);
    reply({ type: "devResult", message });
    return;
  }
  if (m.type === "garrison") {
    let accepted = 0;
    for (const id of m.ids)
      accepted += Number(api.garrison_unit(id, m.building) > 0);
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: accepted
        ? `Garrison orders issued · ${accepted} ${accepted === 1 ? "slot" : "slots"} reserved.`
        : "Select ranged units and choose a reachable tower or keep with an open slot.",
    });
  }
  if (m.type === "ungarrison") {
    const count = api.ungarrison(m.building, m.unit ?? 0xffffffff);
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: count
        ? `${count} ${count === 1 ? "guard" : "guards"} released from the garrison.`
        : "No guards could leave the garrison.",
    });
  }
  if (m.type === "attack") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.attack_enemy(id, m.enemy);
    if (!accepted && m.snipersOnly)
      reply({
        type: "devResult",
        message:
          "Snipers hold position. Choose visible infantry or workers within range.",
      });
    api.step(0);
    snapshot();
  }
  if (m.type === "nearestTask") {
    let accepted = 0;
    for (const id of m.ids)
      accepted += Number(api.work_nearest(id, m.task) > 0);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      accepted,
      task: m.task,
      message: accepted
        ? `${accepted} workers assigned to nearest ${["construction", "wood", "stone", "bronze", "repair", "iron", "sulfur", "coal"][m.task]}`
        : m.task === 6 && api.age() < 4
          ? "Sulfur requires the Gunpowder Age."
          : (m.task === 3 && api.age() === 0) || (m.task === 5 && api.age() < 2)
            ? m.task === 5
              ? "Iron mining requires the Iron Age."
              : "Bronze mining requires the Bronze Age."
            : m.task === 4
              ? "No reachable damaged buildings to repair."
              : fog && m.task !== 0
                ? "No reachable deposit in explored territory. Send a unit to scout."
                : "No reachable work of this type.",
    });
  }
  if (m.type === "repair") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.assign_repair(id, m.building);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      accepted,
      task: 4,
      message: accepted
        ? `${accepted} workers assigned to repair`
        : "Choose a damaged, completed building that workers can reach.",
    });
  }
  if (m.type === "launch") {
    const success = !paused && api.launch(m.building, m.x, m.z);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message: success
        ? "ICBM launched · Recharging"
        : "Silo unavailable. Check construction and cooldown.",
    });
  }
  if (m.type === "setRally" || m.type === "clearRally") {
    const buildings: number[] = m.buildings ?? [m.building];
    let accepted = 0;
    for (const id of buildings) {
      accepted +=
        m.type === "setRally"
          ? api.set_rally(id, m.x, m.z)
          : api.clear_rally(id);
    }
    api.step(0);
    snapshot();
    reply({
      type: "rallyResult",
      accepted,
      total: buildings.length,
      clear: m.type === "clearRally",
    });
  }
  if (m.type === "train" || m.type === "cancelTraining") {
    // Check each reservation against the latest stock and housing, then send one snapshot.
    let queued = 0,
      blocked = 0;
    const buildings: number[] =
      m.type === "train" ? (m.buildings ?? [m.building]) : [m.building];
    for (const id of buildings) {
      const result = paused
        ? -6
        : m.type === "train"
          ? api.train(id, m.kind)
          : m.recruit !== undefined
            ? api.cancel_recruit(id, m.recruit)
            : api.cancel_training(id);
      if (result > 0) queued++;
      else blocked = result;
    }
    api.step(0);
    snapshot();
    reply({
      type: "trainingResult",
      result: queued || blocked,
      queued,
      total: buildings.length,
      blocked,
      cancel: m.type === "cancelTraining",
    });
  }
  if (
    m.type === "roadPreferences" &&
    m.preferences instanceof Uint8Array &&
    m.preferences.length === GRID_SIZE * GRID_SIZE
  )
    new Uint8Array(
      api.memory.buffer,
      api.road_preferences_ptr(),
      GRID_SIZE * GRID_SIZE,
    ).set(m.preferences);
  if (m.type === "advanceAge" || m.type === "devAdvance") {
    const result =
      m.type === "devAdvance"
        ? api.dev_advance()
        : paused
          ? -6
          : api.advance_age(m.building);
    api.step(0);
    snapshot();
    reply({ type: "ageResult", result, dev: m.type === "devAdvance" });
  }
  if (m.type === "devGrantAll") {
    api.dev_grant_all();
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message: "All resources +10,000 each · Up to 1,000,000",
    });
    return;
  }
  if (m.type === "devGrant") {
    const result = api.dev_grant(m.kind, 500);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message: result
        ? "Added 500 " +
          [
            "wood",
            "stone",
            "bronze",
            "iron",
            "gunpowder",
            "sulfur",
            "metal",
            "coal",
          ][m.kind]
        : "Resource grant failed",
    });
  }
  if (m.type === "devSpawn") {
    const id = api.dev_spawn(m.kind, m.x, m.z);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message:
        id >= 0
          ? "Spawned " +
            unitLabel(m.kind, api.age(), api.research_info(0)).toLowerCase()
          : id === -8
            ? "Fleet full · Two planes and one helicopter per town"
            : id === -2
              ? "No housing available. Complete another house first."
              : "No room to spawn, or unit limit reached",
    });
  }
  if (m.type === "demolish") {
    const result = paused ? 0 : api.demolish(m.building);
    api.step(0);
    snapshot();
    reply({ type: "demolished", result });
  }
  if (m.type === "checkRelocation") {
    reply({
      type: "relocationCheck",
      key: m.key,
      result: api.can_relocate(m.building, m.x, m.z, m.rotation, m.span),
    });
  }
  if (m.type === "relocate") {
    const result = paused
      ? -6
      : api.relocate_building(m.building, m.x, m.z, m.rotation, m.span);
    api.step(0);
    snapshot();
    reply({ type: "relocated", result });
  }
  if (m.type === "move") {
    // Move flags in simulation/unit_orders.rs.
    const flags = (m.append ? 1 : 0) | (m.withdraw ? 2 : 0);
    let accepted = 0;
    for (const order of m.orders)
      accepted +=
        typeof m.facing === "number"
          ? api.move_unit_facing(order.id, order.x, order.z, flags, m.facing)
          : api.move_unit(order.id, order.x, order.z, flags);
    api.step(0);
    snapshot(true);
    reply({ type: "orders", accepted, total: m.orders.length });
  }
  if (m.type === "support") {
    const assigned = m.ids.filter((id: number) =>
      api.assign_support(id, m.target),
    ).length;
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: assigned
        ? m.cart
          ? unitLabel(api.age() >= 5 ? 13 : 6, api.age()) +
            " assigned. Stock increases on delivery."
          : unitLabel(5, api.age(), api.research_info(0)) + " following ally."
        : m.cart
          ? "Choose a reachable, completed workplace without a hauler."
          : "Choose a different ally on the ground.",
    });
  }
  if (m.type === "selectResearch") {
    if (!paused) {
      if (m.action === undefined) api.select_research(m.building, m.project);
      else api.edit_research(m.building, m.project, m.action);
    }
    snapshot();
    return;
  }
  if (m.type === "gridPolicy") {
    if (!paused && Number.isInteger(m.mode) && m.mode >= 0 && m.mode <= 4)
      api.grid_policy(m.mode);
    return;
  }
  if (m.type === "shipping") {
    if (paused || ![0, 1, 2].includes(m.mode)) return;
    const result = api.freight_order(
      m.building,
      m.from,
      m.to,
      m.reserve,
      m.mode,
    );
    snapshot();
    reply({
      type: "devResult",
      message:
        result === -1
          ? "Need 120 wood and 60 stone for a pier link."
          : result === -2
            ? "Wait for the current shipment to arrive."
            : result <= 0
              ? "Research Railway engineering and finish the depot."
              : m.mode === 1
                ? "Departures paused"
                : m.mode === 2
                  ? "Departures resumed"
                  : "Coastal contract active",
    });
    return;
  }
  if (m.type === "mineUpgrade" || m.type === "trade") {
    if (paused) return;
    const level =
      m.type === "mineUpgrade"
        ? api.upgrade_mine(m.building)
        : api.set_trade_route(m.building, m.index ?? 0, m.from, m.to);
    api.step(0);
    snapshot();
    reply({
      type: "devResult",
      message:
        level <= 0
          ? "Order unavailable"
          : m.type === "mineUpgrade"
            ? "Mine upgraded · " + level + " worker slots"
            : m.from < 0
              ? "Trade stopped"
              : "Trade route active",
    });
    return;
  }
  if (m.type === "devStaffIdle") {
    const n = api.dev_staff_idle();
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: n
        ? `Assigned ${n} idle worker${n === 1 ? "" : "s"}`
        : "No idle workers or reachable job openings.",
    });
    return;
  }
  if (m.type === "assignWorkplace") {
    let assigned = 0,
      full = false;
    for (const id of m.ids ?? [0xffffffff]) {
      const result = api.assign_workplace(id, m.building);
      if (result >= 0) assigned++;
      if (result === -2) {
        full = true;
        break;
      }
    }
    api.step(0);
    snapshot(true);
    if (!assigned || full)
      reply({
        type: "devResult",
        message: full
          ? "All worker slots are filled."
          : "No available worker can reach this building.",
      });
    return;
  }
  if (m.type === "returnAircraft") {
    let recalled = 0,
      unavailable = 0;
    for (const id of m.ids) {
      const result = api.return_aircraft(id);
      if (result > 0) recalled++;
      if (result < 0) unavailable++;
    }
    api.step(0);
    snapshot(true);
    reply({
      type: "devResult",
      message: unavailable
        ? "Aircraft need a completed airport to return home."
        : recalled
          ? "Return to airport ordered."
          : "Already parked at the airport.",
    });
    return;
  }
  if (m.type === "stop") {
    for (const id of m.ids) api.stop_unit(id);
    api.step(0);
    snapshot(true);
  }
  if (m.type === "gather") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.gather(id, m.node);
    reply({
      type: "gathered",
      node: m.node,
      accepted,
      total: m.ids.length,
    });
  }
  if (m.type === "build") {
    if (paused) {
      reply({ type: "built", id: -7 });
      return;
    }
    const line = Array.isArray(m.line) ? m.line : null;
    let id: number;
    if (line) {
      api.start_line();
      for (const p of line)
        api.line_piece(p.kind, p.x, p.z, p.rotation, p.replace);
      id = api.build_line(m.ids[0] ?? -1);
    } else
      id = api.build_rotated(
        m.ids[0] ?? -1,
        m.kind,
        m.x,
        m.z,
        m.rotation ?? 0,
        m.span,
      );
    const sections = id < 0 ? 0 : (line?.length ?? 1);
    if (id >= 0) for (const unit of m.ids.slice(1)) api.assign_build(unit, id);
    api.step(0);
    snapshot();
    reply({
      type: "built",
      id,
      sections,
      repeat: m.repeat,
    });
  }
  if (m.type === "assignBuild") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.assign_build(id, m.building);
    reply({ type: "builders", accepted });
  }
  if (m.type === "reset") {
    paused = false;
    reset(
      m.count,
      validLayout(m.layout) ? m.layout : undefined,
      m.matchRival,
      m.staffed,
    );
  }
  if (m.type === "pause") paused = m.paused;
}
onmessage = (e: MessageEvent) => {
  if (!api) return;
  const m = e.data;
  if (!duel) return command(m);
  if (!match || match.ended) return;
  if (m.type === "peer") return match.receive(m.packet, performance.now());
  if (m.type === "refreshView" || m.type === "checkRelocation")
    return command(m);
  if (m.type !== "roadPreferences") match.order(m);
};
function startDuel() {
  initializing = true;
  reset(STARTING_WARRIORS);
  selectSeat(1);
  reset(STARTING_WARRIORS);
  selectSeat(0);
  api.duel_start();
  selectSeat(localSeat);
  initializing = false;
  snapshot(true);
  let routes = false;
  match = new Lockstep(localSeat, {
    send(packet) {
      postMessage({ type: "peer", packet });
    },
    run(side, order) {
      selectSeat(side);
      issuing = true;
      command(order);
      issuing = false;
      if (["build", "relocate", "demolish"].includes(order.type))
        api.duel_sites();
      if (side === localSeat) routes = true;
    },
    step(turn) {
      selectSeat(0);
      tick = turn;
      return api.duel_step(turn);
    },
    hash() {
      selectSeat(0);
      return api.duel_hash();
    },
    finish(message) {
      postMessage({ type: "duelEnd", message });
    },
  });
  postMessage({ type: "ready" });
  match.start();
  selectSeat(localSeat);
  const clock = setInterval(() => {
    if (!match || match.ended) {
      clearInterval(clock);
      return;
    }
    const now = performance.now();
    const frames = match.advance(now);
    if (frames) {
      selectSeat(localSeat);
      snapshot(routes);
      routes = false;
      if (tick % 30 < frames)
        postMessage({
          type: "timing",
          ms: (performance.now() - now) / frames,
          lead: match.delay,
          tick,
        });
    }
  }, 8);
}
try {
  const simulation = new URL("./simulation.wasm", self.location.href);
  simulation.searchParams.set("build", bootParams.get("build") ?? "local");
  const response = await fetch(simulation);
  if (!response.ok) throw new Error("Simulation could not be loaded");
  const result = await WebAssembly.instantiate(await response.arrayBuffer());
  api = result.instance.exports as unknown as API;
  if (duel) startDuel();
  else {
    const bridge = startingBuildings.find((b) => b.kind === 3);
    const town = demoTown(bootParams.get("demo"));
    if (town) {
      reset(STARTING_WARRIORS, town, bootParams.get("match") !== "off", true);
    } else if (isModernDemo(bootParams, mapKind, mapSeed) && bridge) {
      reset(
        STARTING_WARRIORS,
        modernCity({ ...bridge, progress: 1, health: 1 }),
        true,
        true,
      );
      api.dev_grant_all();
      // Batch spawns in the worker, avoiding hundreds of intermediate snapshots.
      const initial = api.unit_count();
      for (let i = initial; i < cityPopulation; i++) {
        const { kind, x, z } = cityFormation(i - initial);
        if (api.dev_spawn(kind, x, z) < 0) break;
      }
      api.step(0);
      snapshot(true);
    } else reset(STARTING_WARRIORS);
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
  }
} catch (error) {
  postMessage({ type: "error", message: String(error) });
}
