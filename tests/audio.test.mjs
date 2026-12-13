import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile, readdir } from "node:fs/promises";
const bundle = await build({
  stdin: {
    contents:
      'export * from "./src/audio/events";export * from "./src/audio/mixer"',
    resolveDir: process.cwd(),
  },
  format: "esm",
  bundle: true,
  write: false,
});
const { clips, GameSounds, spatial } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const camera = { target: { x: 0, z: 0 }, alpha: -Math.PI / 2, radius: 55 };
function scenario() {
  const heard = [];
  const game = new GameSounds({
    play: (cue) => heard.push(cue),
    water() {},
    pause() {},
  });
  const state = {
    tick: 1,
    age: 0,
    state: [0, 0, 0, 0],
    details: [1, 0, 0, 0, -1],
    combat: [60, 60, -1, 0],
    healing: [0],
    buildings: [0, 0, 0, 0.8],
    health: [230, 240],
    remaining: [],
    battle: [0],
    enemies: [],
    enemyInfo: [],
    rival: [1],
    rotations: [0],
  };
  const step = (paused = false, road = false) =>
    game.update(
      structuredClone(state),
      camera,
      { strength: () => (road ? 1 : 0) },
      paused,
    );
  step();
  state.tick++;
  return { game, state, step, heard };
}
test("every bundled sound has a playback definition and source credit", async () => {
  const names = (await readdir("public/audio")).sort();
  assert.deepEqual(
    names,
    Object.keys(clips)
      .map((k) => k + ".mp3")
      .sort(),
  );
  const credits = await readFile("docs/sounds.md", "utf8");
  for (const name of names)
    assert.ok(credits.includes("../public/audio/" + name));
});
test("stereo follows camera rotation, and distant action is inaudible", () => {
  const a = spatial(camera, 8, 0),
    b = spatial({ ...camera, alpha: Math.PI / 2 }, 8, 0);
  assert.ok(a.pan > 0 && b.pan < 0);
  assert.equal(a.volume, b.volume);
  assert.equal(spatial(camera, 60, 0).volume, 0);
});
test("200 moving units share one nearby footstep and ignore stale or paused events", () => {
  const { step, state, heard } = scenario();
  for (let i = 0; i < 200; i++) {
    state.state.splice(i * 4, 4, i === 199 ? -2 : 19, 0, 0, 1);
    state.details.splice(i * 5, 5, 0, 1, 0, 0, -1);
    state.combat.splice(i * 4, 4, 100, 100, -1, 0);
  }
  step(true);
  step();
  step();
  assert.deepEqual(
    heard.map((h) => h.clip),
    ["step"],
  );
  assert.ok(heard[0].pan < 0);
  state.tick = 0;
  state.age = 2;
  step();
  assert.equal(heard.length, 1);
});
test("Scouts switch from horse to vehicle sounds on each side's own advancement", () => {
  for (const age of [5, 6]) {
    const { game, step, state, heard } = scenario();
    state.age = age;
    state.state[3] = 1;
    state.details[0] = 17;
    step();
    game.select(new Set([0]), 17, null);
    const clips = heard.map((x) => x.clip);
    assert.ok(clips.includes(age === 5 ? "gallop" : "cart"));
    assert.equal(clips.includes("neigh"), age === 5);
    const enemy = scenario();
    enemy.state.enemies = [0, 0, 0, 115, 115, 1, 0, 0];
    enemy.state.enemyInfo = [2, -1, -1];
    enemy.state.rival = [1, 0, 0, 0, 0, 0, 0, 14, 0, 0, 1, age];
    enemy.step();
    assert.ok(
      enemy.heard.some((c) => c.clip === (age === 5 ? "gallop" : "cart")),
    );
  }
});
test("steps distinguish grass, paving and wooden decks", () => {
  for (const expected of ["boards", "pave", "step"]) {
    const { step, state, heard } = scenario();
    state.age = 2;
    state.state[3] = 1;
    if (expected === "boards") {
      state.buildings = [3, 27, 0, 1];
      state.state[0] = 27;
    }
    step(false, expected === "pave");
    assert.ok(heard.some((h) => h.clip === expected));
  }
});
test("work, combat, healing, completion, alerts and training use different cues", () => {
  const { game, step, state, heard } = scenario();
  state.details[1] = 3;
  step();
  state.details[1] = 9;
  state.healing[0] = 1;
  state.buildings[3] = 1;
  step();
  state.combat[3] = 1;
  state.details[0] = 3;
  state.battle[0] = 1;
  step();
  step();
  game.result({ type: "trainingResult", result: 1 });
  assert.deepEqual(
    heard.map((h) => h.clip).sort(),
    [
      "chop2",
      "bell",
      "glass",
      "hammer",
      "horn",
      "bow",
      "flight",
      "coin",
    ].sort(),
  );
});
test("Age V volleys use the nearest musket and cannon independently, once per shot", () => {
  const { step, state, heard } = scenario();
  state.age = 4;
  for (let i = 0; i < 100; i++) {
    const k = i % 2 ? 11 : 3;
    state.state.splice(i * 4, 4, (i < 98 ? 16 : 2) * (i % 2 ? 1 : -1), 0, 0, 0);
    state.details.splice(i * 5, 5, k, 7, 0, 0, -1);
    state.combat.splice(i * 4, 4, 100, 100, 0, 0);
  }
  step(true);
  state.tick++;
  for (let i = 3; i < state.combat.length; i += 4) state.combat[i] = 1;
  step();
  state.tick++;
  step();
  assert.deepEqual(heard.map((h) => h.clip).sort(), ["cannon", "musket"]);
  assert.ok(
    heard.every((h) => h.channel === "combat" && Math.abs(h.pan) < 0.3),
  );
  assert.ok(heard.find((h) => h.clip === "musket").pan < 0);
  assert.ok(heard.find((h) => h.clip === "cannon").pan > 0);
});
