import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const b = await build({
  entryPoints: ["src/game/activity.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { ActivityHistory } = await import(
  "data:text/javascript;base64," +
    Buffer.from(b.outputFiles[0].text).toString("base64")
);
test("activity log records transitions once, ignores relocation/age upgrades, and resets cleanly", () => {
  const log = new ActivityHistory(),
    unit = (k) => ["Warrior", "Worker"][k],
    building = (k) => ["House", "Storehouse"][k],
    f = (a) => Float32Array.from(a);
  const update = (tick, hp, progress, buildingHp = 240, x = 0) =>
    log.update(
      tick,
      f([hp, 100, 0, 0]),
      f([0, 0, 0, 0, 0]),
      f([0, x, 0, progress]),
      f([buildingHp, 240]),
      unit,
      building,
    );
  update(0, 100, 1);
  assert.equal(log.events.length, 0);
  update(30, 0, 1);
  assert.equal(log.events.at(-1).text, "Warrior lost");
  update(31, 0, 1);
  assert.equal(log.events.length, 1);
  update(60, 100, 1);
  assert.equal(log.events.at(-1).text, "Warrior created");
  update(90, 100, 1, 240, 12);
  assert.equal(log.events.length, 2);
  update(120, 100, -1, 0);
  assert.equal(log.events.at(-1).text, "House destroyed");
  update(150, 100, 0.2);
  update(180, 100, 1);
  assert.equal(log.events.at(-1).text, "House constructed");
  update(210, 100, -1, 240);
  assert.equal(log.events.at(-1).text, "House demolished");
  update(0, 100, 1);
  assert.equal(log.events.length, 0);
});
test("The log records a rival age exactly once, with no phantom event on reset", () => {
  const h = new ActivityHistory(),
    f = new Float32Array();
  const run = (tick, rival) =>
    h.update(tick, f, f, f, f, String, String, 0, rival).added;
  assert.equal(run(0, 0).length, 0);
  assert.equal(run(3000, 1)[0].text, "Rival settlement reached the Bronze Age");
  assert.equal(run(3100, 1).length, 0);
  assert.equal(run(0, 0).length, 0);
});
