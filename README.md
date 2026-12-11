# First Dawn — RTS prototype

A playable, stylized 3D Stone Age settlement. Milestone 0.3 adds selectable building stats, training grounds, recruitable warriors and horse riders, renewable trees, permanent stone depletion, and a contextual interface. Start with six workers and 24 warriors, gather wood and stone, build a settlement, and expand your army.

![First Dawn battlefield](docs/preview.png)

## Play

Use a desktop browser with hardware acceleration enabled. WebGPU is preferred; WebGL is the fallback.

| Action                             | Control                                                          |
| ---------------------------------- | ---------------------------------------------------------------- |
| Select a unit or building          | Left click                                                       |
| Select a group                     | Drag with the left mouse button                                  |
| Add/remove a warrior               | Shift + click                                                    |
| Add to a selection                 | Shift + drag                                                     |
| Select all workers                 | F1 or Workers                                                    |
| Select all combat units            | F2 or Army (includes horse riders)                               |
| Gather wood / stone                | Select workers, then right-click a tree / stone deposit          |
| Place a building                   | Select workers, choose a building, then click clear ground       |
| Train a unit                       | Select completed Training grounds, then choose a recruit         |
| Cycle workers by activity          | Click Idle workers, Woodcutters, or Stone workers in the top bar |
| Cancel building placement          | Escape or right click                                            |
| Resume or help construction        | Select workers, then right-click an unfinished building          |
| Move                               | Right click on the terrain, or M then left click                 |
| Queue another destination          | Shift + right click                                              |
| Stop selected units                | X                                                                |
| Focus the camera on the selection  | Space                                                            |
| Pan                                | WASD or arrow keys                                               |
| Rotate                             | Q / E, or drag with the middle mouse button                      |
| Tilt                               | Drag vertically with the middle mouse button                     |
| Zoom                               | Mouse wheel                                                      |
| Move camera on the map             | Click the minimap                                                |
| Save / recall a group              | Ctrl + 1–9 / 1–9                                                 |
| Pause or resume movement           | P                                                                |
| Clear selection / cancel move mode | Escape                                                           |
| Show controls                      | H or the question-mark button                                    |

Choose Grid, Line, or Wedge in the Orders panel. A gold ground ring marks each selected unit. Workers wear amber clothing and carry axes; warriors wear teal and carry spears and shields. The 200-unit button resets the battlefield into an army test; Reset restores the settlement with six workers, 24 warriors, and empty resource stocks.

The minimap stays at the top left. Resource totals and worker activity counts are in the top bar. Selection details and contextual controls appear on the right only when something is selected: Orders for combat units, construction for workers, and recruitment for training grounds. Starting and newly built buildings show their name above the model only when selected. The introductory help panel stays closed until opened with Help.

## Gather and build

Start with zero resources. Assign some workers to trees and others to stone deposits. Workers carry up to ten resources per trip and automatically deliver them to the starting camp stockpile before returning to work. Only delivered resources can be spent. Nearby deposits of the same kind are sought when a node is exhausted. Stop or move orders interrupt work; any carried resources remain with the worker until a later gathering order sends them to deliver.

| Building         | Cost                | Purpose                                                                         |
| ---------------- | ------------------- | ------------------------------------------------------------------------------- |
| Hut              | 40 wood + 20 stone  | A new home in the settlement; housing effects are not implemented yet           |
| Storehouse       | 60 wood + 30 stone  | An additional drop-off point; workers choose a nearby reachable completed depot |
| Training grounds | 100 wood + 60 stone | Trains warriors and horse riders after construction completes                   |

Select workers to see the construction buttons. A green footprint marks a valid site, while red indicates blocked terrain, units, the camp stockpile, or unavailable resources. Costs are deducted once when a foundation is accepted. Workers must reach the site to build, and additional workers speed up construction. Foundations block movement immediately. If construction is interrupted, right-click the foundation with workers selected to resume. Escape cancels an unplaced preview; placed buildings cannot yet be canceled or demolished.

Click any building to see its purpose, construction progress, cost, builders, build time, and footprint. Camp and storehouse stats also show the shared settlement stock. Selecting a building leaves its workers' jobs running.

