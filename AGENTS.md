# Working on First Dawn

Read `README.md`, then `docs/architecture.md` for the relevant subsystem. This is a desktop-browser RTS: TypeScript/Babylon renders the world; Rust/WASM owns gameplay in a 30 Hz worker.

## Where changes belong

- `src/main.ts`: startup, selection, input and frame coordination. Keep new self-contained features in their domain modules.
- `src/art/`: procedural clay models and animation.
- `src/world/`: terrain, foundations, roads and world generation.
- `src/render/`: scene views, previews, routes and health bars.
- `src/ui/`: DOM panels, badges, minimap and recruitment presentation.
- `src/game/`: shared presentation definitions and formation layout.
- `src/simulation/`: WASM API declarations and copied worker snapshots; `src/sim.worker.ts` dispatches commands.
- `simulation/`: authoritative gameplay. `navigation.rs` owns pathfinding/bridge collision; other modules are named by feature.

## Invariants

- Preserve unit/building IDs, paid recruitment costs, housing reservations and existing orders across age changes. Do not silently change packed snapshot strides; update Rust producers, TypeScript consumers and tests together.
- Copy WASM views before transferring buffers. Never transfer the WASM heap. Keep simulation work out of the rendering loop.
- World uses X/Z, +Y up, building doors on local +Z, bridges along local X. Use shared footprint/ground helpers; keep previews, models, navigation and starting buildings aligned.
- Model appearance must not create new collision rules. Keep entrances clear, preserve the last functioning storehouse, and keep towers empty until existing archers enter.
- Reuse geometry/materials and batch terrain detail. Check both WebGPU and WebGL for rendering changes.

## Validation and release

1. `npm run check` typechecks, rebuilds and runs every `tests/*.test.mjs` suite. Rust changes require the wasm target and an actual compiler; do not rely on an old binary.
2. With `npm run dev` serving the build, run browser suites for affected behavior; see `docs/development.md`. Inspect screenshots when changing artwork.
3. Use `npm run format` for TypeScript/scripts/tests and `rustfmt --edition 2021 simulation/lib.rs` for Rust. Keep changes scoped; avoid unrelated formatting churn.
4. Commit `public/simulation.wasm` with Rust changes. Generated `dist/`, `node_modules/` and `test-results/` stay ignored. Browser reports use `tests/support/output.mjs`; never write validation JSON to the root.
5. Commit and publish when authorized by the user. Main pushes deploy through GitHub Pages; verify the workflow and public startup before saying a release is live.

Keep the user informed of findings, test failures and completed releases. Do not promise pixel-perfect artwork or performance on untested hardware.
