import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import "./support/output.mjs";
const base = process.env.BASE_URL || "http://127.0.0.1:4173/";
const live = process.argv.includes("--firestore");
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
const errors = [];
const players = [];
try {
  for (const side of [0, 1]) {
    const p = await browser.newPage({ viewport: { width: 1366, height: 840 } });
    players.push(p);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("error", side, e.message.slice(0, 200));
    });
    p.on("response", (response) => {
      if (response.status() >= 400)
        console.log(
          "HTTP",
          side,
          new URL(response.url()).host,
          response.status(),
        );
    });
    await p.route("https://fonts.googleapis.com/**", (r) => r.abort());
    await p.addInitScript(() => {
      window.Worker = class Observed extends Worker {
        constructor(...args) {
          super(...args);
          if (!String(args[0]).includes("sim.worker")) return;
          window.sim = this;
          window.checks = {};
          this.addEventListener("message", (e) => {
            if (e.data.type === "state") window.state = e.data;
            if (e.data.type === "peer") {
              const [n, t, h] = JSON.parse(e.data.packet);
              if (n === 0) window.checks[t] = h;
            }
          });
        }
      };
    });
  }
  const [a, b] = players;
  await a.goto(base);
  await a.click("#duel-open");
  await a.screenshot({ path: "test-results/screenshots/duel-lobby.png" });
  await a.click(live ? "#duel-host" : "#duel-code");
  await a.waitForSelector("#duel-output:visible", { timeout: 20000 });
  const code = await a.inputValue("#duel-output");
  if (live) {
    assert.ok(
      code.startsWith("https://vu-rts.web.app/#duel="),
      "Expected an encrypted Firebase invitation",
    );
    await b.goto(base + new URL(code).hash);
  } else {
    await b.goto(base);
    await b.click("#duel-open");
    await b.click("#duel-enter");
    await b.fill("#duel-input", code);
  }
  await b.click("#duel-join");
  if (!live) {
    await b.waitForSelector("#duel-output:visible", { timeout: 15000 });
    await a.fill("#duel-input", await b.inputValue("#duel-output"));
    await a.click("#duel-join");
  }
  await Promise.all(
    players.map(async (p, side) => {
      await p.waitForFunction(() => window.state?.tick > 5, null, {
        timeout: 55000,
      });
      const initial = await p.evaluate(() => [
        state.state.length / 4,
        state.buildings.length / 4,
        state.buildings[5],
        state.stock[0],
        state.rival[3],
      ]);
      console.log("initial", side, initial);
      assert.deepEqual(initial.slice(0, 3), [8, 2, side ? 84 : -84]);
      assert.equal(initial[4], 3);
      assert.equal(await p.isVisible(".dev-bar"), false);
      await p.evaluate((side) => {
        const x = state.state[0],
          z = state.state[1];
        sim.postMessage({
          type: "move",
          orders: [{ id: 0, x: side ? x - 8 : x + 8, z: z + 6 }],
        });
        if (!side)
          sim.postMessage({ type: "nearestTask", ids: [5, 6, 7], task: 1 });
        else sim.postMessage({ type: "devGrantAll" });
      }, side);
    }),
  );
  await Promise.all(
    players.map((p) =>
      p.waitForFunction(() => window.checks?.[180] !== undefined, null, {
        timeout: 40000,
      }),
    ),
  );
  const results = await Promise.all(
    players.map((p) =>
      p.evaluate(() => ({
        hashes: window.checks,
        sites: state.buildings.length / 4,
        wood: state.stock[0],
        x: state.state[0],
        task: state.details[26],
        tick: state.tick,
        status: document.querySelector("#match-status").textContent,
        errors: window.__rts.errors,
      })),
    ),
  );
  console.log(results);
  for (const t of [0, 90, 180])
    assert.equal(results[0].hashes[t], results[1].hashes[t]);
  assert.ok(results[0].x > -75 && results[1].x < 75);
  for (const result of results) assert.deepEqual(result.errors, []);
  assert.ok(results[0].sites === 2 && results[1].sites === 2);
  assert.ok(
    results[0].task > 0 && results[1].task === 0 && results[1].wood === 0,
  );
  for (const [i, p] of players.entries())
    await p.screenshot({ path: "test-results/screenshots/duel-" + i + ".png" });
  await b.close();
  await a.waitForSelector("#match-end:visible", { timeout: 22000 });
  assert.deepEqual(errors, []);
  console.log(
    live
      ? "Firestore pairing, gameplay and disconnect passed"
      : "Direct pairing, gameplay and disconnect passed",
  );
} catch (error) {
  for (const p of players)
    if (!p.isClosed())
      console.log(
        await p.evaluate(() =>
          ["#duel-info", "#match-status", "#match-result", "#load-message"].map(
            (id) => document.querySelector(id)?.textContent,
          ),
        ),
      );
  throw error;
} finally {
  await browser.close();
}
