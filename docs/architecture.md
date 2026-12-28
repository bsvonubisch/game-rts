# Code map

## Runtime flow

The build inlines the CSS and `src/start.ts` in `dist/index.html` so the title menu and battlefield previews work before the 3D download. A match link imports the versioned `main.js` bundle. The game, worker and simulation share a build identifier to refresh browser caches together. `src/main.ts` chooses WebGPU or WebGL, creates the scene and starts `sim.worker.js`. The worker loads `simulation.wasm`, initializes the shared scenario, then advances Rust at 30 ticks per second. It copies packed snapshots out of WASM and transfers those copies to the main thread. The renderer interpolates positions and updates scene views and DOM panels.

Player commands travel in the opposite direction: controls → worker message → Rust exported function → updated snapshot. Rust is authoritative for spending, placement, movement, jobs, housing, training, advancement and combat. UI checks are helpful previews; they do not authorize actions.

## Private 1v1 matches

- `src/multiplayer/lobby.ts` pairs two browsers on Crown Pass, Twin Harbors or Splitwater. The invitation includes a map key, seed and West color. The reply confirms the same map and seed with a distinct East color. Rendering converts seat colors into local side order in `src/game/colors.ts`. Peers must have the same build. Direct invitation and reply codes can pair even when Firestore is unavailable.
- `src/multiplayer/rooms.ts` loads on demand for link pairing. Temporary anonymous Firebase sessions create and answer one Firestore document. AES-GCM encrypts the connection descriptions with a random key in the URL fragment. `firestore.rules` rejects listing, extra answers and new joins after ten minutes. The host deletes the document on connection, cancellation or expiry. Cleanup is best effort if a tab is killed. There is no paid TTL or server process.
- `src/multiplayer/peer.ts` handles channel lifecycle, ping and worker startup. After a normal result or resignation, a vote from each player starts fresh workers over the same ordered connection. No new room is needed. `src/multiplayer/lockstep.ts` sequences turns at 30 Hz, adapts the input buffer to stalls and compares state hashes every 90 turns. Late packets pause progress. A mismatch or extended disconnection ends the match. Both clients have the entire simulation, so play with trusted friends. There is no authoritative server, reconnect or TURN relay.
- `src/sim.worker.ts` handles both seats' orders in the same order on each peer. It emits only local feedback, vision and UI snapshots. Developer controls, pausing and camera-dependent road preferences stay out of the protocol. Add new gameplay verbs to the allowlist and validate their arguments before dispatch.
- `simulation/duel.rs` swaps two independent towns, shares resource depletion and completed bridges, mirrors visible game entities for combat and resolves damage after both ticks. Enemy IDs use even numbers for units and odd numbers for sites. Navigation is rebuilt when geometry changes. A player loses when they have neither a surviving worker nor a completed storehouse.
- `tests/duel.test.mjs` covers the two simulations and delayed input delivery. `tests/duel-browser.mjs` runs two separate browser contexts. See [development](development.md) for running the direct and Firebase versions.

## Where to make changes

- `src/world/scenario.ts` defines the starting sites and resource distribution for a supplied battlefield. Both live map creation and layout migration use it. Keep mutable road and obstacle state in `src/world/world.ts`.
- `simulation/roster.rs` controls age and technology gates. Snapshots carry two 32-bit unlock words. Use `hasBuilding` for IDs 0–63 and `BigInt` for whole research masks. The numeric research transport must stay within the safe integer range.
- `src/ui/training-panel.ts` handles queue presentation. `src/ui/recruitment.ts` computes prices and time estimates. Check both against the simulation when changing production.
- `simulation/traffic.rs` handles clearing exits and separating nearby units. Crowds use six-unit buckets with ascending ID resolution for reproducibility. Run `npm run test:valley-performance` on a quiet machine to compare both rendering modes.

## Harbors