Each tree holds 300 wood and each stone deposit holds 800 stone. Extra groves and quarry clusters provide more resources across the map. Trees lose foliage while harvested; stone deposits shrink and break into smaller pieces. Exhausted stone disappears permanently. Depleted trees leave a stump, then grow through sapling and young-tree stages over 60 simulation seconds before restoring their wood. Regrowth waits if a unit occupies the tree's footprint. Building over a stump clears it permanently. Navigation and the minimap update with depletion and regrowth.

## Train units

| Recruit     | Cost               | Training time | Movement speed         |
| ----------- | ------------------ | ------------- | ---------------------- |
| Warrior     | 20 wood + 10 stone | 8 seconds     | 5.2 world units/second |
| Horse rider | 40 wood + 20 stone | 14 seconds    | 8 world units/second   |

Training grounds accept up to five queued recruits. Costs are paid on enqueue; Cancel last recruit refunds its full cost. Training pauses with the game. A finished recruit waits for a clear exit before spawning, and new units join the army without interrupting existing selections, control groups, or worker jobs. The shared unit limit is 512, including reserved queue slots. Horse riders have distinct mounted models, four animated horse legs, and wider separation. They follow combat-unit selection and movement controls; combat itself is still a future milestone.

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
- Grid-based A\* routes around buildings, rocks, trees, and the river. Diagonal corner-cutting is forbidden, and the ford is traversable.
- Unit separation reduces overlap; destination assignment reduces crossing within formations.
- Units use shared mesh instances. Scene geometry is procedural, with no external model or image assets.
- Resource inventories, regrowth, gathering, delivery, construction, recruitment queues, and costs are authoritative in the Rust simulation.
- Commands are separated from rendering so future combat, AI, and multiplayer can reuse the simulation.

Source locations: `src/main.ts` (scene and controls), `src/world.ts` (terrain and resources), `src/economy-view.ts` (worker and building models), `src/resource-view.ts` (harvest and growth stages), `src/horse-view.ts` (horse model), `src/sim.worker.ts` (simulation bridge), `simulation/lib.rs` (movement), `simulation/economy.rs` (economy and construction), `simulation/training.rs` (recruitment), and `public/` (interface and precompiled WebAssembly).

## Rebuild Rust

The compiled `public/simulation.wasm` is included so the browser build does not require a Rust installation. During development, the build script also discovers the project-local toolchain under `../../work/toolchain`.

To rebuild elsewhere, install the `wasm32-unknown-unknown` target and set `RUSTC` to the absolute path of your Rust compiler, or compile manually:

```sh
rustup target add wasm32-unknown-unknown
rustc --edition=2021 --crate-type=cdylib --target=wasm32-unknown-unknown -C opt-level=3 -C panic=abort -C strip=symbols simulation/lib.rs -o public/simulation.wasm
npm run build
```

## Validation

```sh
npm run typecheck
npm test
```

With the local preview running, use `npm run test:browser` for army/camera checks, `npm run test:economy-browser` for the gather-and-build loop, `npm run test:building-browser` for building selection, `npm run test:hud-browser` for panel positioning and visibility, and `npm run test:recruitment-browser` for training, riders, worker counters, and tree stages. The recruitment browser test accelerates the simulation clock sixfold only inside the test browser. The browser tests use installed Microsoft Edge on Windows. On other platforms, run `npx playwright install chromium` first, or set `BROWSER_EXECUTABLE` to an installed Chromium-based browser. Set `BASE_URL` to test a different preview address. Test screenshots are written to `.test-artifacts/`.

The 19 simulation tests cover movement, routing, worker-only harvesting, resource conservation, placement and spending, construction, tree regrowth and safe navigation, permanent stone depletion, recruitment costs/refunds, queue and unit limits, and faster mounted movement. The `*-validation.json` files and `validation.json` record browser checks. Browser performance measurements are specific to the test environment, not a guarantee for other hardware.

## Scope and next milestone

This is a settlement and recruitment sandbox. Combat, fog of war, opponents, age advancement, saved games, and multiplayer are future milestones. Movement is ground-based; formations may temporarily break around obstacles. State is not saved across reloads. Horse riders are available in the prototype's Stone Age for testing; progression requirements can be added with the age system.

The interface requests optional fonts from Google Fonts and has local system-font fallbacks. All gameplay logic and models are served with the game.
