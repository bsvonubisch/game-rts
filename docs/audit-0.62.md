# First Dawn · Seven-age audit

13 December 2026 · Versions 0.60–0.62

[Play](https://bsvonubisch.github.io/game-rts/) · [All prices, training sites and research](age-reference.md) · [Earlier audit](audit-results-0.59.md)

## Rules and progression

The roster suite constructs each building in every eligible age and checks the stock change against the menu. It also checks that the simulation and recruitment menus agree on eligibility, charges and full refunds. The suite covers no research, all eligible research, each individual project alone and each project missing from an otherwise complete set. There are 33 building IDs, 18 unit IDs, 39 projects and seven ages. A technology ID belongs to a saved game, so names and appearances can change without reordering IDs.

| Finding | Resolution |
| --- | --- |
| Late projects could complete silently when a JavaScript bit shift wrapped at 32. | Completion checks use the same arithmetic as the Academy. Tests cover each of the 39 bits, including the two Modern projects. |
| Some rival research appeared as Artillery. | The town snapshot carries the actual project ID in the unused research row field. The row still has four values. |
| Rival guards and scouts had upgraded stats with an earlier silhouette. | The renderer resolves stable rival IDs before choosing a model. The same mapping drives orders, movement sounds and labels. |
| A practice outpost could be forced into the rival's planned walls. | Only real settlement construction uses the town boundary. Test outposts use nearby buildable land, clearing covered trees. |
| The advancement panel used starting names and skipped some unlocks. | It uses next-age names and includes Bronze decorations and the Trading post. The metal tooltip now reflects Improved metallurgy. |
| A cart's iron load moved with its driver. | It now shares the cart frame and scale used for stone. |
| Modern inherited every Industrial building. | Fifteen carried-over sites now have separate Modern models. Scout cars retain the scout role, current orders and costs. Their portraits and movement sounds follow the upgrade on both sides. |

### Historical scope

The ages are a game progression combining several traditions. They do not represent a single documented civilization. The starting rider is a deliberate exception. Chariots become trainable in Bronze, cavalry in Iron, crossbows in Medieval, and scouts change from horses to cars in Modern. Bronze remains a single inventory resource. Earlier technologies and many older structures remain usable. For a historical comparison of road and rail freight, see [the Science and Industry Museum’s account of a shipping depot](https://blog.scienceandindustrymuseum.org.uk/the-gantry/). The [earlier historical review](audit-0.53.md) records the source material and interpretation for each era.

## Balance and map coverage

The [simulation audit](../tests/balance-audit.mjs) used three seeds on each of four maps. With raids on, the opening script sent two workers to wood and one to stone, then left the eight starting units to defend themselves for ten simulated minutes. All starts could pay for another hut in 17–20 seconds. The first raid left at 121 seconds. Neither starting building fell in any run. The plains were the most punishing in this sample. No global raid or cost change was made from these scripted openings alone.

| Map | Survivors out of 8 | First warning | Rival reached Modern with raids off |
| --- | --- | --- | --- |
| River | 7–8 | 140 s | 3409 s |
| Plains | 3–5 | 150–151 s | 3449–3463 s |
| Coast | 5–6 | 150–151 s | 3652–3720 s |
| Lake | 7–8 | 168–169 s | 3449–3463 s |

All 12 peaceful rivals reached Modern. Matching both Industrial and Modern layouts succeeded on all 12 maps and seeds. These checks cover start conditions, progression and resource access. Human win rates and long competitive matches remain unmeasured.

## Rendering and performance

The [benchmark](../tests/valley-performance.mjs) uses a 1440 × 960 Chromium viewport, seed 0, five-second samples and both renderers. The crowded scenario requests a raid and moves a mixed crowd with fog enabled. It does not simulate 200 simultaneous attacks. Values are measured frames per second for this machine.


| Renderer | Scene | 0.59 FPS | 0.61 FPS | 0.62 FPS | 0.62 p95 frame time |
| --- | --- | --- | --- | --- | --- |
| WebGPU | opening | 60 | 60 | 60 | 17 ms |
| WebGPU | matched towns | 60 | 60 | 60 | 17 ms |
| WebGPU | 200 moving | 50 | 60 | 60 | 17 ms |
| WebGPU | 256 structures | 60 | 60 | 60 | 17 ms |
| WebGPU | crowded town with raids | 44 | 54 | 57 | 17 ms |
| WebGL2 | opening | 60 | 60 | 60 | 17 ms |
| WebGL2 | matched towns | 60 | 60 | 60 | 17 ms |
| WebGL2 | 200 moving | 53 | 59 | 60 | 17 ms |
| WebGL2 | 256 structures | 60 | 60 | 60 | 17 ms |
| WebGL2 | crowded town with raids | 44 | 60 | 58 | 17 ms |


These short samples vary with the browser, machine load, and the timing of shadow frames. Intermediate crowded builds ranged from 34 to 57 FPS. The final figures do not guarantee a frame rate on other hardware. The test stresses an Industrial town. It does not measure a full Modern city over an extended session.

- Browser profiling identified the full shadow-caster scan as a hot path. The directional light now encloses the map diagonal with a margin for tall roofs. Small unit parts use fewer polygons and limb instances rotate directly about their own pivots.
- One Iron worker went from 9,143 to 5,705 visible vertices. Frame-time effects depend on the scene.
- A [rendering test](../tests/render-lifecycle-browser.mjs) injected a single casualty and replacement into a copied snapshot. All 199 other models retained their identity. Four cycles of loading and resetting the benchmark returned to 6,281 meshes every time on each renderer. A longer memory test would be needed to evaluate extended play.
- The model reviews cover 142 building variants, 64 active unit variants including the starting rider, and six worker appearances in each of seven ages. Both renderers passed the review scripts. Human-readable contact sheets and validation output stay in the ignored test-results directory. Sampled images were inspected for visible overlap and framing.

## Maintenance and remaining risks

The simulation owns prices, unlocks and combat. Browser code still mirrors some rules for instant feedback. The [roster suite](../tests/era-roster.test.mjs) checks the boundary using the compiled simulation. The same browser catalog now drives the player reference, model review and offline portrait renderer. Keep [development checks](development.md) current with new ages.

The project mask is a JavaScript number. Split it into words before adding project 54. Keep the two building unlock words independent. The main browser coordinator is still large. Moving its HUD and selection updates into smaller modules incrementally is safer than rewriting the control path during an art pass.

The layout format stays unchanged. Some infrastructure, industrial machinery, bridges and decorations intentionally keep their earlier appearance. The game still uses an abstract resource economy, and the audit did not cover every map seed, browser driver or player strategy.
