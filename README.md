# First Dawn — RTS prototype

Prototype 0.13 fixes bridge access and smooth bank approaches, adds earthen → timber → stone bridge progression, reduces Iron Age paver size, clears masonry from doorways, fades unused traffic trails after a 30-second grace period, gives nearby roads a modest navigation preference, and displays attack warnings as combat begins. Building connection roads remain. The regression suite now contains 89 tests; `npm run test:bridge-approaches` checks crossings in both renderers.

Play now: **https://bsvonubisch.github.io/game-rts/** (desktop browser).

A playable 3D Stone-to-Iron Age settlement in the Clay Diorama art direction. Milestone 0.10 adds the Iron Age, distinct tiled-roof buildings and leather-apron builders, iron deposits, stables, mounted-unit progression, tower range displays and compact status badges. Start with **3 workers, 2 melee warriors, 2 ranged units and 1 horse rider**, plus one hut and one storehouse.

Build a government hall for **120 wood + 80 stone**, select it, then research the Bronze Age for **300 wood + 200 stone** over **25 simulation seconds**. Existing buildings and units upgrade together, preserving their positions, orders and cargo. Bronze deposits hold 1,200 resources; workers from the Bronze Age onward can mine them. Advance from Bronze to Iron at the hall for **500 wood + 400 stone + 200 bronze**, taking **40 simulation seconds**. Iron mining unlocks in the Iron Age: five dark seams hold 1,400 iron each and disappear when exhausted. Iron pays for Iron Age recruitment, including chariots. The whole settlement upgrades together; orders, cargo, rally points, queues and tower occupants are retained.

![First Dawn battlefield](docs/preview.png)

Explore the [four Stone Age art directions](docs/art-directions/README.md). Option 2 is the chosen visual direction; its procedural 3D interpretation is now in the game. Concept images remain visual targets, not pixel-exact screenshots.

See the [seven-age progression proposal](docs/age-progression.md) and [age artwork](docs/age-art/README.md). Iron Age onward remains planning only.

## Play

Use a desktop browser with hardware acceleration enabled. WebGPU is preferred; WebGL is the fallback.

| Action                             | Control                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Select a unit or building          | Left click                                                                                                         |
| Select all units of the same type  | Double-click a friendly unit; Shift adds them to the selection                                                     |
| Select a group                     | Drag with the left mouse button                                                                                    |
| Add/remove a warrior               | Shift + click                                                                                                      |
| Add to a selection                 | Shift + drag                                                                                                       |
| Select all workers                 | F1 or Workers                                                                                                      |
| Select all combat units            | F2 or Army (includes horse riders)                                                                                 |
| Gather resources                   | Select workers, then right-click a tree, stone deposit or unlocked bronze deposit                                  |
| Place a building                   | Select workers, choose a building, then click clear ground                                                         |
| Rotate a building preview          | Hold Q / E, scroll the wheel, or drag with the middle mouse button                                                 |
| Fine preview rotation              | Hold Shift while using Q / E or the wheel                                                                          |
| Train a unit                       | Select a completed Storehouse for workers, Training grounds for infantry, or Stable for mounted units                                     |
| Cycle workers by activity          | Click Idle workers, Woodcutters, Stone workers, Bronze miners, or Iron miners in the top bar                       |
| Cancel building placement          | Escape or right click                                                                                              |
| Resume or help construction        | Select workers, then right-click an unfinished building                                                            |
| Move                               | Right click on the terrain, or M then left click                                                                   |
| Aim a formation                    | Hold right-click at the destination, drag toward the facing direction, then release; also works with M + left drag |
| Queue another destination          | Shift + right click                                                                                                |
| Stop selected units                | X                                                                                                                  |
| Focus the camera on the selection  | Space                                                                                                              |
| Pan                                | WASD or arrow keys                                                                                                 |
| Rotate                             | Q / E, or drag with the middle mouse button                                                                        |
| Tilt                               | Drag vertically with the middle mouse button                                                                       |
| Zoom                               | Mouse wheel                                                                                                        |
| Move camera on the map             | Click the minimap                                                                                                  |
| Save / recall a group              | Ctrl + 1–9 / 1–9                                                                                                   |
| Pause or resume movement           | P                                                                                                                  |
| Clear selection / cancel move mode | Escape                                                                                                             |
| Show controls                      | H or the question-mark button                                                                                      |