- `simulation/naval.rs` builds the water chart once per town, pairs safe landing points with hull centers and tracks troop orders. `simulation/convoy.rs` owns the cargo manifest. Deduct at pickup, credit on delivery and give rail lots to the platform exactly once.
- `simulation/fleet_combat.rs` handles commission costs, patrols, escorts, shore fire and sinking. Each rival plans with its own economy. Resolve combat outside the per-rival loop so all factions are present. In a duel, resolve hits against the other seat after both have fired.
- `src/ui/harbor.ts` controls orders. `src/art/fleet.ts` and `src/art/naval-combat.ts` draw hulls and volleys. Each visible object occupies 20 floats. Field 0 is the object key, 1 the age and 6–9 the X, Z, heading and remaining hull fraction. Keys 0–3 are troop boats, 4–7 cargo boats and 8–11 escorts. Key modulo four identifies the owner. A short-lived event with key 12 plus vessel key signals a sinking in sight, so disappearing into fog does not trigger a loss animation.
- `tests/naval.test.mjs` and `tests/fleet.test.mjs` exercise live maps, rival behavior and duels. Run `tests/naval-browser.mjs`, `tests/convoy-browser.mjs` and `tests/fleet-browser.mjs` against a running build for the controls and ship artwork.

## Sound

`src/audio/events.ts` compares consecutive worker snapshots, groups repeated actions and places local sounds relative to the camera. `src/audio/mixer.ts` loads the bundled MP3s on first interaction, keeps two ambient loops and limits concurrent effects. `src/audio/aircraft.ts` maps runway activities and helicopter lift to spatial engine loops and takeoff or landing cues. `src/ui/sound-controls.ts` saves the mix locally. Add credits to [sounds.md](sounds.md) for new recordings.

## Frontend ownership

| Location                       | Responsibility                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `src/main.ts`                  | Composition, input, selection, camera, snapshot consumption and frame scheduling     |
| `src/sim.worker.ts`            | Scenario reset, command dispatch, fixed timestep and WASM startup                    |
| `src/simulation/api.ts`        | TypeScript signatures of exported WASM functions                                     |
| `src/simulation/snapshot.ts`   | Snapshot strides, copying and transfer lists                                         |
| `src/game/`                    | Age/building metadata and formation layout; no DOM or Babylon scene ownership        |
| `src/art/`                     | Shared clay material, procedural models, age variants and animation rigs             |
| `src/world/world.ts`           | Seeded resource layout, initial settlement, terrain and base navigation data         |
| `src/world/building-ground.ts` | Rotated building footprints, foundation heights and terrain leveling                 |
| `src/world/clay-world.ts`      | Environment assembly, road/terrain updates and decorative ground clearance           |
| `src/world/roads.ts`           | Building connections, accumulated traffic, fading and road preference bytes          |
| `src/world/road-network.ts`    | Shared streets and traffic trails on the walkable grid                               |
| `src/world/terrain-surface.ts` | Opaque terrain atlas and age-specific road detail                                    |
| `src/world/bridge-profile.ts`  | Shared deck and bank height profile                                                  |
| `src/render/`                  | Babylon views: buildings, combat, selection, routes, ranges, health bars and rallies |
| `src/ui/`                      | DOM presentation plus canvas minimap; reads game state and invokes commands          |
| `public/`                      | HTML/CSS, static portraits and the committed simulation binary                       |

`main.ts` remains the composition point and is the largest frontend file. Avoid adding standalone algorithms or model construction there. Extract cohesive functions with explicit inputs rather than passing a giant mutable game context to every module.

The bare URL opens `ui/map-picker.ts` before the engine and simulation start. Scenario URLs open a match directly. `world/battlefields.ts` derives a shared profile from the map ID and seed. Both travel to the worker and are persisted in saved layouts. A missing map ID means Splitwater. The load dialog offers all maps. `game/layout.ts` migrates old coordinates before transferring the town, tests whole-town translations on the placement grid, and keeps bridges local to the valley. Only an explicit save writes that copy back. Changing either value restores a confirmed layout across a page restart. `world/river.ts` binds the active profile and computes bridge spans.

