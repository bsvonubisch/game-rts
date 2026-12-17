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
const { clips, clipFile, GameSounds, spatial } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const camera = { target: { x: 0, z: 0 }, alpha: -Math.PI / 2, radius: 55 };
function scenario() {
  const heard = [];
  const game = new GameSounds({
    play: (cue) => heard.push(cue),
    aircraft(mixes) {
      for (const mix of mixes) heard.push({ clip: mix.engine, ...mix });
    },
    engine(volume, pan, rate) {
      if (volume) heard.push({ clip: "engine", volume, pan, rate });
    },
    flight(side, left, volume, pan) {
      if (left) heard.push({ clip: "air", side, left, volume, pan });
    },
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
    sides: [],
    rival: [1],
    rotations: [0],
    workplaces: [],
    rail: [],
    research: [],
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
test("Only live nearby planes sound, with one transition per runway stage and a quieter taxi", () => {
  const { state, step, heard } = scenario();
  state.age = 6;
  state.details = [20, 0, 0, 0, 0];
  state.state = [-9, 0, 0, 0];
  state.tick = 0;
  step();
  state.tick++;
  step();
  state.state[3] = 1;
  state.details[1] = 28;
  step();
  assert.equal(heard.length, 0);
  for (const [phase, lift] of [
    [29, 0],
    [30, 0],
    [30, 0.5],
    [1, 1],
    [32, 1],
    [33, 0.96],
    [33, 0],
    [34, 0],
    [0, 0],
  ]) {
    state.details[1] = phase;
    state.details[3] = lift;
    step();
  }
  assert.equal(heard.length, 8);
  assert.ok(heard.every((c) => c.clip === "jet" && c.pan < 0));
  assert.deepEqual(heard.map((c) => c.accent).filter(Boolean), [
    "takeoff",
    "landing",
  ]);
  assert.ok(heard[0].power < heard[1].power && heard[0].rate < heard[1].rate);
  state.details[1] = 30;
  state.state[0] = 100;
  heard.length = 0;
  step();
  assert.equal(heard.length, 0);
  state.combat[0] = 0;
  state.state[0] = 0;
  step();
  assert.ok(!heard.some((c) => c.clip === "jet"));
});

test("Rotors wind up, continue during hover and settle once without replaying on pause", () => {
  const { state, step, heard } = scenario();
  state.age = 6;
  state.details = [21, 0, 0, 0, 0];
  state.tick = 0;
  step();
  state.tick++;
  step();
  state.details[1] = 1;
  state.state[3] = 1;
  for (const lift of [0.1, 0.4, 1]) {
    state.details[3] = lift;
    step();
  }
  state.state[3] = 0;
  step(true);
  step();
  state.details[1] = 0;
  for (const lift of [0.96, 0.7, 0.4, 0, 0]) {
    state.details[3] = lift;
    step();
  }
  assert.equal(heard.length, 7);
  assert.ok(heard.every((c) => c.clip === "rotor"));
  assert.deepEqual(heard.map((c) => c.accent).filter(Boolean), [
    "heliLift",
    "heliLand",
  ]);
  assert.ok(heard[0].rate < heard[2].rate && heard[5].rate > heard[6].rate);
});

test("Air watch audio follows nearby firing, favors the nearest tower and stops on pause", () => {
  const { game, heard, step } = scenario();
  game.watchFire(70, 0);
  step();
  assert.equal(heard.length, 0);
  game.watchFire(-6, 0);
  step(true);
  step();
  assert.equal(heard.length, 0);
  game.watchFire(-9, 0);
  game.watchFire(2, 0);
  step();
  assert.deepEqual(
    heard.map((c) => c.clip),
    ["musket", "metal"],
  );
  assert.ok(
    heard.every(
      (c) => c.short && c.pan > 0 && c.channel === "combat" && c.rate > 1.2,
    ),
  );
  game.skyBurst(-4, 0);
  step();
  assert.equal(heard.length, 3);
  assert.equal(heard[2].clip, "cannon");
  assert.ok(heard[2].pan < 0 && heard[2].channel === "combat");
});
test("A mixed-age battle uses the firing army's own age for each cue", () => {
  const { state, step, heard } = scenario();
  state.enemies = [-5, 0, 0, 60, 60, 0, 0, 0, 3, 0, 0, 60, 60, 0, 0, 0];
  state.enemyInfo = [3, -1, -1, 3, -1, -1];
  state.rival = Array(16).fill(0);
  state.sides = [1, (6 << 2) | 2];
  step();
  heard.length = 0;
  state.enemies[6] = 1;
  state.enemies[14] = 1;
  step();
  const names = heard.map((s) => s.clip);
  assert.ok(names.includes("bow") && names.includes("musket"), names.join(","));
});
test("A vehicle loss sounds once and hidden rival vehicles stay quiet", () => {
  const { state, heard, step } = scenario();
  state.age = 6;
  state.details[0] = 16;
  state.enemies = [1, 0, 0, 12, 100, 0, 0, 0];
  state.enemyInfo = [7, 0, -1];
  state.rival = [1, 6];
  state.sides = [(6 << 2) | 1];
  step();
  heard.length = 0;
  state.enemies[3] = -1;
  step();
  assert.deepEqual(heard, []);
  state.combat[0] = 0;
  step();
  step();
  assert.deepEqual(
    heard.map((c) => c.clip),
    ["cannon"],
  );
});
test("Near drone strikes and interceptions sound once at the last visible position", () => {
  for (const rival of [false, true])
    for (const hit of [0, 1]) {
      const { state, heard, step } = scenario();
      if (rival) {
        state.enemies = [-6, 0, 0, 65, 65, 0, 0, 0];
        state.enemyInfo = [28, -1, -1];
      } else {
        state.details[0] = 18;
        state.state[0] = 6;
      }
      step();
      heard.length = 0;
      if (rival) state.enemies = [1000, 1000, 0, 0, 65, 0, hit, 0];
      else {
        state.state[0] = 1000;
        state.combat = [0, 65, -1, hit];
      }
      step();
      step();
      assert.deepEqual(
        heard.map((c) => c.clip),
        ["cannon"],
      );
      assert.equal(heard[0].pan < 0, rival);
    }
});
test("A strike between two rival towns plays no local warning or impact cue", () => {
  const { state, heard, step } = scenario();
  state.rivalStrikeTarget = 2;
  state.battle = Array(21).fill(0);
  state.battle[14] = 6;
  step();
  state.battle[14] = 0;
  state.battle[19] = -1;
  step();
  assert.deepEqual(heard, []);
});
test("Flight audio tracks both players, pauses, and ends once per outcome", () => {
  const { state, heard, step } = scenario();
  state.battle = [
    0, 0, 0, 0, 0, 300, 6, -24, 0, 24, 0, 0, 1, 299, 5, 24, 0, -24, 0, 0, 1,
  ];
  step();
  assert.ok(heard[0].pan < 0 && heard[1].pan > 0);
  step(true);
  assert.equal(heard.length, 2);
  state.battle[6] = 1;
  step();
  assert.ok(heard[2].pan > 0);
  state.battle[6] = state.battle[14] = 0;
  state.battle[11] = 1;
  state.battle[19] = -1;
  step();
  step();
  assert.deepEqual(
    heard.slice(4).map((c) => c.clip),
    ["cannon", "crack"],
  );
});
test("every bundled sound has a playback definition and source credit", async () => {
  const names = (await readdir("public/audio")).sort();
  assert.deepEqual(names, Object.keys(clips).map(clipFile).sort());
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
    assert.ok(clips.includes(age === 5 ? "gallop" : "engine"));
    assert.equal(clips.includes("neigh"), age === 5);
    const enemy = scenario();
    enemy.state.enemies = [0, 0, 0, 115, 115, 1, 0, 0];
    enemy.state.enemyInfo = [2, -1, -1];
    enemy.state.sides = [(age << 2) | 1];
    enemy.state.rival = [1, 0, 0, 0, 0, 0, 0, 14, 0, 0, 1, age];
    enemy.step();
    assert.ok(
      enemy.heard.some((c) => c.clip === (age === 5 ? "gallop" : "engine")),
    );
  }
});
test("Modern street traffic omits legacy cart, paving and horse cues even with an older rival", () => {
  for (const kind of [3, 11, 13, 14, 15, 16, 17]) {
    const { game, state, step, heard } = scenario();
    state.age = 6;
    state.details[0] = kind;
    state.state[3] = 1;
    state.enemies = [0, 0, 0, 115, 115, 1, 0, 0];
    state.enemyInfo = [2, -1, -1];
    state.sides = [(2 << 2) | 1];
    state.rival = [1, 0, 0, 0, 0, 0, 0, 14, 0, 0, 1, 2];
    step(false, true);
    game.select(new Set([0]), kind, null);
    assert.ok(heard.some((c) => c.clip === (kind === 3 ? "step" : "engine")));
    assert.ok(
      !heard.some((c) =>
        ["metal", "neigh", "cart", "gallop", "boards", "pave"].includes(c.clip),
      ),
    );
  }
});
test("A convoy shares one local engine that falls silent on arrival", () => {
  const { step, state, heard } = scenario();
  state.age = 6;
  for (let i = 0; i < 120; i++) {
    state.state.splice(i * 4, 4, i === 119 ? -2 : 70, 0, 0, 1);
    state.details.splice(i * 5, 5, 13 + (i % 5), 1, 0, 0, -1);
    state.combat.splice(i * 4, 4, 125, 125, -1, 0);
  }
  step(true);
  step();
  assert.equal(heard.length, 1);
  assert.equal(heard[0].clip, "engine");
  assert.ok(heard[0].pan < 0);
  for (let i = 3; i < state.state.length; i += 4) state.state[i] = 0;
  heard.length = 0;
  step();
  assert.deepEqual(heard, []);
});
test("Modern infantry hits sound shorter and higher than Industrial volleys", () => {
  for (const age of [5, 6]) {
    const { state, heard, step } = scenario();
    state.age = age;
    state.details[0] = 3;
    step(true);
    state.combat[3] = 1;
    step();
    assert.equal(heard.length, 1);
    assert.equal(!!heard[0].short, age === 6);
    assert.equal(heard[0].rate > 1.3, age === 6);
  }
});
test("research, rail travel and delivery respond to game events", () => {
  const { step, state, heard } = scenario();
  state.rail = [1, 0, 0, 3, -2, 0, 0];
  step();
  step();
  assert.equal(heard.length, 0);
  state.rail[0] = 1.5;
  step();
  state.rail[3] = 0;
  step();
  state.research = [1, -1, 2];
  step();
  step();
  assert.deepEqual(
    heard.map((h) => h.clip),
    ["metal", "bell", "glass"],
  );
});
test("working sites play their own cues and idle sites stay quiet", () => {
  for (const [kind, expected] of [
    [16, "coin"],
    [17, "gravel"],
    [18, "metal"],
    [28, null],
    [14, "boards"],
    [8, "chip"],
    [7, "chop2"],
  ]) {
    const { step, state, heard } = scenario();
    state.buildings = [kind, 0, 0, 1];
    state.workplaces = [0, 0, 0.5, -1, 0, -1, 0, -1, 0, 0];
    state.details = [1, 3, 0, 0, -2];
    step(true);
    step();
    if ([16, 17, 18].includes(kind)) assert.equal(heard.length, 0);
    state.workplaces[2] = kind === 16 ? 0 : 0.65;
    step();
    assert.deepEqual(
      heard.map((h) => h.clip),
      expected ? [expected] : [],
      "site " + kind,
    );
  }
});
test("footsteps cover the whole deck on a custom length bridge", () => {
  const { step, state, heard } = scenario();
  state.age = 2;
  state.buildings = [3, 0, 0, 1];
  state.workplaces[9] = 32;
  state.state = [14, 0, 0, 1];
  step();
  assert.ok(heard.some((h) => h.clip === "boards"));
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
