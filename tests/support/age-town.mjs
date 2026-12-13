import { useTool } from "./toolbar.mjs";
import { minimapPoint } from "./map.mjs";
import assert from "node:assert/strict";
export async function ageTown(p, mode, age, labelPrefix, speed = 6) {
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  if (mode === "gl")
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "gpu", { value: undefined }),
    );
  // An isolated browser profile with a settled town with a hall, a workshop and a lodge.
  await p.addInitScript((age) => {
    if (new URL(location.href).searchParams.get("demo") === "modern") return;
    const buildings = [
      [0, -19, -1],
      [1, -10, -2],
      [0, -27, -1],
      [2, 8, -2],
      [3, 27 + Math.sin(13 * 0.065) * 5, 13],
      [4, -10, 12],
      [age === 1 ? 9 : 12, -28, 8],
      [7, -14, 34],
    ].map(([kind, x, z]) => ({
      kind,
      x,
      z,
      rotation: 0,
      progress: 1,
      health: 1,
    }));
    localStorage.setItem(
      "first-dawn.layout.v1",
      JSON.stringify({ version: 1, age, buildings }),
    );
  }, age);
  await p.route("**/sim.worker.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        "const timer=globalThis.setInterval;globalThis.setInterval=(cb,ms)=>timer(()=>{for(let i=0;i<" +
        speed +
        ";i++)cb()},ms);\n" +
        (await response.text()),
    });
  });
  const shot = async (label) => {
    await p.waitForTimeout(260);
    await p.screenshot({
      path:
        "test-results/screenshots/" +
        labelPrefix +
        "-" +
        label +
        "-" +
        mode +
        ".png",
    });
  };
  const pan = async (x, z) => {
    const b = await p.locator("#minimap").boundingBox();
    await p.mouse.click(...minimapPoint(b, x, z));
    await p.waitForTimeout(750);
  };
  const at = (x, z) =>
    p.evaluate(([x, z]) => window.__rts.project(x, z), [x, z]);
  const workers = async () => {
    await p.keyboard.press("Escape");
    await p.keyboard.press("F1");
  };
  const select = async (id, button = "left") => {
    const b = await p.evaluate(
      (id) =>
        window.__rts.selectableBuildings.find((b) => b.key === "built:" + id),
      id,
    );
    await p.mouse.click(b.screenX, b.screenY, { button });
    if (button === "left")
      await p.waitForFunction(
        (id) => window.__rts.selectedBuilding === "built:" + id,
        id,
        { timeout: 3500 },
      );
  };
  const build = async (name, x, z) => {
    await workers();
    const id = await p.evaluate(() => window.__rts.buildings.length);
    await useTool(p, "#build-" + name);
    const a = await at(x, z);
    await p.mouse.move(a.x, a.y);
    await p.waitForTimeout(160);
    const placement = await p.evaluate(() => window.__rts.placement);
    assert.ok(placement?.valid, name + " " + JSON.stringify(placement));
    await p.mouse.click(a.x, a.y);
    await p.waitForFunction(
      (id) => window.__rts.buildings[id]?.progress === 1,
      id,
      { timeout: 18000 },
    );
    return id;
  };
  const train = async (id, name, kind) => {
    await select(id);
    const btn = p.locator("#train-" + name);
    await btn.locator("img").waitFor();
    const index = await p.evaluate(() => window.__rts.units.length);
    await shot(name);
    await btn.click();
    await p.waitForFunction(
      (kind) => window.__rts.units.at(-1)?.kind === kind,
      kind,
      { timeout: 10000 },
    );
    await p.keyboard.press("Escape");
    return index;
  };

  const attackOutpost = async (unit) => {
    await pan(-24, 17);
    const siege = await p.evaluate((id) => window.__rts.units[id], unit);
    await p.mouse.click(siege.screenX, siege.screenY);
    await p.waitForFunction((id) => window.__rts.selected.includes(id), unit, {
      timeout: 3500,
    });
    // The practice target is across the fog boundary. Hidden HP (-1)
    // is not damage, and a blind click gives a movement order.
    const fog =
      (await p.locator("#dev-fog").getAttribute("aria-pressed")) === "true";
    if (fog) await useTool(p, "#dev-fog");
    await useTool(p, "#dev-enemy-kind", "8");
    await useTool(p, "#dev-enemy");
    // Both the rival storehouse and practice outpost use kind 8. Only
    // the practice target has the marker activity.
    const marker = await p.waitForFunction(() => {
      const { rival, enemies } = window.__rts.inspectCombat();
      for (let at = 0; at < enemies.length; at += 8) {
        if (rival[7 + at / 2] === 15)
          return { at, x: enemies[at], z: enemies[at + 1] };
      }
    });
    const { at, x, z } = await marker.jsonValue();
    await pan(x, z);
    const post = await p.evaluate(
      ([x, z]) => window.__rts.projectWorld(x, 1.35, z),
      [x, z],
    );
    await p.mouse.click(post.x, post.y, { button: "right" });
    await p.waitForFunction(
      (at) => {
        const hp = window.__rts.inspectCombat().enemies[at + 3];
        return hp >= 0 && hp < 420;
      },
      at,
      { timeout: 18000 },
    );
    await p.mouse.move(700, 650);
    await shot("outpost");
    await p.waitForFunction(
      (at) => {
        // The rival can immediately reuse the slot after the marker dies.
        const { rival, enemies } = window.__rts.inspectCombat();
        return enemies[at + 3] === 0 || rival[7 + at / 2] !== 15;
      },
      at,
      { timeout: 7000 },
    );
    if (fog) await useTool(p, "#dev-fog");
  };
  return {
    errors,
    shot,
    pan,
    at,
    workers,
    select,
    build,
    train,
    attackOutpost,
  };
}
