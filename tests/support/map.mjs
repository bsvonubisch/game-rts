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
export function minimapPoint(box, x, z, north = "↑") {
  const [right, up] = {
    "↑": [x, z],
    "←": [-z, x],
    "↓": [-x, -z],
    "→": [z, -x],
  }[north];
  return [
    box.x + box.width / 2 + (right * (box.width - 2)) / MAP_SIZE,
    box.y + box.height / 2 - (up * (box.height - 2)) / MAP_SIZE,
  ];
}

export async function clickMinimap(page, x, z) {
  const box = await page.locator("#minimap").boundingBox();
  const north = await page.locator("#north-pointer").textContent();
  await page.mouse.click(...minimapPoint(box, x, z, north));
}
