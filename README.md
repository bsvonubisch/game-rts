# First Dawn — RTS prototype

A playable 3D Stone Age settlement in the Clay Diorama art direction. Milestone 0.7 replaces the buildings, terrain, riverbanks, resources and all three unit types with sculpted clay forms. Workers animate gathering and carrying; warriors walk, and riders have a horse gait. Timber bridges can be built across the river for 80 wood and 30 stone. Bridges become walkable on completion and cannot be demolished while occupied. Start with four workers, four warriors, one hut and one storehouse.

![First Dawn battlefield](docs/preview.png)

Explore the [four Stone Age art directions](docs/art-directions/README.md). Option 2 is the chosen visual direction; its procedural 3D interpretation is now in the game. Concept images remain visual targets, not pixel-exact screenshots.

See the [seven-age progression proposal](docs/age-progression.md) and [age artwork](docs/age-art/README.md). Later ages are planning only.

## Play

Use a desktop browser with hardware acceleration enabled. WebGPU is preferred; WebGL is the fallback.

| Action                             | Control                                                            |
| ---------------------------------- | ------------------------------------------------------------------ |
| Select a unit or building          | Left click                                                         |
| Select a group                     | Drag with the left mouse button                                    |
| Add/remove a warrior               | Shift + click                                                      |
| Add to a selection                 | Shift + drag                                                       |
| Select all workers                 | F1 or Workers                                                      |
| Select all combat units            | F2 or Army (includes horse riders)                                 |
| Gather wood / stone                | Select workers, then right-click a tree / stone deposit            |
| Place a building                   | Select workers, choose a building, then click clear ground         |
| Rotate a building preview          | Hold Q / E, scroll the wheel, or drag with the middle mouse button |
| Fine preview rotation              | Hold Shift while using Q / E or the wheel                          |
| Train a unit                       | Select a completed Storehouse for workers or Training grounds for combat units |
| Cycle workers by activity          | Click Idle workers, Woodcutters, or Stone workers in the top bar   |
| Cancel building placement          | Escape or right click                                              |
| Resume or help construction        | Select workers, then right-click an unfinished building            |
| Move                               | Right click on the terrain, or M then left click                   |
| Queue another destination          | Shift + right click                                                |
| Stop selected units                | X                                                                  |
| Focus the camera on the selection  | Space                                                              |
| Pan                                | WASD or arrow keys                                                 |
| Rotate                             | Q / E, or drag with the middle mouse button                        |
| Tilt                               | Drag vertically with the middle mouse button                       |
| Zoom                               | Mouse wheel                                                        |
| Move camera on the map             | Click the minimap                                                  |
| Save / recall a group              | Ctrl + 1–9 / 1–9                                                   |
| Pause or resume movement           | P                                                                  |
| Clear selection / cancel move mode | Escape                                                             |
| Show controls                      | H or the question-mark button                                      |

Choose Grid, Line, or Wedge in the Orders panel. A gold ground ring marks each selected unit. Workers wear amber clothing and carry axes; warriors wear teal and carry spears and shields. The 200-unit button resets the battlefield into an army test; Reset restores the settlement with four workers, four warriors, one hut, one storehouse, and empty resource stocks.

The minimap stays at the top left. Resource totals and worker activity counts are in the top bar. Click Wood, Stone, People, or Housed for live details directly beneath the top bar, and use Escape or the close button to dismiss them. Worker counters still cycle through the matching workers. Selection details and contextual controls appear on the right only when something is selected: Orders for combat units, construction for workers, and recruitment for training grounds. Starting and newly built buildings show their name above the model only when selected. The introductory help panel stays closed until opened with Help.

The bottom developer bar shows FPS, grants +500 wood or stone, and spawns a worker, warrior, or horse rider near the camera center on open ground. These are free prototype testing controls, available while paused too. Spawning respects occupied ground and the 512-unit limit including queued recruits. Test 200 units resets into a performance scenario; Reset in the top bar restores the small settlement and empty stocks. Camera instructions remain available through Help.

## Gather and build