Skirmishes use balanced islands on every seed. Duels put the two storehouses at opposite X coordinates on the same row. Three Crowns and Four Corners use the same start list for resource districts, preview markers, spawning and layout translation. Splitwater pairs opposite bends around the midpoint and centers the bridge and fords. Use `field.distance(x,z)` for the shoreline (negative in water) and `field.clearance(x,z)` to include mountains. `world/frontier-resources.ts` places paired resource groups on dry ground. Non-river duels register routes with `add_front`, separate from terrain collision. Each raid evaluates the approaches between midfield and the player’s side.

On Splitwater, `add_ford` opens two four-cell strips after rebuilding navigation, while construction still checks the underlying river mask. `simulation/rival_routes.rs` compares defenses and recent approaches. `simulation/rival_army.rs` assigns a route to the main group and occasionally sends part of a large wave along a second route. Bridges use even spans of 12–44 units along local X. The building's workplace setting at offset 9 stores its span without changing the snapshot stride. Layout version 3 distinguishes balanced Splitwater from the original seed-zero valley. For older layouts the importer translates the town and rally points together and refits bridges on the same seed. Only the fixed 400-unit benchmark and legacy fixtures load the old terrain directly. `simulation/layout.rs` staffs completed sites on a fresh layout load using shared slots and housing checks. For matched starts, `simulation/rival_match.rs` copies the restored sites and deployed roster before the rival founders run. It maps occupant and station IDs per town, preserves local airport stands and omits shared bridges. The temporary garrison limit prevents immediate backfilling.

`simulation/factions.rs` keeps stable global enemy IDs. Each AI has a separate town, planning state, stock, timer, wave and random stream. The planner temporarily sees its own living roster. Navigation uses `present()` so other towns remain solid. After planning, all health values are restored before combat. Rival contacts use offsets after player IDs during targeting and negative target IDs below −1 in the effects snapshot. The separate `sides` byte per actor packs its one-based rival number in the low two bits and its age above them. The original town header retains the first rival's age. `rivalAges` lists all rivals and reports defeated towns as −1.

Fog of war is independent of navigation. `simulation/vision.rs` rasterizes sight from live units and completed sites into the same grid (0 unknown, 1 remembered, 2 visible). The worker masks unseen enemies with negative HP, keeps unit IDs stable and remembers last observed deposits. `game/scouting.ts` remembers observed structures by position and discards stale sightings when their cell is revisited. Static models and minimap markers are separate from targeting and live animation. `render/fog-of-war.ts` samples the same feathered mask on the minimap and in world space on terrain, streets, water and clay models. The minimap rotates all layers together in 90° steps, with a six-degree margin around diagonals. Clicks invert the last painted orientation. The developer reveal bypasses visibility without filling exploration history. Movement into unexplored cells remains legal.

Only Frontier Valley starts with a bridge. It is an entry in `world.ts`'s `startingBuildings`, alongside the hut and storehouse. Its model, picking, age upgrades, demolition and walkability use the same building lifecycle as constructed bridges. There is no separate permanent crossing mesh or minimap marker.

## Simulation ownership

