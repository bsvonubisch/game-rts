# First Dawn 0.69 playtest notes

## Can the rival stay in the match?

- In nine peaceful games (three islands, seeds 7, 17 and 191, 30 Hz), the rival reached Modern in 55–67 minutes. Both Industrial and Modern matching worked in all nine cases.
- Before the change the long-run town stalled at 149 structures and two towers. A separate accelerated 170-minute run on each island (seed 17, raids off, 10 steps per second) reached 223 structures including walls, 14 towers with 56 occupants, 14 guards and 40 workers. Space and housing still limit the town. Gathering, repairs, rebuilding and recruiting can continue at that point.
- In the matched Rail City check, the eight starting vehicles went straight to the opposing gate without further orders. All eight were lost on each island in the 145-second trial. This checks one opening on seed 17. It does not measure overall win rates.
- Successive raids used different passages, and a larger force split in the seed 55 trial. Path choices depend on the island, prior routes and the state of each town. A route can repeat.

## Ages and sound

- Checked construction and recruitment access, resource costs, refunds, research and guide text across seven ages. Retained the opening rider and Industrial radar as deliberate gameplay exceptions. Chariots enter in Bronze, cavalry in Iron and crossbows in Medieval.
- Replaced inappropriate chopping at industrial sites, gated workshop sounds on activity and added rail movement and delivery cues. Reused the existing library. All 35 clips decoded in the browser tests. Event checks cover representative actions, not every possible mix.
- The large benchmark settlement has 47 staffed positions. The check now verifies capacity per workplace and unique assignments. Automated buildings require no crew.

## Frame rate

Five-second samples in the same 1440 × 960 browser scenario with 256 structures, 400 units, 37 building types and 14 unit roles. Run `node tests/modern-performance.mjs --demo` with `SAMPLE_SECONDS=5`. These local results depend on hardware, browser and scene.

| View | WebGPU before | WebGPU after | WebGL2 before | WebGL2 after |
| --- | ---: | ---: | ---: | ---: |
| City | 49.0 | 51.8 | 56.4 | 58.4 |
| Large move | 33.2 | 39.5 | 37.1 | 44.4 |

Large selections reuse range geometry and terrain samples. The centers follow units every frame. Small selections retain full detail. Large moving groups remain the most expensive case in this test.
