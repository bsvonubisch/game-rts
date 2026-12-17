// Replays normal starts against the built WASM without the renderer. Run after npm run check.
// All times are simulated seconds, sampled at one-second intervals. This is a
// diagnostic benchmark, not a win-rate estimate or a set of thresholds.
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { generate, valley, module, read } from "./support/battlefield.mjs";
import { catalog } from "../scripts/support/roster.mjs";
import { reportPath } from "./support/output.mjs";

function second(s) {
  for (let frame = 0; frame < 30; frame++) s.step(1 / 30);
}

function start(world, raids) {
  const s = valley(0, world);
  for (const b of world.startingBuildings)
    assert.ok(
      s.add_starting_building(b.kind, b.x, b.z, b.rotation, b.span) >= 0,
    );
  for (const [i, p] of world.spawnPositions(world.STARTING_WARRIORS).entries())
    s.spawn_kind([0, 0, 3, 3, 2][i], p.x, p.z);
  for (const p of world.workerPositions) s.spawn_worker(p.x, p.z);
  s.enable_raids(Number(raids));
  s.set_fog(1);
  s.step(0);
  return s;
}

function opening(world) {
  const s = start(world, true),
    result = {};
  for (const [i, task] of [1, 1, 2].entries())
    assert.equal(s.work_nearest(5 + i, task), 1);
  for (let t = 1; t <= 600; t++) {
    second(s);
    if (s.stock(0) >= 40 && s.stock(1) >= 20) result.hut ??= t;
    if (s.stock(0) >= 420 && s.stock(1) >= 280) result.hallAndBronze ??= t;
    if (t === 120) result.stockAt120 = [s.stock(0), s.stock(1)];
    if (s.raid_wave()) result.departure ??= t;
    if (read(s, "battle_ptr", 5)[0] > 0) result.warning ??= t;
    const units = read(s, "unit_combat_ptr", 32);
    if (units.some((hp, i) => i % 4 === 0 && hp <= 0)) result.unitLoss ??= t;
    const hp = read(s, "building_health_ptr", 4);
    if (hp[0] <= 0 || hp[2] <= 0) result.buildingLoss ??= t;
    if (hp[2] <= 0) result.storeLoss ??= t;
  }
  result.waves = s.raid_wave();
  result.survivors = read(s, "unit_combat_ptr", 32).filter(
    (hp, i) => i % 4 === 0 && hp > 0,
  ).length;
  return result;
}

function status(s) {
  const n = s.enemy_count(),
    town = read(s, "enemy_town_ptr", 8 + 4 * n),
    info = read(s, "enemy_info_ptr", 3 * n),
    points = read(s, "enemies_ptr", 8 * n);
  const sites = {},
    jobs = {};
  for (let i = 0; i < n; i++) {
    const kind = info[3 * i],
      phase = town[catalog.taskAt(i)];
    if (points[8 * i + 3] <= 0) continue;
    if (kind === 1) jobs[phase] = (jobs[phase] ?? 0) + 1;
    if (catalog.enemySite(kind)) {
      const key = kind + (phase === 6 ? "*" : "");
      sites[key] = (sites[key] ?? 0) + 1;
    }
  }
  return {
    age: town.at(-1),
    stock: Array.from({ length: 8 }, (_, i) => Math.round(s.enemy_stock(i))),
    jobs,
    sites,
  };
}

function peaceful(world) {
  const s = start(world, false),
    ages = Array(6).fill(null),
    samples = {};
  for (let t = 1; t <= 5400; t++) {
    second(s);
    const town = read(s, "enemy_town_ptr", 8 + 4 * s.enemy_count());
    const age = town.at(-1);
    if (age > 0) ages[age - 1] ??= t;
    if (t % 900 === 0) samples[t] = status(s);
    if (age === 6) break;
  }
  assert.equal(s.raid_wave(), 0);
  return { ages, samples };
}

function matchTown(world, age) {
  const s = start(world, false);
  for (let i = 0; i < age; i++) s.dev_advance();
  const ready = s.dev_grow_rival(0, 1);
  s.step(0);
  return { ready, ...status(s) };
}

// Isolated test of trading and processing. The only external input is the
// initial stock. The two workers have no access to surface resources.
function closedLoop(industrial) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  for (let i = 0; i < (industrial ? 5 : 4); i++) s.dev_advance();
  s.restore_technologies(1 + (industrial ? 2 ** 23 : 0));
  const raw = industrial ? 3 : 5,
    refined = industrial ? 6 : 4;
  for (const [i, kind] of [industrial ? 18 : 17, 16].entries()) {
    const site = s.add_starting_building(kind, i * 14, 0, 0);
    const worker = s.spawn_worker(i * 14, 5);
    assert.ok(s.assign_workplace(worker, site) >= 0);
    if (kind === 16) assert.equal(s.set_trade(site, refined, raw), 1);
  }
  s.dev_grant(raw, 100);
  for (let i = 0; i < 600; i++) second(s);
  return { input: 100, raw: s.stock(raw), refined: s.stock(refined) };
}

// Double only the yield of existing surface stone sites. The positions,
// pathfinding, worker speeds, mines, research, fort plan and costs are fixed.
const rich = process.argv.includes("--double-stone");
const report = {
  sulfur: closedLoop(false),
  iron: closedLoop(true),
  scenarios: [],
  rich,
};
console.log(rich ? "Double surface stone" : "Normal surface stone");
console.log("Closed economies", report.sulfur, report.iron);
for (const seed of [7, 17, 191]) {
  for (const map of ["river", "plains", "coast"]) {
    const source = await generate(seed, map);
    const world = rich
      ? {
          ...source,
          RESOURCE_CAPACITY: {
            ...source.RESOURCE_CAPACITY,
            rock: 2 * source.RESOURCE_CAPACITY.rock,
          },
        }
      : source;
    const row = {
      map,
      seed,
      opening: opening(world),
      peaceful: peaceful(world),
      match: matchTown(world, 5),
      modern: matchTown(world, 6),
    };
    console.log(
      map,
      seed,
      "age times (s)",
      row.peaceful.ages,
      "match",
      row.match.ready === 1 ? "ready" : "incomplete",
      "Modern match",
      row.modern.ready,
      "stone at cutoff",
      row.peaceful.samples[5400]?.stock[1] ?? "reached Modern",
    );
    report.scenarios.push(row);
  }
}
await writeFile(
  reportPath(rich ? "balance-audit-double-stone.json" : "balance-audit.json"),
  JSON.stringify(report, null, 2) + "\n",
);