Start with zero resources. Assign some workers to trees and others to stone deposits. Workers carry up to ten resources per trip and automatically deliver them to a reachable completed storehouse before returning to work. Only delivered resources can be spent. Nearby deposits of the same kind are sought when a node is exhausted. Stop or move orders interrupt work; any carried resources remain with the worker until a later gathering order sends them to deliver.

| Building         | Cost                | Purpose                                                                         |
| ---------------- | ------------------- | ------------------------------------------------------------------------------- |
| Hut              | 40 wood + 20 stone  | Housing for eight people once construction is complete                          |
| Storehouse       | 60 wood + 30 stone  | Resource drop-off and worker recruitment; workers choose a nearby reachable completed depot |
| Training grounds | 100 wood + 60 stone | Trains warriors and horse riders after construction completes                   |

Select workers to see the construction buttons. A green footprint marks a valid site, while red indicates blocked terrain, existing buildings, or unavailable resources. Costs are deducted once when a foundation is accepted. Workers must reach the site to build, and additional workers speed up construction. Buildings can be placed over units. Occupants walk clear at their normal speed; the reserved foundation shows Clearing site and construction waits until everyone is outside before blocking movement. Selected builders then construct it; other displaced units resume gathering, delivery, construction, or queued movement after the site clears. Carried resources are retained and credited only at a reachable storehouse. New player orders override the interrupted task. If no escape route exists, placement is rejected without spending resources. Empty foundations block movement immediately. If construction is interrupted, right-click the foundation with workers selected to resume. Escape cancels an unplaced preview. Select a foundation or completed building and choose Demolish building to remove it. Construction costs are not refunded; queued recruits are refunded. Workers assigned to the demolished structure stop, delivery routes are recalculated, and the space can be rebuilt. At least one functioning storehouse must remain: finish its replacement before demolishing the existing drop-off.

Choose Grid or Free in the workers panel, or press G to toggle. Grid mode shows a local grid and aligns each unrotated footprint to two-unit tiles (huts occupy 3 × 3 tiles, storehouses and training grounds 4 × 4). Different building sizes therefore use different center offsets while sharing the same grid edges. Leave one empty tile between parallel unrotated foundations for a walkable passage; Free mode retains the exact position under the pointer. Both allow continuous rotation.

Placement shows a translucent copy of the finished building. Rotate it continuously through 360° using Q/E, the wheel, or middle-button dragging. Shift slows keyboard and wheel rotation for fine adjustments. These controls rotate the preview while placing; normal camera rotation and zoom resume afterward. The chosen orientation is retained by the building, its collision footprint, and its minimap marker. Existing buildings cannot yet be rotated after placement.

Storehouses and training grounds show a directional arrow and a circular unit-exit area during placement and whenever selected. The exit rotates with the building, and recruits spawn within that marked area facing outward. Blocked sites or exit centers cannot be placed. If the exit later becomes blocked or crowded, recruitment waits at 100% until space is available; move units away from the marker to clear it.

Click any building to see its purpose, construction progress, cost, builders, build time, and footprint. Storehouse stats also show the shared settlement stock. Selecting a building leaves its workers' jobs running.

The top bar shows total people / completed housing capacity. Click Housing for housed, unhoused, and vacant-place counts; there is no separate shortage line in the counter. Each worker, warrior, and horse rider counts as one person. The starting hut provides eight places for all eight starting people. Each completed new hut adds eight places; foundations add none. Select a hut to see its assigned residents, capacity, and available places. Residents are assigned to completed huts in order. Housing currently tracks shelter availability and does not block recruitment or physically move units inside houses.

Each tree holds 300 wood and each stone deposit holds 800 stone. Extra groves and quarry clusters provide more resources across the map. Trees lose foliage while harvested; stone deposits shrink and break into smaller pieces. Exhausted stone disappears permanently. Depleted trees leave a stump, then grow through sapling and young-tree stages over 60 simulation seconds before restoring their wood. Regrowth waits if a unit occupies the tree's footprint. Building over a stump clears it permanently. Navigation and the minimap update with depletion and regrowth.