Choose Grid, Line, or Wedge in the Orders panel. A gold ground ring marks each selected unit. Stone Age workers wear amber clothing and carry stone axes; Bronze Age workers wear linen tunics, wrapped caps, ochre aprons and carry bronze tools; Iron Age builders wear amber tunics, full leather tool aprons, boots and uncovered curly hair, and carry iron tools. Warriors retain teal military colors with iron helmets and armor. The 200-unit button resets the battlefield into an army test; Reset restores the settlement with three workers, two melee warriors, two ranged units, and one horse rider, one hut, one storehouse, and empty resource stocks.

A green formation preview shows destination slots and facing while dragging; Escape cancels it. Units keep the chosen facing when they arrive. Gold route lines follow the actual remaining paths around obstacles, include queued destinations, and remain visible after deselection until arrival or cancellation. Gathering routes stay hidden. Crowd avoidance can nudge formation positions while units pass one another.

The minimap stays at the top left. Resource totals and worker activity counts are in the top bar. Click Wood, Stone, Bronze, Iron, People, or Housing for live details directly beneath the top bar, and use Escape or the close button to dismiss them. Worker counters still cycle through the matching workers. Selection details and contextual controls appear on the right only when something is selected: Orders for combat units, construction for workers, and recruitment for training grounds. Starting and newly built buildings show their name above the model only when selected. The introductory help panel stays closed until opened with Help.

The bottom developer bar shows FPS, grants +500 wood, stone, bronze or iron, advances one age at a time through Bronze and Iron, and spawns a worker, warrior, or horse rider near the camera center on open ground. These are free prototype testing controls, available while paused too. Spawning respects housing, occupied ground and the 512-unit limit including queued recruits. The 200-unit test creates enough completed houses for its army. Test 200 units resets into a performance scenario; Reset in the top bar restores the small settlement and empty stocks. Camera instructions remain available through Help.

## Gather and build

Start with zero resources. Assign some workers to trees and others to stone deposits. Workers carry up to ten resources per trip and automatically deliver them to a reachable completed storehouse before returning to work. Only delivered resources can be spent. Nearby deposits of the same kind are sought when a node is exhausted. Stop or move orders interrupt work; any carried resources remain with the worker until a later gathering order sends them to deliver.

| Building         | Cost                 | Purpose                                                                                     |
| ---------------- | -------------------- | ------------------------------------------------------------------------------------------- |
| Hut              | 40 wood + 20 stone   | Housing for eight people once construction is complete                                      |
| Storehouse       | 60 wood + 30 stone   | Resource drop-off and worker recruitment; workers choose a nearby reachable completed depot |
| Training grounds | 100 wood + 60 stone  | Trains warriors and ranged infantry after construction completes                               |
| Government hall  | 120 wood + 80 stone  | Researches Bronze and Iron Age advancement                                                  |
| Timber bridge    | 80 wood + 30 stone   | Opens a walkable crossing once both banks are connected                                     |
| Defense tower    | 160 wood + 100 stone | Room for four existing archers; adds 4 range                                                |

**Stables cost 120 wood + 60 stone** and exclusively train mounted units for 40 wood + 20 stone, plus 20 bronze in the Bronze Age or 20 iron in the Iron Age, over 14 seconds, using one housing place each. Stone Age stables are open timber-and-thatch stalls; Bronze Age cavalry stables use adobe and flat roofs; Iron Age chariot workshops have tiled roofs and wheel racks. Existing riders and newly trained recruits follow **horse rider → armored horse rider → horse-drawn chariot**, with rolling wheels and preserved orders.

