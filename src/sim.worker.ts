import { blocked, spawnPositions } from "./world";
type API = {
  memory: WebAssembly.Memory;
  init: () => void;
  set_blocked: (x: number, z: number, v: number) => void;
  spawn: (x: number, z: number) => number;
  move_unit: (id: number, x: number, z: number, append: number) => number;
  stop_unit: (id: number) => void;
  step: (dt: number) => void;
  state_ptr: () => number;
  unit_count: () => number;
};
let api: API;
let paused = false;
let tick = 0;
function snapshot() {
  const n = api.unit_count();
  const state = new Float32Array(
    api.memory.buffer,
    api.state_ptr(),
    n * 4,
  ).slice();
  postMessage({ type: "state", state, tick }, [state.buffer]);
}
function reset(count: number) {
  api.init();
  for (let z = 0; z < 56; z++)
    for (let x = 0; x < 56; x++)
      if (blocked[z * 56 + x]) api.set_blocked(x, z, 1);
  for (const p of spawnPositions(count)) api.spawn(p.x, p.z);
  tick = 0;
  api.step(0);
  snapshot();
}
onmessage = (e: MessageEvent) => {
  if (!api) return;
  const m = e.data;
  if (m.type === "move") {
    let accepted = 0;
    for (const order of m.orders)
      accepted += api.move_unit(order.id, order.x, order.z, m.append ? 1 : 0);
    postMessage({ type: "orders", accepted, total: m.orders.length });
  }
  if (m.type === "stop") for (const id of m.ids) api.stop_unit(id);
  if (m.type === "reset") {
    paused = false;
    reset(m.count);
  }
  if (m.type === "pause") paused = m.paused;
};
try {
  const response = await fetch("./simulation.wasm");
  if (!response.ok) throw new Error("Simulation could not be loaded");
  const result = await WebAssembly.instantiate(await response.arrayBuffer());
  api = result.instance.exports as unknown as API;
  reset(24);
  postMessage({ type: "ready" });
  setInterval(() => {
    if (!paused) {
      const start = performance.now();
      api.step(1 / 30);
      tick++;
      snapshot();
      if (tick % 30 === 0)
        postMessage({ type: "timing", ms: performance.now() - start });
    }
  }, 1000 / 30);
} catch (error) {
  postMessage({ type: "error", message: String(error) });
}
