# First Dawn audit results through 0.59

The [0.53 audit](audit-0.53.md) records the baseline. Its findings describe the game before these releases.

| Release | What changed | How to check it |
| --- | --- | --- |
| [0.54](https://github.com/bsvonubisch/game-rts/commit/0c2ca65) | Rival building budgets, mining, research and resource distribution | Leave raids off or match a saved settlement on each battlefield. |
| [0.55](https://github.com/bsvonubisch/game-rts/commit/b6299ed) | Trade loops, emergency recovery after losing the last storehouse, wall destruction and mineral conflicts | Trade refined goods for raw inputs, or try to rebuild with only workers left. |
| [0.56](https://github.com/bsvonubisch/game-rts/commit/f7939e2) | The opening rider becomes a Bronze charioteer and then Iron cavalry. Archers switch to crossbows in Medieval. | Advance with units in the field and in paid queues. |
| [0.57](https://github.com/bsvonubisch/game-rts/commit/2dd2c13) | Staffed production times, freight recovery, effect descriptions and reset confirmation | Change staffing while training. Interrupt a loaded train and observe the delivery time. |
| [0.58](https://github.com/bsvonubisch/game-rts/commit/d30b1be) | Crowds, exit searches, off-camera rendering, scenario generation and building unlocks | Run the performance benchmark and inspect the first ID in the second unlock word. |
| 0.59 | First Modern milestone | Advance at city hall, build a station near a factory, train a truck and research both Modern projects. Save the layout and match the rival. |

## Rival development

The normal-supply run of `node tests/balance-audit.mjs` covered seeds 0, 17 and 191 on each map. All 12 peaceful starts reached Industrial and then Modern. Industrial and Modern layout matching both completed 12 times. These are simulation times with one-second sampling. The starting forces do not run a human strategy.

| Map | Industrial | Modern | First hut affordable | Opening survivors after ten minutes out of eight |
| --- | --- | --- | --- | --- |
| Frontier Valley | 37m 03s | 56m 49s | 20s | 7–8 |
| Amber Plains | 36m 49s–36m 55s | 57m 29s–57m 43s | 17s | 3–5 |
| Gull Coast | 36m 49s–36m 55s | 60m 52s–62m 00s | 17s | 5–6 |
| Mirror Lake | 36m 49s–36m 55s | 57m 29s–57m 43s | 17s | 7–8 |

Open ground still exposes more of the starting party. Measure human defense and replacement time before raising early pressure. The rival uses a priority list and one military order at a time. Parallel production remains a separate balance experiment.

## Rendering

In 0.58, `npm run test:valley-performance` used 1440 × 960 and five-second samples. The opening averaged 60 FPS in both renderers. The 256-structure layout averaged 58 FPS in WebGPU and 59 in WebGL2. Adding 200 total units, movement, fog and raid activity brought that to 29 and 31 FPS with 50 ms 95th-percentile frame times. Simulation time averaged below 1 ms. The crowded case still needs rendering work. These short runs do not establish long-session memory stability.

## Follow-up

Keep the user-facing building panels in small modules. Continue splitting placement and input from the frame loop and moving construction and combat rules out of the largest Rust files. Further work includes a shared typed command schema, long-duration browser tests, and playtesting Modern against a human player. See the [architecture guide](architecture.md) for ownership and ID constraints.