Stone Age huts have round thatched roofs, storehouses are rectangular storage lodges, training grounds are open practice rings, and government halls are tall hide pavilions with standing-stone entrances. Bronze Age homes have L-shaped courtyards, storehouses have paired silos, training grounds have open adobe yards, and government halls have three stepped terraces. Iron Age buildings have separate silhouettes: a chimney cottage, long granary, L-shaped barracks, portico civic hall with a roof lantern, compact stone lookout and open chariot workshop. Bridges upgrade to stone, while all collision footprints stay unchanged.

![Distinct Stone Age buildings](docs/stone-age-buildings.png)

![The same settlement in the Bronze Age](docs/bronze-age-buildings.png)

Building sites level the terrain across the rotated footprint, blend into the surrounding slope, and remove decorative grass beneath them. Demolition restores the original terrain and grass. Terrain is rebuilt only when sites change.

Select workers to see the construction buttons. A green footprint marks a valid site, while red indicates blocked terrain, existing buildings, or unavailable resources. Costs are deducted once when a foundation is accepted. Workers must reach the site to build, and additional workers speed up construction. Buildings can be placed over units. Occupants walk clear at their normal speed; the reserved foundation shows Clearing site and construction waits until everyone is outside before blocking movement. Selected builders then construct it; other displaced units resume gathering, delivery, construction, or queued movement after the site clears. Carried resources are retained and credited only at a reachable storehouse. New player orders override the interrupted task. If no escape route exists, placement is rejected without spending resources. Empty foundations block movement immediately. If construction is interrupted, right-click the foundation with workers selected to resume. Escape cancels an unplaced preview. Select a foundation or completed building and choose Demolish building to remove it. Construction costs are not refunded; queued recruits are refunded. Workers assigned to the demolished structure stop, delivery routes are recalculated, and the space can be rebuilt. At least one functioning storehouse must remain: finish its replacement before demolishing the existing drop-off.

Choose Grid or Free in the workers panel, or press G to toggle. Grid mode shows a local grid and aligns each unrotated footprint to two-unit tiles (huts occupy 3 × 3 tiles, storehouses and training grounds 4 × 4). Different building sizes therefore use different center offsets while sharing the same grid edges. Leave one empty tile between parallel unrotated foundations for a walkable passage; Free mode retains the exact position under the pointer. Both allow continuous rotation.

Placement shows a translucent copy of the finished building. Rotate it continuously through 360° using Q/E, the wheel, or middle-button dragging. Shift slows keyboard and wheel rotation for fine adjustments. These controls rotate the preview while placing; normal camera rotation and zoom resume afterward. The chosen orientation is retained by the building, its collision footprint, and its minimap marker. Existing buildings cannot yet be rotated after placement.

Storehouses, training grounds and stables show a directional arrow and a circular unit-exit area during placement and whenever selected. The exit rotates with the building, and recruits spawn within that marked area facing outward. Placement protects production exits. Friendly units blocking a ready recruit move aside and then resume their orders; recruitment waits if no safe space is available.

Select a storehouse, training grounds or stable and right-click open ground to set its rally point, or use **Set rally point** and click a destination. New recruits emerge through the marked exit and walk there, spreading out around occupied destinations. A gold flag and dashed line appear while that building is selected. **Clear** restores waiting at the exit; Escape cancels placement. Each building keeps its own destination through age advancement. Changing it does not change existing units' orders.

Click any building to see its purpose, construction progress, cost, builders, build time, and footprint. Storehouse stats also show the shared settlement stock. Selecting a building leaves its workers' jobs running.