| Module                        | Responsibility                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| `lib.rs`                      | Shared simulation/unit state, initialization, timestep and movement integration            |
| `navigation.rs`               | Grid search, road cost weighting, exact bridge rails and walkable segments                 |
| `economy.rs`                  | Resources, building placement/lifecycle, navigation rebuilds and worker job transitions    |
| `work_sites.rs`, `workers.rs` | Close work positions and similar-job continuation                                          |
| `workplaces.rs`               | Staffing, station access, sawmill bonuses, harvest progress and pickup yards               |
| `relocation.rs`               | Validated building transforms, preserved activities, worker rerouting and garrisons        |
| `roster.rs`                   | Building unlock mask, hall milestone, unit and producer requirements, speeds and durations |
| `freight.rs`                  | One coastal service per town, reservations, billing, refunds and delivery timing |
| `rail.rs`                     | Track graph, sidings, truck transfers, yard rotation, fuel and train motion            |
| `specialists.rs`              | Healer follow orders and recovery, freight pickup, buffering and delivery                  |
| `training.rs`                 | Prices, stable recruit IDs, queues, refunds, housing and safe exits                        |
| `ages.rs`                     | Government research, unlocks and settlement advancement                                    |
| `traffic.rs`                  | Crowding, displacement and interrupted orders                                              |
| `unit_orders.rs`              | Facing, route export and movement-order state                                              |
| `repairs.rs`, `rally.rs`      | Repairs, idle-worker assistance and spawn destinations                                     |
| `combat.rs`, `towers.rs`      | Raids, target acquisition, damage, healing, alerts and actual archer garrisons             |
| `settlement.rs`               | Rival construction, deliveries, training, local guards and raid departures                 |

The crate deliberately uses shared state through the parent module; there is no ECS or network layer yet. Add a focused module when ownership is clear, without duplicating simulation state in TypeScript.

## Coordinates and snapshots

Wall gestures are planned in `src/game/walls.ts`. All three tools share anchors, snapped four-unit sections and local neighbor masks. `simulation/fortifications.rs` stages a line in one worker command. The simulation reserves slots and checks costs, geometry and clearance before committing. Upgrades retain the slot and health fraction, credit the wall price and start construction. Rejected orders restore the old sites and navigation.

Navigation includes a tree-only mask. Solid obstacles and deposits take precedence when cells overlap. The mask lets previews ignore clearable trees while units still path around them. Only a successful order consumes covered trees, preserving resource indices. An explicit rotated footprint check protects the edges of mineral deposits between grid centers.

The player can own up to 256 active structures. `MAX_BUILDINGS` in `simulation/lib.rs` and `src/game/buildings.ts` controls placement, transactional wall/rail orders, bridge storage, layout validation and chimney capacity. Reuse inactive slots rather than changing the IDs of live buildings. The terrain indexes nearby foundations in 12-unit bins, and navigation tests cells within the rotated footprint's bounding square.

The map is 288 × 288 world units, centered at zero. The navigation grid is 144 × 144 cells of two units each. Keep `src/world/map-size.ts` and `simulation/lib.rs` in sync. The browser test helpers derive minimap and navigation coordinates from those dimensions. Buildings face local +Z; their Babylon Y rotation transforms local `(x,z)` to `(x cos(a) + z sin(a), -x sin(a) + z cos(a))`. Bridges run along local X. Resource, unit, building and age enums are numeric across the WASM boundary.

Frequently used snapshot strides (all floats except where specified):

| Field                        |     Elements per item | Purpose                                                                                           |
| ---------------------------- | --------------------: | ------------------------------------------------------------------------------------------------- |
| `state`                      |                     4 | Unit position, facing and movement state                                                          |
| `details`                    |                     5 | Unit kind, worker phase, cargo and job data                                                       |
| `buildings`                  |                     4 | Kind, X, Z, construction progress; negative progress marks removal                                |
| `rotations`, `buildingFlags` |                     1 | Orientation and construction-site flags (flags are bytes)                                         |
| `combat`                     |                     4 | Friendly unit health and combat state                                                             |
| `enemies`, `enemyInfo`       |                  8, 3 | Enemy transform/combat and type metadata                                                          |
| `rival`                      |       8 + 4 per enemy | Seven town totals, task rows, then the rival age                                                  |
| `health`                     |                     2 | Building current/max HP                                                                           |
| `shipping`                   |           17 per town | Terminal, export, import, reserve, running, status, lots, progress, wait, duration, delivered lots, feeder, recent export/import IDs, amounts and remaining display time |
| `rail`                       |           7 per train | Engine X, Z, yaw, number of loads, then wagon X, Z, yaw                                           |
| `railReport`                 | 4 per Industrial site | Service state, loads, dispatch countdown, cumulative delivered loads                              |
| `workplaces`                 |                    10 | Output, four (worker ID, progress) pairs, then mine level or packed trade routes. Empty ID is −1. |
| `training`, `trainingIds`    |                  7, 5 | Queue/progress data and stable uint32 recruit IDs                                                 |
| `towers`, `garrison`         |                  8, 2 | Four tower slots and each unit's garrison assignment                                              |
| `rallies`                    |                     3 | Building rally destination/active flag                                                            |

