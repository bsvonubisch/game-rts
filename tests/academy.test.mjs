import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const wasm = await WebAssembly.compile(
  await readFile(new URL("../public/simulation.wasm", import.meta.url)),
);
const game = (age, knowledge = 0) => {
  const s = new WebAssembly.Instance(wasm).exports;
  s.init();
  for (let i = 0; i < age; i++) s.dev_advance();
  assert.equal(s.restore_technologies(knowledge), 1);
  return s;
};
const run = (s, t) => {
  for (let i = 0; i < Math.round(30 * t); i++) s.step(1 / 30);
};
const value = (s, name, offset) =>
  new Float32Array(s.memory.buffer, s[name + "_ptr"](), offset + 1)[offset];
const close = (v, expected) =>
  assert.ok(Math.abs(v - expected) < 0.02, v + " should be " + expected);
const bundle = await build({
  entryPoints: ["src/game/technologies.ts"],
  platform: "node",
  bundle: true,
  format: "esm",
  write: false,
});
const { projects, availableProjects } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

test("Academies, paid researchers and saved technologies observe their first age", () => {
  const s = game(0);
  assert.equal(s.can_place(15, 0, 0), 0);
  assert.equal(s.add_starting_building(15, 0, 0, 0), -1);
  assert.ok(s.dev_spawn(12, 0, 7) < 0);
  assert.equal(s.restore_technologies(1 << 4), 0);
  s.dev_advance();
  assert.ok(s.unlocks() & (1 << 15));
  const site = s.add_starting_building(15, 0, 0, 0);
  s.add_starting_building(0, 12, 0, 0);
  for (const [k, v] of [40, 15, 10].entries()) s.dev_grant(k, v);
  assert.equal(s.train(site, 12), 1);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => s.stock(i)),
    [0, 0, 0, 0],
  );
  assert.equal(s.select_research(site, 0), 0);
  assert.equal(s.select_research(site, 7), 0);
  assert.equal(s.select_research(site, 4), 1);
  run(s, 9);
  assert.equal(s.research_info(7), 0);
  run(s, 6);
  const work = s.research_info(7);
  assert.ok(work > 0);
  s.dev_advance();
  assert.equal(s.select_research(site, 7), 1);
  assert.equal(s.edit_research(site, 7, 1), 1);
  run(s, 5);
  assert.equal(s.research_info(7), work);
  assert.equal(s.edit_research(site, 4, 1), 1);
  run(s, 90);
  assert.equal(s.research_info(0), 16);
  assert.equal(s.research_info(2), 1);
  assert.equal(s.restore_technologies(15), 0);
});
test("Every project starts in the advertised age, takes its listed time, and completes once", () => {
  assert.equal(projects.length, 47);
  for (let age = 0; age <= 6; age++) {
    const mask = availableProjects(age);
    const s = game(age, mask);
    assert.equal(s.research_info(0), mask);
    assert.equal(s.restore_technologies(mask + 2 ** projects.length), 0);
    if (age === 4) assert.equal(game(age, 15).research_info(0), 15);
  }
  for (const [i, [name, , seconds, , age]] of projects.entries()) {
    const s = game(age - 1);
    assert.equal(s.restore_technologies(2 ** i), 0, name);
    s.dev_advance();
    const site = s.add_starting_building(15, 0, 0, 0);
    if (age === 6) s.add_starting_building(32, 40, 0, 0);
    s.add_starting_building(0, 14, 0, 0);
    assert.equal(s.dev_spawn(12, 0, 7), 0, name);
    assert.equal(s.select_research(site, i), 1, name);
    run(s, seconds - 0.2);
    assert.equal(s.research_info(0), 0, name);
    run(s, 0.4);
    assert.equal(s.research_info(0), 2 ** i, name);
    assert.equal(s.select_research(site, i), 0, name);
  }
});
test("Forestry and prospecting speed up only their own surface nodes", () => {
  for (const mask of [0, 1 << 4, 1 << 7])
    for (const kind of [0, 1, 2, 3, 4]) {
      const s = game(4, mask);
      s.add_starting_building(1, -12, 0, 0);
      s.spawn_worker(0, 2.4);
      s.add_resource(kind, 0, 0, 1.25, 300);
      assert.equal(s.gather(0, 0), 1);
      for (let i = 0; i < 120 && value(s, "details", 1) !== 3; i++)
        s.step(1 / 30);
      const before = value(s, "resources", 0);
      run(s, 1);
      close(
        before - value(s, "resources", 0),
        mask & (kind === 0 ? 1 << 4 : 1 << 7) ? 5 : 4,
      );
    }
});
test("Masonry and scaffolding alter construction and repairs independently", () => {
  for (const mask of [0, 1 << 5, 1 << 9]) {
    const s = game(2, mask);
    s.dev_grant(0, 100);
    s.dev_grant(1, 100);
    const id = s.spawn_worker(0, 5);
    const b = s.build(id, 0, 0, 0);
    assert.ok(b >= 0);
    for (let i = 0; i < 120 && value(s, "details", 1) !== 6; i++)
      s.step(1 / 30);
    const start = value(s, "buildings", 3);
    run(s, 9);
    close(value(s, "buildings", 3) - start, mask === 32 ? 0.625 : 0.5);
    const other = s.restore_building(0, 16, 0, 0, 1, 0.3);
    assert.ok(other >= 0);
    const worker = s.spawn_worker(16, 5);
    assert.equal(s.assign_repair(worker, other), 1);
    for (let i = 0; i < 120 && value(s, "details", 6) !== 9; i++)
      s.step(1 / 30);
    const hp = value(s, "building_health", 2);
    run(s, 1);
    close(value(s, "building_health", 2) - hp, mask === 512 ? 18 : 12);
  }
});
test("Herbal medicine doubles natural recovery without shortening the respite", () => {
  const s = game(1, 1 << 6);
  s.spawn(0, 0);
  s.spawn_enemy(0, 1.4);
  for (let i = 0; i < 400; i++) {
    s.step(1 / 30);
    if (!value(s, "enemies", 3)) break;
  }
  const hp = () => value(s, "unit_combat", 0);
  const hurt = hp();
  assert.ok(hurt > 0 && hurt < 100);
  run(s, 7);
  assert.equal(hp(), hurt);
  run(s, 2);
  const start = hp();
  assert.equal(new Uint8Array(s.memory.buffer, s.healing_ptr(), 1)[0], 2);
  run(s, 1);
  close(hp() - start, 2);
});
test("Reinforced wagons let existing freight routes carry six full loads", () => {
  for (const mask of [0, 1 << 8]) {
    const s = game(2, mask);
    s.add_starting_building(1, 9, 44, Math.PI);
    s.add_starting_building(7, -47, -42, 0);
    for (let i = 0; i < 3; i++) {
      s.spawn_worker(-49 + i * 2, -36);
      assert.equal(s.assign_workplace(i, 1), i);
    }
    s.spawn_kind(6, -47, -36);
    assert.equal(s.assign_support(3, 1), 1);
    let max = 0;
    for (let i = 0; i < 30 * 145; i++) {
      s.step(1 / 30);
      max = Math.max(max, value(s, "details", 17));
    }
    assert.equal(max, mask ? 60 : 40);
  }
});
test("Medieval improvements expand housing, speed training and speed later projects", () => {
  const s = game(3, (1 << 10) | (1 << 11) | (1 << 12));
  s.add_starting_building(0, 14, 0, 0);
  const site = s.add_starting_building(15, 0, 0, 0);
  for (let i = 0; i < 8; i++) s.spawn_worker(-18 + i * 2, 15);
  for (const k of [0, 1, 3]) s.dev_grant(k, 500);
  assert.equal(s.train(site, 12), 1);
  assert.equal(s.train(site, 12), 1);
  assert.equal(s.train(site, 12), -7);
  run(s, 7.9);
  assert.equal(s.unit_count(), 8);
  run(s, 0.3);
  assert.equal(s.unit_count(), 9);
  run(s, 10);
  assert.equal(s.research_info(2), 2);
  assert.equal(s.select_research(site, 6), 1);
  run(s, 47.9);
  assert.equal(s.research_info(1), 6);
  run(s, 0.3);
  assert.equal(s.research_info(1), -1);
});
test("One settlement queue across Academies, with pause, automatic handoff, reordering and saved work", () => {
  const s = game(1);
  const a = s.add_starting_building(15, 0, 0, 0),
    b = s.add_starting_building(15, 20, 0, 0);
  const first = projects.length + 3;
  const queue = () =>
    Array.from({ length: s.research_info(first) }, (_, i) =>
      s.research_info(first + 1 + i),
    );
  for (const id of [4, 5, 6]) assert.equal(s.select_research(a, id), 1);
  assert.deepEqual(queue(), [4, 5, 6]);
  assert.equal(s.select_research(a, 5), 0);
  assert.equal(s.select_research(b, 7), 0);
  assert.equal(s.edit_research(42, 5, 1), 0);
  run(s, 10);
  assert.equal(s.research_info(7), 0);
  s.spawn_kind(12, 0, 7);
  run(s, 12);
  assert.equal(s.select_research(b, 4), 1);
  const work = s.research_info(7);
  run(s, 5);
  assert.equal(s.research_info(7), work);
  s.dev_advance();
  assert.equal(s.select_research(b, 8), 1);
  assert.equal(s.edit_research(a, 8, 1), 1);
  assert.equal(s.edit_research(a, 5, 2), 1);
  assert.deepEqual(queue(), [4, 8, 5, 6]);
  assert.equal(s.edit_research(a, 4, 0), 1);
  assert.equal(s.research_info(7), work);
  assert.equal(s.research_info(1), -1);
  assert.equal(s.select_research(b, 8), 1);
  run(s, 121);
  assert.deepEqual(queue(), [5, 6]);
  assert.equal(s.research_info(0), 1 << 8);
  assert.equal(s.edit_research(b, 8, 0), 0);
  assert.equal(s.select_research(a, 4), 1);
  assert.equal(s.edit_research(a, 6, 0), 1);
  run(s, 185);
  assert.deepEqual(queue(), []);
  assert.equal(s.research_info(1), -1);
  assert.equal(s.research_info(0), (1 << 8) | (1 << 5) | (1 << 4));
});
test("Losing the last staffed Academy holds the queue until work can resume", () => {
  const s = game(1);
  const a = s.add_starting_building(15, 0, 0, 0);
  const id = s.spawn_kind(12, 0, 7);
  assert.equal(s.select_research(a, 4), 1);
  assert.equal(s.select_research(a, 5), 1);
  run(s, 2);
  assert.ok(s.research_info(7) > 0);
  assert.equal(s.move_unit(id, 24, 7, 0), 1);
  run(s, 10);
  const walked = s.research_info(7);
  run(s, 2);
  assert.equal(s.research_info(7), walked);
  assert.equal(s.research_info(2), 0);
  assert.equal(s.demolish(a), 1);
  run(s, 3);
  assert.equal(s.research_info(7), walked);
  assert.ok(s.add_starting_building(15, 24, 0, 0) >= 0);
  run(s, 3);
  assert.ok(s.research_info(7) > walked);
  assert.equal(s.research_info(1), 4);
  assert.equal(s.research_info(projects.length + 3), 2);
});