## Train units

| Recruit     | Cost               | Training time | Movement speed         |
| ----------- | ------------------ | ------------- | ---------------------- |
| Worker      | 30 wood           | 8 seconds     | 5.2 world units/second |
| Warrior     | 20 wood + 10 stone | 8 seconds     | 5.2 world units/second |
| Horse rider | 40 wood + 20 stone | 14 seconds    | 8 world units/second   |

Storehouses train workers; training grounds train warriors and riders. Each accepts up to five queued recruits. Costs are paid on enqueue; Cancel last recruit refunds its full cost. Training pauses with the game. A finished recruit waits for a clear exit before spawning, and new units join the army without interrupting existing selections, control groups, or worker jobs. The shared unit limit is 512, including reserved queue slots. Horse riders have distinct mounted models, four animated horse legs, and wider separation. They follow combat-unit selection and movement controls; combat itself is still a future milestone.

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

Source locations: `src/main.ts` (scene and controls), `src/world.ts` (terrain and resource rules), `src/clay*.ts` (shared clay materials, environment, buildings, bridges, units and animation), `src/economy-view.ts` (building presentation and previews), `src/resource-view.ts` (harvest and growth stages), `src/sim.worker.ts` (simulation bridge), `simulation/lib.rs` (movement), `simulation/economy.rs` (economy and construction), `simulation/training.rs` (recruitment), and `public/` (interface and precompiled WebAssembly).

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

With the local preview running, use `npm run test:browser` for army/camera checks, `npm run test:economy-browser` for the gather-and-build loop, `npm run test:building-browser` for building selection, `npm run test:hud-browser` for panel positioning and visibility, `npm run test:recruitment-browser` for training, riders, worker counters, and tree stages, `npm run test:settlement-browser` for developer tools, economy details, free/grid placement, demolition, slot reuse, storehouse protection, occupied placement, and movement through the starting-building lane, and `npm run test:placement-browser` for full-model previews, rotation controls, oriented exits, and housing updates. Recruitment, placement, and settlement browser tests accelerate the simulation clock sixfold only inside the test browser. The browser tests use installed Microsoft Edge on Windows. On other platforms, run `npx playwright install chromium` first, or set `BROWSER_EXECUTABLE` to an installed Chromium-based browser. Set `BASE_URL` to test a different preview address. Test screenshots are written to `.test-artifacts/`.

The 34 simulation tests cover movement, routing, worker-only harvesting, resource conservation, placement and spending, rotated footprint collisions, oriented recruit exits and blockage, construction, tree regrowth and safe navigation, permanent stone depletion, recruitment costs/refunds, queue and unit limits, faster mounted movement, demolition and delivery rerouting, storehouse protection, validated developer actions, clearing occupied or rotated building sites, preserving cargo during clearance, resuming interrupted orders, manual order overrides, storehouse worker recruitment, and bridge construction, crossing and occupied demolition protection. The `*-validation.json` files and `validation.json` record browser checks. Browser performance measurements are specific to the test environment, not a guarantee for other hardware.

Use `npm run test:clay-browser` for WebGPU/WebGL startup, picking, rider animation, pause and 200-unit rendering checks. Use `npm run test:bridge-browser` for bridge preview, construction, selection and raised-deck movement. The bridge test accelerates time fourfold. The clay test uses real time. Its vertex counter includes geometry referenced by instances; the draw-call counter is measured per frame. Models, limbs, trees, grass and selection rings share geometry/materials; a 200-unit selected army measured about 60 FPS and 31 draw calls per frame in the local test scene.

## Scope and next milestone

This is a settlement and recruitment sandbox. Combat, fog of war, opponents, age advancement, saved games, and multiplayer are future milestones. Movement is ground-based; formations may temporarily break around obstacles. State is not saved across reloads. Horse riders are available in the prototype's Stone Age for testing; progression requirements can be added with the age system.

The interface requests optional fonts from Google Fonts and has local system-font fallbacks. All gameplay logic and models are served with the game.
