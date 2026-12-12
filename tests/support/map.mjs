import { build } from "esbuild";
const result = await build({
  entryPoints: ["src/world/map-size.ts"],
  bundle: true,
  format: "esm",
  write: false,
  platform: "node",
});
export const { GRID_SIZE, MAP_SIZE, EDGE, HALF_MAP, cellIndex } = await import(
  "data:text/javascript;base64," +
    Buffer.from(result.outputFiles[0].text).toString("base64")
);
export const centerCell = GRID_SIZE / 2;
export function minimapPoint(box, x, z, angle = 0.24) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    size = MAP_SIZE * (Math.abs(c) + Math.abs(s));
  return [
    box.x + box.width / 2 + ((x * c + z * s) * (box.width - 2)) / size,
    box.y + box.height / 2 + ((x * s - z * c) * (box.height - 2)) / size,
  ];
}