For exact field order, read each Rust `*_ptr` producer alongside `snapshot.ts` and the consuming view. Preserve IDs when units die or buildings are demolished; array positions are identities. Routes have a variable-length encoding owned by `unit_orders.rs` and `render/move-overlay.ts`.

The `unlocks` bit mask uses one bit per building kind. `game/roster.ts` maps recruit IDs to menu labels, producers, minimum ages and costs. `ui/unlocks.ts` renders the next-age previews. Test both sides when editing prices and producers. Worker snapshot strides stay fixed. For healers and carts the job target field identifies their assigned unit or workplace. Phase 11 is waiting for freight and 12 is healing. The one-byte `healing` value is each unit’s current HP gain per second, including healer support. The `freight` array holds buffered load counts by building ID. A full six-load yard keeps each next batch at 100% until pickup. `sawyers` lists active mill workers or effective sawyers per lodge. Both arrays are separate from the ten-field workplace snapshot.

Cargo types 0 through 4 are wood, stone, bronze, iron and sulfur. Types 5 through 9 represent the five mine grades. Type 10 is pure coal. A yard queues up to six loads in order. A cart takes consecutive loads of one grade to preserve their value across upgrades. Workers and haulers use `deposit_cargo` at the storehouse or warehouse entrance. An active rail station reserves the yard until dispatch. Missing fuel, track or staff releases it for manual delivery. Keep the amounts in `workplaces.rs` and `game/buildings.ts` in sync. Trade orders use 0 for stopped and 1 + export × stock count + import for active routes.

Friendly bridge routes keep right when a clear approach exists. Navigation clips opened river cells to the actual deck, and uses short walkable corner connectors when a displaced unit cannot reach a cell center directly. Traffic recovery replans stalled routes while retaining authored waypoints, jobs, cargo and facing; lateral avoidance always leaves a forward movement budget.

Normal matches start both settlements with the same house, storehouse and eight units. The benchmark skips town setup. `settlement.rs` runs the rival workforce. `rival_army.rs` assigns troops to guard posts, checks intruders near living sites, and sizes the expedition from workers and completed production buildings. The raids switch only changes combat orders and the wave timer. Turning it off recalls attackers and guards, leaving manually spawned practice targets independent. The slower town sets the cooldown. Home guards and raiders have separate assignments. Combat reuses a growable list of occupied attack positions.

`rival_economy.rs` chooses buildings, hiring, stock targets and projects. It uses player housing, costs, unlocks, timers, refining, recruitment and research rules with the rival's own eight-item stock and Academy. Workers take actual loads from the shared map. Map kinds 4 and 5 deliver sulfur and coal. The rival independently pays the complete age bill, including 200 metal for Industrial. Its researcher ID 5 and powder mill ID 18 map to player roles in `src/game/rival.ts`. Rival sites share the terrain foundation logic and stay separate from the player's building IDs and road network.

The optional developer command in `rival_scenario.rs` advances the existing town through its normal planner, workers and recruiting queue with a temporary age ceiling. It skips player updates, combat and raid countdowns, then restores the raid setting. The worker reports a complete town (1), partial development at the time limit (0), or no active rival (−1). Layout matching runs after map seeding and before the first snapshot. The checkbox is a load option and does not change the saved format.

