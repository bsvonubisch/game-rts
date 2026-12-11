import { blocked, spawnPositions, resources, workerPositions } from "./world";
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
  spawn_worker: (x: number, z: number) => number;
  add_resource: (
    kind: number,
    x: number,
    z: number,
    radius: number,
    amount: number,
  ) => number;
  gather: (id: number, node: number) => number;
  build: (id: number, kind: number, x: number, z: number) => number;
  assign_build: (id: number, building: number) => number;
  stock: (kind: number) => number;
  details_ptr: () => number;
  resources_ptr: () => number;
  buildings_ptr: () => number;
  resource_count: () => number;
  building_count: () => number;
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
  const details = new Float32Array(
    api.memory.buffer,
    api.details_ptr(),
    n * 5,
  ).slice();
  const remaining = new Float32Array(
    api.memory.buffer,
    api.resources_ptr(),
    api.resource_count(),
  ).slice();
  const buildings = new Float32Array(
    api.memory.buffer,
    api.buildings_ptr(),
    api.building_count() * 4,
  ).slice();
  postMessage(
    {
      type: "state",
      state,
      details,
      remaining,
      buildings,
      stock: [api.stock(0), api.stock(1)],
      tick,
    },
    [state.buffer, details.buffer, remaining.buffer, buildings.buffer],
  );
}
function reset(count: number) {
  api.init();
  for (let z = 0; z < 56; z++)
    for (let x = 0; x < 56; x++)
      if (blocked[z * 56 + x]) api.set_blocked(x, z, 1);
  for (const p of spawnPositions(count)) api.spawn(p.x, p.z);
  if (count === 24) for (const p of workerPositions) api.spawn_worker(p.x, p.z);
  for (const r of resources)
    api.add_resource(
      r.kind === "tree" ? 0 : 1,
      r.x,
      r.z,
      r.radius,
      r.kind === "tree" ? 120 : 240,
    );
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
  if (m.type === "gather") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.gather(id, m.node);
    postMessage({ type: "gathered", accepted, total: m.ids.length });
  }
  if (m.type === "build") {
    if (paused) {
      postMessage({ type: "built", id: -7 });
      return;
    }
    const id = api.build(m.ids[0] ?? -1, m.kind, m.x, m.z);
    if (id >= 0) for (const unit of m.ids.slice(1)) api.assign_build(unit, id);
    api.step(0);
    snapshot();
    postMessage({ type: "built", id });
  }
  if (m.type === "assignBuild") {
    let accepted = 0;
    for (const id of m.ids) accepted += api.assign_build(id, m.building);
    postMessage({ type: "builders", accepted });
  }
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
