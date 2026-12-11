# First Dawn — RTS prototype

A playable, stylized 3D Stone Age battlefield. This first milestone includes a settlement, woodland, a river crossing, 24 controllable warriors, formation movement, and a 200-unit stress mode.

![First Dawn battlefield](docs/preview.png)

## Play

Use a desktop browser with hardware acceleration enabled. WebGPU is preferred; WebGL is the fallback.

| Action | Control |
| --- | --- |
| Select a warrior | Left click |
| Select a group | Drag with the left mouse button |
| Add/remove a warrior | Shift + click |
| Add to a selection | Shift + drag |
| Select every warrior | F2 or Select all |
| Move | Right click on the terrain, or M then left click |
| Queue another destination | Shift + right click |
| Stop selected units | X |
| Focus the camera on the selection | Space |
| Pan | WASD or arrow keys |
| Rotate | Q / E, or drag with the middle mouse button |
| Tilt | Drag vertically with the middle mouse button |
| Zoom | Mouse wheel |
| Move camera on the map | Click the minimap |
| Save / recall a group | Ctrl + 1–9 / 1–9 |
| Pause or resume movement | P |
| Clear selection / cancel move mode | Escape |
| Show controls | H or the question-mark button |

Choose Grid, Line, or Wedge in the Orders panel. A gold ground ring marks each selected warrior. The 200-unit button resets the battlefield into a larger-army test; Reset restores the original 24 units.

## Run locally

Requires Node.js 20 or later.

```sh
npm ci
npm run build
npm run dev
```

Open http://127.0.0.1:4173. The server binds to this computer only. The game must be served over HTTP or HTTPS because its worker and WebAssembly module cannot load through a file:// URL.

On Windows, you can also open `Play First Dawn.cmd`. It installs dependencies and builds the game if needed, then starts the local server.

## Architecture

- TypeScript and Babylon.js render the 3D world and manage camera, selection, and interface controls.
- A Rust simulation compiled to WebAssembly runs in a dedicated Web Worker at 30 updates per second.
- The worker copies compact position snapshots to the renderer. The renderer interpolates between snapshots.
- Grid-based A* routes around buildings, rocks, trees, and the river. Diagonal corner-cutting is forbidden, and the ford is traversable.
- Unit separation reduces overlap; destination assignment reduces crossing within formations.
- Units use shared mesh instances. Scene geometry is procedural, with no external model or image assets.
- Commands are separated from rendering so future economy, combat, AI, and multiplayer can reuse the simulation.

Source locations: `src/main.ts` (scene and controls), `src/world.ts` (terrain and obstacles), `src/sim.worker.ts` (simulation bridge), `simulation/lib.rs` (Rust movement), and `public/` (interface and precompiled WebAssembly).

## Rebuild Rust

The compiled `public/simulation.wasm` is included so the browser build does not require a Rust installation. During development, the build script also discovers the project-local toolchain under `../../work/toolchain`.

To rebuild elsewhere, install the `wasm32-unknown-unknown` target and set `RUSTC` to the absolute path of your Rust compiler, or compile manually:

```sh
rustup target add wasm32-unknown-unknown
rustc --edition=2021 --crate-type=cdylib --target=wasm32-unknown-unknown -C opt-level=3 -C panic=abort simulation/lib.rs -o public/simulation.wasm
npm run build
```

## Validation

```sh
npm run typecheck
npm test
```

With the local preview running, use `npm run test:browser` for automated gameplay checks. The browser test uses installed Microsoft Edge on Windows. On other platforms, run `npx playwright install chromium` first, or set `BROWSER_EXECUTABLE` to an installed Chromium-based browser. Set `BASE_URL` to test a different preview address. Test screenshots are written to `.test-artifacts/`.

The eight simulation tests cover exact arrival, wall routing, unreachable destinations, queued waypoints, stop behavior, bounds/invalid input, movement of 200 units, and a regression for units crowding shared waypoints. `validation.json` records browser interaction checks and an observed performance sample. Browser measurements are specific to the test environment, not a guarantee for other hardware.

## Scope and next milestone

This is a movement sandbox. Combat, gathering, construction, fog of war, opponents, age advancement, saved games, and multiplayer are future milestones. Movement is ground-based; formations may temporarily break around obstacles. The next milestone is worker gathering and building placement on this battlefield.

The interface requests optional fonts from Google Fonts and has local system-font fallbacks. All gameplay logic and models are served with the game.