`rival_forts.rs` reserves the perimeter, checks reachability before purchase, opens completed gates on the rival grid and moves trained archers to tower slots. Rival site IDs 19–22 are wall, gate, tower and corner. IDs 23 and 24 are the forester’s lodge and deep mine. Both share the player’s production rates, mine grades and upgrade prices. Troop assignments 3 and 4 are walking to and stationed in a tower, with the site ID in the last field. The Academy also researches Forestry, Trail craft and Prospecting.

The copied `rival` header holds status (1 active, 2 peaceful, −1 defeated), wood, stone, workers, ready troops, trainee and wave. Each enemy row holds activity, load, cargo kind and progress. For soldiers the cargo kind marks home duty (1) or expedition duty (0), with 2 for troops returning from a raid. Activity 14 identifies troops waiting at home, including sentries. The final float holds the independent age. Activities 17–23 cover metal refining, Steam power, Armored transport, powder refining, researcher, assigned worker and Artillery. Activities 24–26 cover Forestry, Trail craft and Prospecting. Activity 27 reports active workers, mine level (zero for a lodge) and the most advanced batch progress. Rival cargo codes 6–10 represent mine grades 1–5, offset by one from player cargo codes because rival code 5 denotes surface coal.

The shared building labels in `src/game/buildings.ts` drive both player selections and rival tooltips. `simulation/ages.rs` upgrades fielded units and paid queues in place. Keep `contemporary` and the presentation filter `retired` in sync. The compiled simulation and browser price table are compared in `tests/era-roster.test.mjs`, and `tests/industrial-rival.test.mjs` advances the real map with and without coal.

Raider navigation uses the same grid search with a different stopping condition. A route can finish anywhere it finds a reachable attack position, including just inside a cell edge. Planning and combat share the same range and clearance checks. If the preferred target is cut off, one more search considers all alternatives. Raiders periodically retry so a rebuilt bridge reopens the route.

Road strengths originate from visible building connections/traffic and are sent back as bytes for route preference. Static grid walkability and exact bridge rail checks still decide whether a route is legal. The preference only discounts cost by up to 15%; it does not increase unit speed.

## Assets and performance

`world/resource-models.ts` builds oak, alder and pine groves plus layered mineral outcrops. Each tree species has three shared harvest-stage meshes; only one stage per tree is active. `render/resource-view.ts` switches stages and removes exhausted trees. Lodge nursery beds are separate meshes driven by workplace progress. A producing worker uses the existing travel, gather and delivery phases with a job target of `-2 - buildingId`. Deposits share one mesh per resource and vary by transform.

`world/clay-river.ts` owns depth-colored water, scrolling flow/normal textures and instanced gravel/reeds. `art/clay-texture.ts` supplies a single atlas for clay, plaster, timber and stone surfaces. Neither changes navigation.

`world/road-network.ts` connects building entrances with streets along their frontages. The default block plan joins these runs on cardinal axes. Narrow traffic paths reflect repeated trips. Navigation excludes track beds from road bonuses.

`world/road-curves.ts` smooths those explicit connections while fixing endpoints and junctions and checking obstacle clearance. Trails attach to the smoothed street coordinates. `terrain-surface.ts` paints the curves and caches a small mask so grass follows the painted roads.

`world/foundation-surface.ts` paints rotated foundations first. `world/terrain-surface.ts` composites streets and trails over them and clips all road layers to the area outside train tracks. `world/terrain-detail.ts` adds one high-resolution patch using matching terrain triangles. Its blended edge requires a transparent material, so keep its draw order ahead of building previews, footprints and other overlays. Moving the camera past its margin or changing the roads invalidates that patch.

