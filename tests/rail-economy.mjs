// Optional ten-minute economic comparison. Run with node tests/rail-economy.mjs
// after building. Keep both warehouse sites, the same reserves and the same
// processing and trade orders. Only rail-enabled towns pay for the pier.
import { generate, valley } from "./support/battlefield.mjs";
import { catalog } from "../scripts/support/roster.mjs";
import assert from "node:assert/strict";
const seconds = 600;
const snapshot = (s) => Array.from({ length: 8 }, (_, k) => s.stock(k));
const maps = ["plains", "coast", "river", "triad", "crossroads"];

for (const age of [5, 6])
  for (const kind of maps) {
    const map = await generate(3279527557, kind);
    for (const mode of ["trucks", "rail", "mixed"]) {
      const plan = map.layoutOnMap(catalog.townLayout(age), map.field);
      const s = valley(age, map);
      s.restore_technologies(plan.technologies);
      const depots = [];
      for (const b of plan.buildings) {
        if (mode === "trucks" && (b.kind === 28 || b.kind === 29)) continue;
        const id = s.restore_building(
          b.kind,
          b.x,
          b.z,
          b.rotation,
          1,
          1,
          b.span ?? 0,
        );
        assert.ok(id >= 0);
        if (b.kind === 28) depots.push(id);
        if (b.mineLevel) s.restore_mine_level(id, b.mineLevel);
        if (b.routes)
          b.routes.forEach(
            (route, i) => route && s.set_trade_route(id, i, ...route),
          );
      }
      s.enable_raids(0);
      s.dev_prepare_town();
      assert.equal(s.grid_info(0), 24);
      if (age === 6) s.dev_rail_army();
      const initial = [1000, 800, 300, 400, 180, 200, 350, 200];
      initial.forEach((v, k) => s.dev_grant(k, v));
      if (depots.length)
        assert.equal(
          s.freight_order(
            depots[0],
            0,
            age === 6 ? 6 : 3,
            age === 6 ? 400 : 300,
            0,
          ),
          1,
        );
      const vacancies = s.dev_staff_layout(mode === "rail" ? 0 : 1);
      s.step(0);
      const trucks = Array.from(
        { length: s.unit_count() },
        (_, i) =>
          new Float32Array(s.memory.buffer, s.details_ptr() + 20 * i, 1)[0],
      ).filter((k) => k === 13).length;
      const time = performance.now();
      let idle = 0,
        short = 0,
        minimum = Infinity;
      for (let i = 0; i < seconds; i++) {
        for (let j = 0; j < 30; j++) s.step(1 / 30);
        if (age === 6) {
          minimum = Math.min(minimum, s.grid_info(1));
          if (s.grid_info(1) < s.grid_info(2)) short++;
        }
        const d = new Float32Array(
          s.memory.buffer,
          s.details_ptr(),
          5 * s.unit_count(),
        );
        for (let j = 0; j < d.length; j += 5)
          if (d[j] === 1 && d[j + 1] === 0) idle++;
      }
      const stepMs = +((performance.now() - time) / (seconds * 30)).toFixed(3);
      const loads =
        depots.reduce(
          (sum, id) =>
            sum +
            new Float32Array(
              s.memory.buffer,
              s.rail_report_ptr() + 16 * id,
              4,
            )[3],
          0,
        ) / 2;
      const lots = s.freight_info(10);
      const net = snapshot(s).map((v, k) => Math.round(v - initial[k]));
      const row = {
        age,
        kind,
        mode,
        vacancies,
        trucks,
        lots,
        loads,
        linked: s.grid_info(13),
        oilDelivered: Math.round(s.grid_info(10)),
        steamOil: s.grid_info(11),
        minMW: age === 6 ? +minimum.toFixed(1) : null,
        outageSeconds: short,
        net,
        idle: +(idle / seconds).toFixed(1),
        stepMs,
      };
      console.log(JSON.stringify(row));
      assert.equal(vacancies, 0);
      if (depots.length) {
        assert.equal(lots, 100);
        assert.ok(loads > 0);
        assert.equal(row.linked, 2);
        assert.ok(row.oilDelivered > 0);
        if (age === 5) assert.ok(row.steamOil > 0);
        else assert.equal(short, 0);
      } else {
        assert.equal(row.oilDelivered, 0);
        if (age === 6) assert.ok(short > 0);
        assert.equal(lots, 0);
      }
    }
  }