The top bar shows total people / completed housing capacity. Click Housing for housed, unhoused, and vacant-place counts; there is no separate shortage line in the counter. Each worker, warrior, ranged unit, and horse rider counts as one person. The starting hut provides eight places for all eight starting people. Each completed new hut adds eight places; foundations add none. Select a hut to see its assigned residents, capacity, and available places. Residents are assigned to completed huts in order. Housing is required for recruitment and dev spawning. Queued recruits reserve places immediately across all production buildings; cancelling a recruit releases its place. If houses are demolished, existing people remain and training waits for housing before producing more units. Incomplete houses provide no capacity. People do not physically move inside houses.

Each tree holds 300 wood and each stone deposit holds 800 stone. Extra groves and quarry clusters provide more resources across the map. Trees lose foliage while harvested; stone deposits shrink and break into smaller pieces. Exhausted stone and bronze disappear permanently. Depleted trees leave a stump, then grow through sapling and young-tree stages over 60 simulation seconds before restoring their wood. Regrowth waits if a unit occupies the tree's footprint. Building over a stump clears it permanently. Navigation and the minimap update with depletion and regrowth.

## Train units

| Recruit                | Cost               | Training time | Movement speed         |
| ---------------------- | ------------------ | ------------- | ---------------------- |
| Worker                 | 30 wood            | 8 seconds     | 5.2 world units/second |
| Warrior                | 20 wood + 10 stone | 8 seconds     | 5.2 world units/second |
| Archer / Crossbow unit | 30 wood + 20 stone | 8 seconds     | 5.2 world units/second |
| Horse rider            | 40 wood + 20 stone | 14 seconds    | 8 world units/second   |

Storehouses train workers; training grounds train warriors and ranged units; stables train riders and chariots. Each accepts up to five queued recruits. Costs are paid on enqueue; Cancel last recruit refunds its full cost. Training pauses with the game. A finished recruit moves friendly blockers aside before spawning; displaced workers resume their jobs. Placement protects existing production exits, and new units join the army without interrupting existing selections, control groups, or worker jobs. The shared unit limit is 512, including reserved queue slots. Horse riders have distinct mounted models, four animated horse legs, and wider separation. They follow combat-unit selection and movement controls; they defend automatically when enemies approach.

## Combat, roads and worker commands

New games start with **2 melee, 2 ranged, 1 horse rider and 3 workers**, housed in the starting hut. Ranged units use bows in the Stone Age and crossbows in the Bronze Age. Train them at the training grounds for 30 wood + 20 stone. Bows have range **12** and deal 14 damage every 1.25 seconds; crossbows have range **14** and deal 22 damage every 1.6 seconds. Their detection range extends two units beyond firing range. Arrows and bolts have lightweight flight animations; damage resolves on release.

Defense towers cost **160 wood + 100 stone**, use a compact **6×6 footprint** and have **500 HP**. They start empty, with room for four of your existing archers. Select ground archers and right-click a completed tower to enter; slots are reserved while they walk there. Occupants keep their identity, health and housing usage. The tower panel shows each occupant’s health, incoming archers and release controls. Demolition or destruction releases survivors onto free ground. Enemy archers can shoot and kill occupants; melee raiders attack the tower itself. Empty slots can be refilled. Ground army selection excludes occupants until released.

Garrisoned bows have range **16**, and crossbows **18**—four units more than their ground range. Damage and firing intervals stay unchanged. Elevated arrows can cross ground obstacles. Stone towers use timber platforms and thatch; Bronze towers share the settlement’s rounded adobe, ochre trim, timber supports and woven canopy. Advancing upgrades occupants and the tower together.

Combat units within **18 world units of a friendly unit actively fighting** join that fight, including helping a worker defend itself. Distant troops stay put; workers keep their tasks unless personally threatened. After combat, idle defenders return near their previous position, using nearby free ground if it has become blocked. Interrupted movement queues and worker jobs resume instead. New player orders override the return order.