Models are code-generated; no external model pipeline is required. Shared meshes, instances, materials and baked geometry reduce draw calls. The terrain uses one 2048px opaque atlas and repaints on relevant changes rather than every frame. Portraits are generated offline from the same unit models.

Keep renderer tests in both WebGPU and WebGL. Use the normal-clock performance scenario for FPS claims; accelerated gameplay tests are functional checks, not benchmarks. Debug inspectors under `window.__rts` are used by browser tests and are not a supported multiplayer protocol.

Resource sites pass through `world/resource-placement.ts` before resource IDs, navigation and artwork are derived. Unsafe shoreline sites are moved to nearby dry ground on the same bank, leaving room for the full model and workers. Resource kinds, counts and capacities are preserved.

Building silhouettes live in the age-specific art modules: `stone-buildings.ts` (home/granary), `stone-civic.ts` (practice ring/council lodge), `bronze-buildings.ts`, `iron-buildings.ts`, `medieval-buildings.ts`, `gunpowder-buildings.ts` `industrial-buildings.ts` and `stable.ts`. `building-parts.ts` contains shared columns, tapered adobe walls, shade cloth and wheels. Each static building remains one merged mesh using the shared clay material. The sawmill sails use one additional rotating mesh. Keep and tower garrison positions come from `towers.rs`, with deck heights in `economy-view.ts`. Friendly kinds 8, 10 and 11 are the knight, field engineer and field cannon. Enemy kind 8 is a raider outpost. Enemy kinds 10–15 are the lodge, training yard, council, stables, workshop and college. Kinds 16–18 are the smelter, Factory and powder mill. Rival structures use the same building shells with red standards. Roof pigments are grouped by role in `roof-colors.ts`.

Gunpowder, sulfur and metal use stock indices 4, 5 and 6. Smelters draw iron from index 3. A trading post packs three six-bit route codes into its final workplace field. Zero marks an empty slot. The others encode `1 + export * STOCK_COUNT + import`. Layouts store pairs of IDs and accept a legacy single trade. Each worker is assigned a route in occupied slot order. Changing the exchange resets only that worker’s unfinished progress. Recruitment retains the original paid costs for refunds. Academies unlock in Bronze. The IDs in `academy.rs` and `src/game/technologies.ts` are permanent layout bits. Append new projects and keep the mask exactly representable in the float snapshot. The first three research fields hold the completion mask, active project and researcher count. One elapsed work value follows per project, then the queue length and ordered project IDs. Pausing keeps the head in place and reports −1 as the active project. Queue edits address the project ID so a completion cannot retarget a click. The worker copies that block only from Bronze onward. A stationary researcher contributes once to the nearest completed Academy within 12 units, reported in its unit detail target field. The simulation owns bonuses. The interface mirrors costs and times. `tests/academy.test.mjs` checks project ages and durations against the compiled simulation.

`art/clay-buildings.ts` exposes the local chimney opening on models that have one. On completion, `EconomyView` attaches a plume from `render/chimney-smoke.ts`. All plumes share one sprite batch and the paused art clock. Moving a building moves its emitter, and disposing the building removes its smoke.

`art/unit-outfits.ts` owns clothing, headwear and armor for each age/role; `unit-equipment.ts` owns worker tools, spears and shields. `clay-units.ts` assembles these into shared body and limb templates, instances them for each unit, and animates the existing joints. Melee/riders, workers and ranged units have separate body templates. Outfit details are merged into those templates, not additional meshes per person. Age changes rebuild the presentation from the same authoritative unit IDs, jobs, cargo and orders.

Worker identities come from `art/worker-appearance.ts`: six fixed profiles selected by persistent unit ID, independent of age or creation order. `worker-models.ts` builds their faces, hair and matching skin/clothing on limbs. `ClayUnits` lazily caches one body, two arms and one shared leg mesh for each used profile per age. New workers instance that bounded pool rather than building unique geometry. Hair tucks below age-specific headwear; the animation joints, hit areas and simulation state are unchanged.
