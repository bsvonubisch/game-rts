import { existsSync } from "node:fs";
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
// Undefined uses Playwright's installed Chromium on non-Windows machines.
export const browserExecutable =
  process.env.BROWSER_EXECUTABLE ||
  (process.platform === "win32" && existsSync(edge) ? edge : undefined);