The selected-unit panel shows current and maximum health, a health meter, and **Healing · +1 HP/s** during active recovery. Group selections show combined health and the number healing. Pausing replaces the healing indicator with a paused status. Combat units always have overhead health bars; worker and building bars appear only below full health. Each bar has a fixed dark frame and a fill anchored on the left. Bars face the camera throughout rotation and tilting; building bars sit above their model and disappear at full repair or destruction. Damaged completed buildings show **Needs repair**, changing to **Repairing** while workers work. Hovering uses a small cursor tooltip; selecting a building opens its details. Hovered or selected buildings display their rotated footprint and nearby grid, matching placement.

A mixed raid starts beyond the river after 25 seconds, with further raids every 35–55 seconds. Waves grow from two toward six attackers, capped at six living raiders. Raiders approach the settlement, attack nearby people or buildings, and can destroy them. Combat units automatically defend; right-click an enemy to order an attack. Workers fight back only at close range. Surviving player units recover **1 health per second after 8 seconds out of combat**, up to their maximum health. Fighting or taking damage restarts the delay, and pausing freezes recovery. Health bars show damage, and a top-bar **Under attack** button focuses the latest attack. The developer bar can toggle raids or spawn a melee or archer raider. Enemy archers have range 12; melee attacks require close contact. A ?raids=off URL disables automatic raids for peaceful testing.

The right-side context dock combines selection, orders, construction and recruitment. Hover tooltips stay beside the cursor. Worker buttons assign each selected worker the nearest reachable **construction, repair, wood, stone, bronze or iron** task. Task buttons show live settlement-wide assignment counts, including travelling workers. Idle workers use a warm yellow highlight. Bronze remains locked until advancement. After completing a job, workers search within 20 world units of the previous site for reachable work of the same type. Builders continue other unfinished buildings; gatherers deliver their cargo and continue matching resources. If none are available, they become idle. Stop and new orders override this behavior.

Idle workers automatically seek reachable damaged buildings within **20 world units**, without interrupting existing work, movement or combat. An explicit Stop keeps that worker idle until a new order. Searches are throttled to twice a second.

Use **Repair** to find the nearest damaged completed building, or right-click one with workers selected. Each worker restores **12 health per second** after reaching the site, then continues nearby repairs. Repairs cost worker time without consuming resources in this prototype. Carried resources are retained, interrupted repairs resume after combat or clearing a building site, and ruined or demolished buildings cannot be repaired.

Unfinished buildings show a floating percentage, progress bar and construction status (working, approaching, clearing, paused, or needs builders). These disappear on completion or demolition.

The minimap stays top left and resource/worker counts stay in the top bar.

The terrain has no preset road. Completed buildings automatically connect along walkable ground, and frequently travelled unit routes gradually wear into paths. Stone Age roads are rough worn earth; Bronze Age roads become slightly wider, smoother packed clay while preserving their routes and wear. Iron Age roads add restrained stone paving along the existing paths. Later road materials remain reserved for future ages. Road color updates are batched and reuse the terrain mesh without extra road draw calls. Building foundations flatten local terrain and hide grass beneath their rotated footprints.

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
- Predictive passing lanes let opposing workers pass each other; wider spacing matches the clay models. Worker jobs and cargo survive avoidance. Destination assignment reduces crossing within formations.
- Units use shared mesh instances. Scene geometry is procedural, with no external model or image assets.
- Resource inventories, regrowth, gathering, delivery, construction, recruitment queues, and costs are authoritative in the Rust simulation.
- Commands are separated from rendering so more advanced AI and multiplayer can reuse the simulation.

Source locations: `src/main.ts` (scene and controls), `src/world.ts` (terrain and resource rules), `src/clay*.ts` (shared clay materials, environment, buildings, bridges, units and animation), `src/economy-view.ts` (building presentation and previews), `src/resource-view.ts` (harvest and growth stages), `src/sim.worker.ts` (simulation bridge), `simulation/lib.rs` (movement), `simulation/economy.rs` (economy and construction), `simulation/training.rs` (recruitment and housing), `simulation/ages.rs` (advancement), `simulation/traffic.rs` (local avoidance), `src/building-ground.ts` (terrain leveling), and `public/` (interface and precompiled WebAssembly).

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

