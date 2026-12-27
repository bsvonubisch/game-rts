# Development and verification

The [Modern performance report](modern-performance.md) covers a 400-unit city and a mass move with raids enabled. The [seven-age audit](audit-0.62.md) records balance scenarios, performance measurements and remaining risks. The [player reference](age-reference.md) lists costs and unlocks for each age.

Use Node.js 22 or later. Run commands from the repository root.

```sh
npm ci
npm run check
npm run dev
```

The preview serves `dist/` at `http://127.0.0.1:4173/`. Rebuild after edits; the server does not bundle or watch source files. Add `?raids=off` for predictable manual checks.

## Rust build

`npm run build` looks for an explicit `RUSTC`, the existing local toolchain at `../../work/toolchain`, then `rustc` on PATH. An available compiler must have the WASM target installed:

```sh
rustup target add wasm32-unknown-unknown
npm run build
```

If no compiler exists, builds use the committed `public/simulation.wasm` for frontend-only work. An explicitly requested compiler that cannot run is an error. When editing Rust, confirm the build actually compiled it and commit the new binary. CI installs the target and rebuilds Rust before tests/deployment, preventing a stale binary from hiding source errors.

Run `node scripts/age-guide.mjs` after changing the game catalog to refresh the [age reference](age-reference.md). The roster suite compares that guide with the catalog and checks construction, research gates, training and refunds against the simulation.

Use `npm run review:buildings`, `npm run review:units` and `npm run review:workers` for WebGPU and WebGL contact sheets across all seven ages. Run `npm run test:render-lifecycle` to replace one unit in a 200-unit army and verify the other 199 models survive, then check scene mesh counts after four resets.

`npm run typecheck` includes unused-code checks. `npm test` discovers every `tests/*.test.mjs` file automatically. `npm run format` / `npm run format:check` use the pinned project formatter. Run `rustfmt --edition 2021 simulation/lib.rs` for Rust.

## Balance audit

Run `npm run audit:balance` after `npm run check`. It replays three seeds on all four maps with normal resources, then repeats the scenarios with double surface stone in memory. Allow several minutes. Compare `test-results/balance-audit.json` and `test-results/balance-audit-double-stone.json`. These diagnostics do not change game data or saves. The [0.53 audit](audit-0.53.md) explains the scenarios, results and limits.

## Electricity and freight checks

After a build, run `node tests/rail-economy.mjs` to compare ten minutes of trucks, rail and mixed delivery in both late towns on each island. See the [freight guide](railway-plan.md) for the setup and expected tradeoffs.

With the preview running, use these browser tests. Each opens a fresh match. Set `BASE_URL` to a deployed site ending in a slash to check that version.

| Command | What it checks |
| --- | --- |
| `node tests/energy-browser.mjs` | Steam and electric trains, camera tracking, oil deliveries, graph, compact layout and express service |
| `node tests/power-shortage-browser.mjs` | Remove one station, switch priorities and confirm a tanker still arrives after removing the last station |
| `node tests/overseas-browser.mjs` | Connect the pier, follow the trip, settle a contract and change its cargo |
| `node tests/rival-rail-browser.mjs` | Verify each of the three matched rivals has two visible local lines with team colors on Four Corners |

## Browser checks

Run `npm run test:transport` to check boarding, the passenger badge and a destination unload in both renderers.

