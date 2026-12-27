import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/ui/oil-history.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const { OilHistory } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

test("oil chart samples once per game second, marks actual deliveries and shows net losses", () => {
  const h = new OilHistory();
  h.record(0, 20, 0);
  assert.equal(h.chart(), null);
  h.record(10, 19, 0);
  assert.equal(h.chart(), undefined);
  h.record(30, 18, 0);
  h.record(60, 25, 9);
  let { seconds, delta, arrivals } = h.chart();
  assert.equal(seconds, 2);
  assert.equal(delta, 5);
  assert.equal(arrivals.match(/M/g).length, 1);
  h.record(90, 17, 9);
  assert.equal(h.chart().delta, -3);
  h.record(90, 17, 9);
  assert.equal(h.chart(), undefined);
});

test("oil chart discards samples beyond one minute and clears on match reset", () => {
  const h = new OilHistory();
  for (let i = 0; i < 80; i++) h.record(i * 30, 10 + i, i < 5 ? 0 : 20);
  const c = h.chart();
  assert.equal(c.seconds, 60);
  assert.equal(c.delta, 60);
  assert.equal(c.arrivals, "");
  assert.equal(c.path.match(/L/g).length, 60);
  h.record(0, 24, 0);
  assert.equal(h.chart(), null);
  h.record(30, 24, 0);
  assert.equal(h.chart().delta, 0);
  h.clear();
  assert.equal(h.chart(), null);
});