The 84 simulation tests cover movement and collision avoidance, resource conservation, construction and demolition, bridges, recruitment and housing reservations, government advancement, bronze restrictions, clearing occupied sites and exits, restoring interrupted jobs, nearby task continuation, repairs, rally destinations, gradual healing, formation facing, route snapshots, combat assistance and returning home, ranged combat, defense towers, casualties and raids. The `*-validation.json` files and `validation.json` record browser checks. Browser performance measurements are specific to the test environment, not a guarantee for other hardware.

Use `npm run test:unit-controls-browser` for health and healing, overhead bars, double-click selection, building hover, directed formations, persistent routes and compact layout. Use `npm run test:tower-browser` for empty tower construction, actual archer garrisons, housing, ranged attacks, release/refill, age upgrades and demolition. Use `npm run test:health-browser` for camera-facing bars, visible missing health, damage markers, automatic repairs, hover tooltips, footprints and worker counts in both renderers. Both use a threefold simulation clock; setting `WEBGL=1` enables the tower test's WebGL fallback check.

Use `npm run test:maintenance-browser` for repair controls, restoring damaged buildings, rally points and recruit arrival, natural roads, Bronze road upgrades, and compact worker controls. It accelerates the simulation clock threefold.

Use `npm run test:combat-browser` for starting composition, nearest tasks, roads, raids, defense, ranged fire, attack alerts, upgrades and the vertical dock. Use `npm run test:construction-browser` for construction labels, pause, camera tracking, unattended sites, completion and demolition. Use `npm run test:clay-browser` for WebGPU/WebGL startup, picking, rider animation, pause and 200-unit rendering checks. Use `npm run test:bridge-browser` for bridge preview, construction, selection and raised-deck movement. Economy and recruitment checks accelerate time sixfold; bridge and combat checks use fourfold speed. The clay test uses real time. Its vertex counter includes geometry referenced by instances; the draw-call counter is measured per frame. Models, limbs, trees, grass and selection rings share geometry/materials; see `clay-validation.json` and `foundation-validation.json` for measured army performance in the current scene.

## Scope and next milestone

This prototype has settlement management and basic raider combat. Strategic enemy AI, fog of war, later ages, saved games, and multiplayer are future milestones. Movement is ground-based; formations may temporarily break around obstacles. State is not saved across reloads. Horse riders are available in the prototype's Stone Age for testing; their final unlock rules remain to be designed.

The interface requests optional fonts from Google Fonts and has local system-font fallbacks. All gameplay logic and models are served with the game.

Use `npm run test:age-browser` for paid advancement, pause, whole-settlement model replacement, bronze mining, dev advance and reset on WebGPU and WebGL. Use `npm run test:foundation-browser` for distinct models, rotated terrain leveling, grass clearance, housing controls, icon ordering and a housed 200-unit Bronze Age benchmark. These tests run a sixfold simulation clock.

## Prototype 0.10 interaction updates

- Workers choose close, separated work positions around resources and rotated building footprints. Storehouse deliveries happen at the front entrance, and busy entrances wait for free space. Workers temporarily assigned from gathering to construction return to the original resource after the building finishes; exhausted deposits trigger a nearby search for the same resource. Stop or another order cancels that return.
- Selecting any moving unit shows its remaining path, including gathering, deliveries, construction, repairs and combat movement. Deselecting hides it; arrival removes it.
- Towers show a subtle firing-radius ring on hover, selection and placement: 16 for Stone Age bows, 18 for later crossbows. Empty towers show the potential defended radius. Individual guards fire from their deck positions.
- Health bars are half as tall, with muted colors and a fixed empty-health background. Selected units get a little more emphasis. Amber clock badges mark idle workers only, repair badges mark damaged buildings and active repair workers, and an upward arrow marks government halls when the next age is affordable.
- Mixed raids begin with two attackers and grow toward six, with a hard cap of six living enemies. The developer bar offers both individual raiders and **Spawn raid**; the latter advances the same wave progression. Reset clears progression.

