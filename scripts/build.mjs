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
const rustc =
  process.env.RUSTC || path.join(localToolchain, "cargo/bin/rustc.exe");
let compilerAvailable = true;
try {
  await access(rustc);
} catch {
  compilerAvailable = false;
}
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
      env: {
        ...process.env,
        RUSTUP_HOME:
          process.env.RUSTUP_HOME || path.join(localToolchain, "rustup"),
        CARGO_HOME:
          process.env.CARGO_HOME || path.join(localToolchain, "cargo"),
      },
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
  splitting: true,
  logLevel: "info",
});
await Promise.all(
  [
    "index.html",
    "styles.css",
    "dock.css",
    "recruitment.css",
    "simulation.wasm",
  ].map((file) => copyFile(`public/${file}`, `dist/${file}`)),
);
await cp("public/portraits", "dist/portraits", { recursive: true });
console.log("First Dawn built successfully.");
