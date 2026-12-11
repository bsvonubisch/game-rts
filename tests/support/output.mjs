import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const resultsDirectory = fileURLToPath(
  new URL("../../test-results/", import.meta.url),
);
await mkdir(path.join(resultsDirectory, "screenshots"), { recursive: true });
export function reportPath(name) {
  if (name !== path.basename(name) || !name.endsWith(".json"))
    throw new Error("A report must be a JSON filename within test-results");
  return path.join(resultsDirectory, name);
}