Run **npm run test:iron-browser** for paid advancement through all three ages, stable recruitment, chariot models, iron deliveries, badges, selected worker routes, tower range and the compact layout on WebGPU and WebGL. The GitHub Pages workflow builds, typechecks and runs the simulation suite before deploying main.

## Prototype 0.11 recruitment and government

Recruitment buildings use a compact right panel: building health, unit portraits rendered from the current age's actual models, resource costs, a five-slot portrait queue, training progress, cancellation/refund, and demolition. Details, settlement stock and rally controls are collapsed under **Details & rally point**. Empty queue slots remain visible; the active slot is highlighted. Construction indicators only appear while building. The primary controls fit at 1280 × 720 without scrolling. Exit arrows remain visible, without a text label.

Training preserves existing wood/stone prices and adds the current age's metal:

| Recruit | Wood | Stone | Bronze Age | Iron Age |
| --- | ---: | ---: | ---: | ---: |
| Worker | 30 | 0 | 5 bronze | 5 iron |
| Warrior | 20 | 10 | 10 bronze | 10 iron |
| Ranged infantry | 30 | 20 | 10 bronze | 10 iron |
| Mounted unit / chariot | 40 | 20 | 20 bronze | 20 iron |

Stone Age training uses no metal. Iron Age recruitment charges iron instead of bronze. Each queued recruit stores its paid price: cancellation or demolition refunds those exact resources, even after an age change. Existing units and queued recruits still receive settlement-wide visual upgrades without a second charge. Housing reservations and the five-unit queue limit remain in force.

Only one government building is allowed, including an unfinished foundation. Demolition or destruction frees the slot. During age advancement, a small progress bar above the hall displays the target age, completion percentage, remaining simulation seconds and paused state. It remains visible when the hall is deselected and disappears on completion or cancellation.

Run **npm run test:recruitment-ui** for current-age prices and portraits, metal shortages, queues, refunds, pause/completion, 720p layout, government uniqueness and world advancement bars in WebGPU and WebGL. Use **node scripts/render-portraits.mjs** to regenerate the twelve static portraits after editing unit models; portraits add no extra 3D rendering to gameplay.

In 0.11.1, click any occupied queue portrait to cancel that specific recruit for a full refund of its original payment. Cancelling a waiting recruit preserves active training progress; cancelling the active recruit starts the next at zero. Queue buttons also support keyboard activation. Stale clicks cannot cancel a different recruit after the queue advances.

## Prototype 0.12 terrain detail

Generated roads now use a 2048 × 2048 opaque terrain texture with crisp shoulders, smooth connected curves and age-specific detail: foot-worn earth with small stones in Stone Age, compacted clay with two wheel ruts in Bronze Age, and staggered, chipped stone paving in Iron Age. Building connections and accumulated unit traffic still determine the road network; no fixed starting route is painted. The connected road is drawn as one surface, avoiding seams between navigation cells.

The meadow has broad grass/soil variation, fine pressed-grass marks and leaf litter around groves, plus roughly 1,900 shared-geometry grass, clover and pebble clusters. Details clear beneath foundations and on well-used roads. Four geometry batches share the clay material, and the road atlas only repaints when traffic, buildings or age change, at most about once per 0.7 seconds during traffic.

Run **npm run test:terrain-browser** for all three road styles, foundation clearance, growing road networks and an accelerated 200-unit scene in WebGPU and WebGL. The normal-speed 200-unit Iron Age benchmark measured 56–58 FPS in WebGPU and 59–61 FPS in WebGL2 on the test machine, at 89 draw calls. These are environment-specific measurements, not guarantees for other hardware. Results are in terrain-validation.json and iron-performance-validation.json.
