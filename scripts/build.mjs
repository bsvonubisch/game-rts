import { build } from "esbuild";
import { mkdir, copyFile, access, rm, cp } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
const root = process.cwd();
const output = path.resolve(root, "dist");
if (path.dirname(output) !== root || path.basename(output) !== "dist")
  throw new Error("Invalid build output path");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await mkdir("public", { recursive: true });
const localToolchain = path.resolve(root, "../../work/toolchain");
const localCompiler = path.join(localToolchain, "cargo/bin/rustc.exe");
const hasLocalCompiler = await access(localCompiler).then(
  () => true,
  () => false,
);
const rustc = process.env.RUSTC || (hasLocalCompiler ? localCompiler : "rustc");
const local = rustc === localCompiler;
const compilerEnv = local
  ? {
      ...process.env,
      RUSTUP_HOME:
        process.env.RUSTUP_HOME || path.join(localToolchain, "rustup"),
      CARGO_HOME: process.env.CARGO_HOME || path.join(localToolchain, "cargo"),
    }
  : process.env;
const compilerAvailable =
  spawnSync(rustc, ["--version"], { env: compilerEnv }).status === 0;
if (process.env.RUSTC && !compilerAvailable)
  throw new Error("The requested RUSTC compiler is unavailable: " + rustc);
if (compilerAvailable) {
  const result = spawnSync(
    rustc,
    [
      "--edition=2021",
      "--crate-type=cdylib",
      "--target=wasm32-unknown-unknown",
      "-C",
      "opt-level=3",
      "-C",
      "panic=abort",
      "-C",
      "strip=symbols",
      "simulation/lib.rs",
      "-o",
      "public/simulation.wasm",
    ],
    {
      stdio: "inherit",
      env: compilerEnv,
    },
  );
  if (result.status !== 0) process.exit(result.status || 1);
} else {
  await access("public/simulation.wasm");
  console.log(
    "Using the checked-in WebAssembly simulation. Set RUSTC to rebuild it.",
  );
}
await build({
  entryPoints: ["src/main.ts", "src/sim.worker.ts"],
  bundle: true,
  outdir: "dist",
  format: "esm",
  target: "es2022",
  minify: true,
  sourcemap: false,
  // Keep the game and its worker self-contained. A missing shared module
  // on the static host used to prevent even the map picker from starting.
  splitting: false,
  logLevel: "info",
});
await Promise.all(
  [
    "index.html",
    "styles.css",
    "dock.css",
    "recruitment.css",
    "toolbars.css",
    "battlefields.css",
    "simulation.wasm",
  ].map((file) => copyFile(`public/${file}`, `dist/${file}`)),
);
await cp("public/portraits", "dist/portraits", { recursive: true });
await cp("public/audio", "dist/audio", { recursive: true });
console.log("First Dawn built successfully.");
