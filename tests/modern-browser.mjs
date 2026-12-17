import { catalog } from "../scripts/support/roster.mjs";
import { useTool } from "./support/toolbar.mjs";
import { ageTown } from "./support/age-town.mjs";
import { chromium } from "playwright";
import { browserExecutable } from "./support/browser.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: browserExecutable,
  headless: true,
});
try {
  for (const mode of ["gpu", "gl"]) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(16000);
    const { errors, shot, pan, select, workers, build } = await ageTown(
      p,
      mode,
      5,
      "modern",
      12,
    );
    try {
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off");
      await p.waitForFunction(() => window.__rts?.ready);
      await p.evaluate(() => {
        const key = "first-dawn.layout.v1";
        const town = JSON.parse(localStorage.getItem(key));
        town.technologies = 2 ** 37 - 1;
        for (const [kind, x, z] of [
          [22, 0, 28],
          [15, 10, 28],
        ])
          town.buildings.push({
            kind,
            x,
            z,
            rotation: 0,
            progress: 1,
            health: 1,
          });
        localStorage.setItem(key, JSON.stringify(town));
      });
      await useTool(p, "#dev-load-layout");
      await p.uncheck("#layout-with-staff");
      await p.click("#layout-accept");
      await p.waitForFunction(() => window.__rts.age === 5);
      await useTool(p, "#dev-all");
      // Legacy layouts are translated to the island's home bank on load.
      const offset = await p.evaluate(() => {
        const store = window.__rts.buildings.find((b) => b.kind === 1);
        return { x: store.x + 10, z: store.z + 2 };
      });
      const center = (x, z) => pan(x + offset.x, z + offset.z);
      const place = (name, x, z) => build(name, x + offset.x, z + offset.z);
      const site = (kind) =>
        p.evaluate(
          (kind) => window.__rts.buildings.find((b) => b.kind === kind).id,
          kind,
        );
      await center(-10, 6);
      assert.equal(
        await p.evaluate(() => window.__rts.inspectSight(96, -96)),
        0,
      );
      const radar = await place("radar", -18, -12);
      await p.waitForFunction(() => window.__rts.inspectSight(96, -96) === 2);
      await p.keyboard.press("Escape");
      await select(radar);
      assert.match(await p.innerText("#building-name"), /Radar station/);
      await shot("industrial-radar");
      await select(await site(4));
      await p.click("#advance-age");
      await p.waitForFunction(() => window.__rts.age === 6, null, {
        timeout: 35000,
      });
      assert.ok(await p.isDisabled("#dev-advance"));
      await select(radar);
      await shot("modern-radar");
      await workers();
      await center(-6, 21);
      await place("power", 0, 12);
      await p.keyboard.press("Escape");
      await select(await site(32));
      assert.match(await p.innerText("#grid-status"), /MW/);
      await shot("power");
      await select(await site(22));
      assert.match(await p.innerText("#training-status"), /Power \+25%/);
      assert.match(await p.innerText("#train-tractor"), /Freight truck/);
      assert.match(await p.innerText("#building-name"), /Vehicle plant/);
      assert.match(await p.innerText("#train-carriage"), /Armored carrier/);
      assert.match(await p.innerText("#train-heavy"), /Tank/);
      await shot("vehicle-plant");
      await select(await site(15));
      assert.match(await p.innerText("#building-name"), /Research campus/);
      assert.ok(await p.isVisible("#research-37"));
      assert.ok(await p.isVisible("#research-38"));
      await shot("academy");
      assert.ok(await p.isHidden("#train-drone"));
      await center(10, 50);
      const airport = await place("airport", 10, 50);
      await p.keyboard.press("Escape");
      await select(airport);
      assert.match(await p.innerText("#building-name"), /Airport/);
      assert.match(await p.innerText("#energy summary"), /Low power/);
      assert.match(await p.innerText("#train-drone"), /Strike drone/);
      await p.click("#train-drone");
      await shot("airport");
      await p.waitForFunction(() =>
        window.__rts.units.some((u) => u.kind === 18),
      );
      await p.keyboard.press("Escape");
      await p.waitForTimeout(300);
      const drone = await p.evaluate(() =>
        window.__rts.units.find((u) => u.kind === 18),
      );
      await p.mouse.click(drone.screenX, drone.screenY);
      await p.waitForFunction(
        () =>
          document
            .querySelector("#unit-title")
            .innerText.toLowerCase()
            .includes("strike drone"),
        null,
        { timeout: 3500 },
      );
      const goal = await p.evaluate(
        (o) => window.__rts.project(o.x + 12, o.z + 39),
        offset,
      );
      await p.mouse.click(goal.x, goal.y, { button: "right" });
      await p.waitForFunction(
        (o) =>
          window.__rts.units.some(
            (u) =>
              u.kind === 18 && Math.hypot(u.x - 12 - o.x, u.z - 39 - o.z) < 2,
          ),
        offset,
        { timeout: 5000 },
      );
      await shot("drone");
      await useTool(p, "#dev-save-layout");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          JSON.parse(localStorage.getItem("first-dawn.layout.v1")).age === 6,
      );
      await useTool(p, "#dev-load-layout");
      await p.check("#layout-match-rival");
      await p.click("#layout-accept");
      await p.waitForFunction(
        () =>
          window.__rts.inspectCombat().rival.at(-1) === 6 &&
          window.__rts.buildings.some((b) => b.kind === 32),
        null,
        { timeout: 30000 },
      );
      // Enter the optional demo in the same profile to catch accidental
      // overwrites of a real, previously saved settlement.
      const saved = await p.evaluate(() =>
        localStorage.getItem("first-dawn.layout.v1"),
      );
      // Run the 400-unit demo in real time, without the 12x progression clock.
      await p.unroute("**/sim.worker.js*");
      await p.goto("http://127.0.0.1:4173/?seed=0&raids=off&demo=modern");
      await p.waitForFunction(
        () => window.__rts?.ready && window.__rts.units.length === 400,
        null,
        { timeout: 60000 },
      );
      const demo = await p.evaluate(() => {
        const g = window.__rts;
        const workplace = g.inspectWorkplaces();
        return {
          saved: localStorage.getItem("first-dawn.layout.v1"),
          buildings: g.buildings.length,
          types: new Set(g.buildings.map((b) => b.kind)).size,
          roles: new Set(g.units.map((u) => u.kind)).size,
          guards: g.units.filter((u) => u.inTower).length,
          assignments: g.buildings.map((b) => [
            b.kind,
            ...Array.from(workplace.slice(b.id * 10, b.id * 10 + 10)),
          ]),
          rival: g.inspectCombat().rival.at(-1),
        };
      });
      // Automated sites have no crew. Verify each workplace, so a
      // crew at the wrong site cannot cancel out a vacancy elsewhere.
      const { assignments, ...summary } = demo;
      const crew = new Set();
      for (const [kind, ...row] of assignments) {
        const assigned = [1, 3, 5, 7]
          .map((slot) => row[slot])
          .filter((id) => id >= 0);
        const capacity = catalog.workplace(kind)
          ? catalog.staffing(kind, row, 0).capacity
          : 0;
        assert.equal(assigned.length, capacity, catalog.buildingLabel(kind, 6));
        for (const id of assigned) {
          assert.ok(!crew.has(id), "a worker cannot staff two sites");
          crew.add(id);
        }
      }
      assert.equal(crew.size, 47);
      assert.deepEqual(summary, {
        saved,
        buildings: 256,
        types: catalog.BUILDINGS.length,
        roles: 15,
        guards: 20,
        rival: 6,
      });
      assert.equal(
        await p.evaluate(() => window.__rts.inspectSight(96, -96)),
        2,
      );
      await shot("city");
      await p.mouse.click(720, 470);
      await p.keyboard.press("F2");
      await p.waitForFunction(
        () =>
          window.__rts.inspectAudio().loaded ===
          window.__rts.inspectAudio().total,
      );
      const target = await p.evaluate(() => window.__rts.project(-26, 12));
      await p.mouse.click(target.x, target.y, { button: "right" });
      await p.waitForFunction(() => window.__rts.inspectAudio().engine > 0);
      assert.equal(
        (await p.evaluate(() => window.__rts.inspectAudio())).failed,
        0,
      );
      assert.deepEqual(errors, []);
      console.log(
        "Modern progression, power, research, restore, rival and 400-unit demo passed",
        mode,
      );
    } catch (e) {
      console.log(await p.evaluate(() => window.__rts?.inspectAudio()));
      await shot("failure");
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
