import { build } from "esbuild";
import { readFile } from "node:fs/promises";

const result = await build({
  stdin: {
    contents: `
  export * from "./src/world/world";
  export * from "./src/render/altitude";
  export * from "./src/world/river";
  export * from "./src/game/layout";
  export * from "./src/game/formations";
  export * from "./src/game/coastal";
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
export async function generate(seed, kind = "river", demo = "") {
  const bundle =
    'const location={search:"?seed=' +
    seed +
    "&map=" +
    kind +
    "&demo=" +
    demo +
    '"};\n' +
    result.outputFiles[0].text;
  return import(
    "data:text/javascript;base64," + Buffer.from(bundle).toString("base64")
  );
}
// Fixed-coordinate regression scenarios share the original benchmark valley.
// generate(0) exercises the actual balanced Splitwater skirmish.
export const world = await generate(0, "river", "modern");
export const module = await WebAssembly.compile(
  await readFile("public/simulation.wasm"),
);
export function valley(age, w = world) {
  const s = new WebAssembly.Instance(module).exports;
  s.init();
  s.set_rival_start(w.field.rivalX, w.field.rivalZ);
  for (const [z, x, end] of w.field.fronts) s.add_front(z, x, end);
  for (let i = 0; i < w.terrainBlocked.length; i++)
    if (w.terrainBlocked[i])
      s.set_blocked(i % w.GRID_SIZE, Math.floor(i / w.GRID_SIZE), 1);
  for (const z of w.fordRows) s.add_ford(w.riverX(z) - w.riverHalfWidth(z), z);
  for (const r of w.resources)
    s.add_resource(
      w.resourceKind(r.kind),
      r.x,
      r.z,
      r.radius,
      w.RESOURCE_CAPACITY[r.kind],
    );
  for (let i = 0; i < age; i++) s.dev_advance();
  return s;
}
export function read(s, name, n) {
  return Array.from(new Float32Array(s.memory.buffer, s[name](), n));
}