Start the preview first. [Load the fully built Modern demo](http://127.0.0.1:4173/?seed=0&raids=off&demo=modern) for a manual check, or run `npm run test:modern-performance` to benchmark a fresh city with both renderers. The automated test uses isolated browser storage and writes to `test-results/modern-performance.json`.

Browser tests use local Edge on Windows when available; otherwise install Playwright Chromium with `npx playwright install chromium`. Set `BROWSER_EXECUTABLE` for another Chromium binary and `BASE_URL` for another deployment.

| Command                              | Coverage                                                                                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:display-recovery`      | Force a blank WebGPU frame stream and check manual WebGL recovery, restored pixels, camera, city and selection                                                             |
| `npm run test:air`                   | Rail city staffing, empty and occupied towers, entry cursors, flight effects, midair drone bursts and cleanup on both renderers                                            |
| `npm run test:modern-orders`         | Drone and vehicle orders, visible sniper pixels during concealment, movement and reselection on both renderers                                                             |
| `npm run test:browser`               | Startup, selection, camera, movement and 200-unit scenario                                                                                                                 |
| `npm run test:economy-browser`       | Gathering, construction, stock and building details                                                                                                                        |
| `npm run test:settlement-browser`    | Grid/free placement, demolition, occupied sites, exits and storehouse protection                                                                                           |
| `npm run test:placement-browser`     | Rotated previews, exits and housing                                                                                                                                        |
| `npm run test:fortifications`        | Eastern expansion, tree clearing, mineral protection, linked towers, wall bends and gate upgrades on both renderers                                                        |
| `npm run test:age-unlocks`           | Age-specific construction, new producers, specialists, walls, freight orders and outpost attacks in both renderers                                                         |
| `npm run test:recruitment-ui`        | All-age prices, portraits, queue cancellation/refunds, government and compact layout                                                                                       |
| `npm run test:bridge-approaches`     | All bridge ages, smooth crossings and timely alerts in both renderers                                                                                                      |
| `npm run test:bridge-browser`        | Player-built bridge preview, construction and crossing                                                                                                                     |
| `npm run test:terrain-browser`       | Road detail, foundations, grass and both renderers                                                                                                                         |
| `npm run test:foundation-browser`    | Terrain leveling and model clearance                                                                                                                                       |
| `npm run test:unit-controls-browser` | Directed formations, routes, selection and healing                                                                                                                         |
| `npm run test:combat-browser`        | Raids, ranged fire, worker commands, withdrawal across a bridge and combat UI                                                                                              |
| `npm run test:rival`                 | Checks peaceful growth, attack and recall, then Industrial production on WebGPU and WebGL                                                                                  |
| `npm run test:tower-browser`         | Garrison, casualties, release and demolition; `WEBGL=1` selects fallback                                                                                                   |
| `npm run test:health-browser`        | Camera-facing bars, footprints, repair markers and worker counts                                                                                                           |
| `npm run test:maintenance-browser`   | Repair, rally, roads and worker controls                                                                                                                                   |
| `npm run test:iron-browser`          | Advancement, stables, chariots, iron mining and badges                                                                                                                     |
| `npm run test:maps`                  | Map selection, open land, coastline, lake, river, cross-map save restoration and cancellation in both renderers                                                            |
| `npm run test:alerts`                | Offscreen raids, fog, minimap warnings, recent losses, activity log and reset in both renderers                                                                            |
| `npm run test:vision`                | Fog on the battlefield and minimap, camera independence, developer reveal and new valleys in both renderers                                                                |
| `npm run test:valley-performance`    | Fixed-seed 1440 × 960 opening, staffed matched towns, moving 200-unit army and a full 256-structure layout. Records frame percentiles and simulation time in test-results. |
| `npm run test:performance`           | Normal-clock 200-unit Iron Age benchmark in both renderers                                                                                                                 |

Additional focused checks are listed in `package.json`. Run the suites affected by the change; repeat only after new edits or a failure. Browser tests may accelerate simulation time, as documented in each test. Performance checks must run alone at normal speed.

`npm run test:bridge-crowds` sends the 200-unit benchmark army through the crossing with nearby housing, in both renderers. Fast crowd tests also cover opposing groups, rotated bridges, bank corners, queued orders and repeated worker deliveries.

## Frame rate review for 0.51

Run `npm run test:valley-performance` on its own with the local game server running. These results come from one local run in headless Edge at 1440 × 960, seed 0, normal speed, raids off. Each sample covers five seconds with a fixed camera after 1.4 seconds of warmup.

| Scene                                      | WebGPU FPS 0.50 → 0.51 | WebGL2 FPS 0.50 → 0.51 |
| ------------------------------------------ | ---------------------- | ---------------------- |
| Opening                                    | 60 → 60                | 60 → 60                |
| Staffed Iron Age town with a matched rival | 60 → 60                | 60 → 60                |
| 200 moving Iron Age units                  | 45 → 52                | 46 → 53                |
| 256 structures, 8 units                    | New in 0.51 · 60       | New in 0.51 · 60       |

The full layout has a storehouse, 63 houses and 192 wall and gate sections. The army runs separately. These measurements do not cover a full town fighting a large raid.

The army is still the heaviest scene. Its 95th-percentile frame times were 33 ms on WebGPU and 33 ms on WebGL2. Reported simulation time averaged 0.58 and 0.51 ms per tick respectively. Terrain queries now check nearby foundations, the renderer samples poses at 24 Hz and armies of 96 or more reuse the shadow map for one frame. Unit positions still interpolate every frame. For future comparisons, inspect frame percentiles alongside FPS in `test-results/valley-performance.json`.

## Artwork checks

- `npm run test:world-art`: river, groves, minerals and settlement screenshots in WebGPU and WebGL.
- `npm run test:town-art`: connected town streets and foundations in the first three ages, with grass clearance checks.
- `npm run test:roads` checks a 13-building Iron Age town in both renderers, including overlapping deliveries, trail coverage and grass clearance. It advances the simulation six steps per snapshot.
- `npm run test:resource-art`: tree harvest stages, permanent clearing and mineral depletion.
- `npm run test:medieval-browser` advances a saved Iron settlement through paid research, builds a keep and sawmill, checks automatic staffing, trains a knight and takes down a raider outpost with a trebuchet in both renderers.
- `npm run test:town` checks the smelter, three concurrent trade routes, saving and reloading, decorations, and feedback on disabled buttons.
- `npm run test:academy` checks Bronze Academy construction, researcher portraits, activity badges, saving, queue editing, automatic handoff, upgrades and earlier projects in both renderers.
- `npm run test:gunpowder-browser` checks paid Age V advancement, research, staffing, imports, refining, training, toolbar widths and saved layouts in both renderers.
- `npm run test:minimap` checks the painted bridge against the battlefield, fog, compass, clicks and panel position across camera rotations, reloads and resizes.
- `npm run test:audio` checks local audio decoding, output levels, river ambience, work, pause, mute and saved levels on WebGPU and WebGL.
- `npm run test:workplaces` exercises the lodge and mine in WebGPU and WebGL2, including assignment, upgrades, mineral delivery, saved layout, relocation and terrain restoration.

## Generated files

Use `npm run test:startup` to check the map menu with blocked fonts, an empty script response and a failed download. `npm run test:work-cursors` checks worker orders, locked deposits and visible roof pixels on a rotated placement preview in both graphics modes.

Use `npm run test:foundation-materials` for all seven foundation styles, rotated construction, demolition and pixel checks for roads over foundations on both renderers. The fast raider-navigation tests use the real river/resource layout and check that blocked shots cause ranged enemies to continue toward a clear firing position.

Use `npm run test:bridge-lifecycle` for initial-bridge selection, stats, age upgrades, demolition/reset and a ranged raider crossing to workers on the near bank. Fast tests also verify occupancy protection, closed navigation after demolition and rebuilding the crossing.

- `test-results/*-validation.json`: local machine-readable reports, ignored by Git.
- `test-results/screenshots/`: generated screenshots, also ignored.
- `dist/`, `node_modules/`: build output and dependencies, ignored.
- `public/simulation.wasm`, `public/portraits/`: intentional runtime assets, tracked.
- `docs/`: curated player/developer documentation and reference artwork, tracked.

New report writers use `reportPath()` from `tests/support/output.mjs`, which creates the output folder. Do not commit generated test reports or place them at the repository root. Existing local reports were preserved in `test-results/` during cleanup; they can be removed and regenerated.

Run `node scripts/render-portraits.mjs` after editing unit models to update the static portraits for recruits and starting units. Review the images before committing.

## Release

The primary game is [vu-rts.web.app](https://vu-rts.web.app/). Run `npm run check` and `npm run test:duel` against the local server. Set `DUEL_MAP` to `river` or `coast` to check the other maps. The default is `plains`. Each run checks a rematch and a disconnect. To also exercise two real anonymous sessions with a temporary Firestore room, run `npm run test:duel -- --firestore`. Publish the tested dist directory with `npx firebase-tools deploy --only hosting --project vu-rts`. Deploy Firestore rules separately only when the rules change, after checking the project’s existing rules. No billing upgrade, background functions or paid TTL service are required.

Main pushes also run the GitHub Pages checks and publish a mirror. Verify Firebase startup and pairing on the public URL and check the Pages workflow after pushing. Refreshing ends a match.

`npm run review:buildings` renders all 18 non-bridge building variants at the same camera and scale in WebGPU and WebGL, verifies their mesh count and footprint bounds, and writes comparison sheets to `test-results/building-art/`. The curated player-facing sheet is `docs/building-progression.png`.

`npm run review:units` renders all 12 age/role combinations in both renderers, including worker rear, work and carrying views. It checks animated joints, pause behavior, cargo visibility and mesh budgets. Results go to `test-results/unit-art/`; the curated sheet is `docs/unit-progression.png`. Regenerate the recruitment portraits with `node scripts/render-portraits.mjs`, then rebuild so the preview includes the new PNGs.

`npm run review:workers` reviews all six worker appearances in every age and checks geometry sharing. `npm run test:worker-appearance` exercises distinct starting/recruited workers, persistent identities and gathering across age upgrades, reset, and a 200-worker scenario in both renderers. Its worker benchmark is a test-only replacement for the existing army scenario; it preserves the normal simulation clock and housing setup.
