# First Dawn 0.53 game audit

For the shipped fixes, measurements and follow-up work, see the [0.59 results](audit-results-0.59.md).

13 December 2026 · [Reviewed build 20a6e64](https://github.com/bsvonubisch/game-rts/tree/20a6e64) · Six ages · Four battlefields

**Fix rival progression before increasing raid strength or adding another age.** Nine of twelve peaceful starts failed to reach Industrial within 90 game minutes. Once the rival can reliably pay for its upgrades, measure army pressure again. A stronger early wave would hit the maps with the weakest player starts hardest.

This review adds repeatable diagnostics and corrects browser test setups. All suggested rule changes below are proposals. The live economy, art, saves and progression are unchanged.

The map and trade findings come from simulation runs. The remaining gameplay risks come from following the code paths unless a browser measurement is given. Priorities reflect likely player impact.

## 1. Rival progression and map fairness

### High · Stone shortages stall the rival and the layout workflow

With raids disabled, the rival continued gathering and building. Across the 12 normal starts it reached Bronze in 269–278 seconds, Iron in 717–747 and Medieval in 1,235–1,336. The divergence comes later. Times below are elapsed game minutes and seconds, rounded to the nearest sampled second.

| Battlefield     |   Gunpowder | Industrial | Industrial with double surface stone | Industrial match, normal → double |
| --------------- | ----------: | ---------: | -----------------------------------: | --------------------------------: |
| Frontier Valley |       26:50 |      40:52 |                                38:46 |                         3/3 → 3/3 |
| Amber Plains    | 31:45–33:06 |     >90:00 |                          42:24–42:40 |                         0/3 → 3/3 |
| Gull Coast      | 65:20–66:51 |     >90:00 |                          42:24–42:40 |                         0/3 → 3/3 |
| Mirror Lake     | 31:45–33:06 |     >90:00 |                          42:24–42:40 |                         0/3 → 3/3 |

At 90 minutes all nine stalled towns had the 200 metal and every other input except stone. Gull Coast held 89–118 stone. Plains and Lake held 671–705. They needed 1,200. Between 15 and 17 of 20 rival workers were idle. A separate [Match rival run](../simulation/rival_scenario.rs#L92) with the player's starting town advanced to Industrial also exhausted its 4,200-second catch-up budget on the same nine starts.

Changing only the yield of existing surface stone sites from 800 to 1,600 in memory removed both failures. This establishes that supply matters. It leaves several policy choices to test individually.

- The [fort plan](../simulation/rival_forts.rs#L16) spent 2,150 stone on 51 walls, eight corners, three gates and two towers at [normal prices](../simulation/economy.rs#L172). All five [age advances](../simulation/ages.rs#L3) together cost 3,200 stone. Reserve the next age's stone before closing low-priority stretches of wall.
- The [rival economy](../simulation/rival_economy.rs#L86) plans one shaft and caps mine staffing at two before Industrial. A [Gunpowder mine load](../simulation/workplaces.rs#L43) includes only three stone, down from ten at the first grade. Use spare workers when the limiting material runs short. Test a second stone-only shaft.
- The [gathering boundary](../simulation/settlement.rs#L298) rejects sites over 34 world units west of home. Check reachable reserves on each side before finalizing a map. Permit safe expansion when local deposits run out.

Proposed target for the next release — all 12 normal peaceful starts reach Industrial within 60 minutes and all 12 matches complete at shared prices. Then widen the seed set and repeat with raids enabled, populated layouts, staffed towers and contested deposits. Keep the stone multiplier confined to the experiment.

### Medium · The rival pays shared prices but has fewer strategic options

The [rival recruitment checks](../simulation/rival_economy.rs#L277) use the player's prices, housing limits and research gates. The rival also pays the shared age costs and uses the same advancement times. Disabling raids leaves its economy active. Preserve these rules.

The [research plan](../simulation/rival_economy.rs#L136) chooses only six of 37 projects. The [military planner](../simulation/rival_economy.rs#L370) processes one troop order at a time across producers. Once stone is reliable, compare two fully funded towns over five minutes. Count trained troops, tower replacements, defenders left at home and attackers reaching the player. Test parallel orders at separate staffed buildings and situational choices like mine hoists before raising raid numbers.

### High · Opening difficulty varies with the battlefield

A passive opening sent two workers to wood and one to stone once. The player spent nothing. The five starting troops defended automatically. The first raid departed at 2:01 in every run. Four or five waves departed within ten minutes. All starting huts and stores survived.

| Battlefield     | Time to afford a hut | Wood / stone at 2:00 | First battle warning | Survivors at 10:00, out of 8 |
| --------------- | -------------------: | -------------------: | -------------------: | ---------------------------: |
| Frontier Valley |                 20 s |            370 / 110 |                 2:20 |                          7–8 |
| Amber Plains    |              29–32 s |         180–240 / 80 |            2:28–2:30 |                            6 |
| Gull Coast      |              29–32 s |         180–240 / 80 |            2:28–2:30 |                          4–6 |
| Mirror Lake     |              29–32 s |         180–240 / 80 |            2:48–2:49 |                          3–7 |

Frontier Valley gives the largest early building budget. Mirror Lake warns later yet lost as many as five units. On seed 17, Plains and Coast recorded a first casualty at 2:33. Preserve visible attack and loss cues. Compare warning-to-contact time and time to replace a worker before reducing warnings or raising pressure.

[Mirroring deposits](../src/world/frontier-resources.ts#L22) along one axis does not mirror walking distances to the two storehouse doors. Score maps on first delivery times, available building space, routes around towers and reachable stone before the next age. Retain the distinct terrain and offer Frontier Valley as a forgiving start if that difference is intentional.

## 2. Economy, combat and recovery

### High · Two trade loops replace gathering indefinitely

In isolated ten-minute runs, one processor and one trader worked without access to deposits. Each run began with 100 raw units and no finished stock.

| Production chain                         | Raw left | Finished goods left | Raw returned per 10 processed over many full lots |
| ---------------------------------------- | -------: | ------------------: | ------------------------------------------------: |
| Sulfur → gunpowder → sulfur              |       98 |                  50 |                                                12 |
| Iron → metal → iron, Improved metallurgy |       12 |                 116 |                                                13 |

The [refining yields and trade lots](../simulation/workplaces.rs#L6) let the player sell part of the output to pay for the next batch. Normal metal production breaks even. The loop costs time, labor and buildings, but once established it bypasses resource scarcity.

Keep all resources tradable. Give imports and exports separate prices and verify **every** conversion cycle, including routes through wood and other intermediates. A direct return of nine sulfur per five gunpowder and six iron per four metal would put these two paths below break-even. Recheck the Industrial transition with and without imports.

### High · A player can lose the ability to rebuild

[Manual demolition](../simulation/economy.rs#L1468) protects the last storehouse. [Combat](../simulation/combat.rs#L967) can still destroy it. Before warehouses, a player without 60 wood and 30 stone can lose their only delivery point and [worker producer](../simulation/roster.rs#L124). The [rival has a defeat rule](../simulation/settlement.rs#L171). I found no equivalent player recovery or defeat flow.

Test three cases separately. Allow a funded rebuild, keep a viable warehouse or incoming trade alive, and give a genuinely stranded player a clear end screen or one emergency rebuilding option. Cover zero surviving workers and pending training too.

### High · Destroying cheap fort sections can suppress raids

[Every destroyed rival structure](../simulation/combat.rs#L823) adds 35 seconds to the same timer, including individual wall pieces. Four sections add 140 seconds before elapsed time. The [ordinary Industrial interval](../simulation/rival_army.rs#L303) is roughly 27–47 seconds. Cap the total recovery window per engagement and tie it to real economic losses. Test a breach, a destroyed production building and a lost army separately.

### Medium · Age transitions change the value of an army

- [Whole-town conversion](../simulation/ages.rs#L28) preserves orders, health fraction and paid queue progress. Existing and queued siege units and carts can become cannons and tractors before the [research gates](../simulation/academy.rs#L160) for new recruits. Keep the promised conversions, disclose this distinction in the Academy and measure the advantage from queuing just before advancement.
- A 230 HP knight and a 150 HP rider both become a 115 HP scout. The [Industrial guard bonus](../simulation/combat.rs#L158) still checks the old rider ID. Decide whether scouts should count as mounted. Test both factions and preview the change before the player advances.
- [Research](../simulation/academy.rs#L175) has 37 projects, split 0 / 5 / 5 / 5 / 6 / 16 by age. Industrial accounts for 75 of 124 base researcher-minutes. Four eligible researchers with Scholarship can clear those 16 projects in about 15 minutes without interruptions. Measure single-researcher and fully staffed towns before extending timers again.

## 3. Player feedback, logistics and saved towns

| Priority | Observed behavior                                                                                                                                                                                        | Acceptance check                                                                                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| High     | [Training time in the panel](../src/main.ts#L1928) omits [staffing](../simulation/training.rs#L87). A tractor shown as 18 seconds takes 72 at 1/4 staff or 24 at 3/4, before bonuses.                    | Show effective time, remaining queue time and a waiting state at zero staff. Recalculate mid-order.                                                                                              |
| High     | [Layout checks](../src/game/layout.ts#L160) cover map bounds and terrain, but [restoration](../simulation/economy.rs#L1430) can suppress covered mineral deposits that normally block construction.      | Preview conflicts on the chosen map before replacing the town. Offer relocation or cancellation and retain the saved original.                                                                   |
| Medium   | The [layout controls](../src/ui/layout-controls.ts) restore a building plan. A reset can discard live stock, queues and army composition.                                                                | Label the scope, show the selected map and staffing choice, and protect unsaved progress before reset.                                                                                           |
| Medium   | [Public health](../src/game/technologies.ts#L52) says per tick. [Healing](../simulation/combat.rs#L771) uses elapsed seconds. The [warehouse bonus](../simulation/lib.rs#L328) takes the strongest site. | Say “+1 HP per second” and indicate where bonuses do not stack. Check two partly staffed sites.                                                                                                  |
| Medium   | [Rail freight](../simulation/rail.rs#L157) competes with assigned carts, consumes coal and waits up to six seconds to batch eight loads. Removing a route can credit cargo immediately.                  | Show source and destination coverage, last delivered cargo and the reason a train is waiting. Test route removal in transit and compare delivered loads per minute with carts on the same route. |

Keep attack alerts, minimap signals and recent losses visible under fog. Include a short-viewport check with a long queue, a raid warning and a selected workplace together. In the clay models, retain roof colors by function across ages. Test silhouette recognition at normal zoom with team colors hidden, especially for trade versus storage and factory versus steelworks.

## 4. Historical direction by age

The current [roster](../src/game/roster.ts#L229) mixes Roman, medieval European and later industrial themes. Use a European and Mediterranean reference timeline for the core settlement, with deliberate exceptions named in the design. Age boundaries vary by region. The following suggestions aim for internal consistency. Keep the existing clay styling and stable unit IDs.

| Age             | Keep                                                                                                                                                                                                                                      | Change or clarify                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I · Stone       | Small farming settlement, timber homes, archers and foraging. [English Heritage](https://www.english-heritage.org.uk/learn/story-of-england/prehistory/daily-life/)                                                                       | The requested opening rider arrives an age before mounted recruitment. Keep it as an explicit scouting exception or give the scout a foot model until Bronze. [Ancient DNA research](https://pubmed.ncbi.nlm.nih.gov/38843826/) places widespread horse-based mobility much later than early farming.                                                                                                                       |
| II · Bronze     | Organized learning, mining and early specialist labor. Call the Academy a scribal school for this age. [Met student tablet](https://www.metmuseum.org/art/collection/search/321878)                                                       | Label deposits copper and tin, with bronze credited on delivery to preserve the economy. [English Heritage on alloys](https://www.english-heritage.org.uk/learn/story-of-england/prehistory/introduction/). Move the chariot here before armored cavalry. Retain archers for this period.                                                                                                                                   |
| III · Iron      | Ironworking, carts and organized infantry. [English Heritage on Iron Age life](https://www.english-heritage.org.uk/learn/story-of-england/prehistory/introduction/)                                                                       | A legionary implies Rome. Use “Heavy infantry” for a neutral identity. Give riders a cavalry model. Bronze crossbow parts do not date a unit to the Bronze Age. The [Chinese archaeological comparison](https://www.cambridge.org/core/journals/antiquity/article/crossbows-and-imperial-craft-organisation-the-bronze-triggers-of-chinas-terracotta-army/DB32EADD77493B84692756138D21D036) fits a later, regional variant. |
| IV · Medieval   | Keeps, knights, guilds and specialized trades. [Met on European horse armor](https://www.metmuseum.org/essays/horse-armor-in-europe)                                                                                                      | Introduce the standard crossbow unit here. Move [merchant guilds](https://www.worldhistory.org/Medieval_Guilds/) here if trade starts earlier, or give the existing Age V project a more specific name such as “Trade networks”.                                                                                                                                                                                            |
| V · Gunpowder   | Expanded trade, specialized workshops and field engineers. [Met on early modern exchange](https://www.metmuseum.org/essays/europe-and-the-islamic-world-1600-1800)                                                                        | Make improved output the advancement milestone. Call the new refined resource “Bar metal” or “Mill products” so the game acknowledges earlier ironworking. Keep the distinction between raw sulfur and finished goods.                                                                                                                                                                                                      |
| VI · Industrial | Coal, steam power, [railways](https://blog.scienceandindustrymuseum.org.uk/1830-a-rebellious-year/) and the [electric telegraph](https://collection.sciencemuseumgroup.org.uk/objects/co32899/cooke-and-wheatstone-five-needle-telegraph) | Decide how late this age runs. For a 19th-century endpoint use “Standardized parts” in place of “Assembly lines”. For a period extending to 1914, keep the latter as a late project. [The Henry Ford](https://askus.thehenryford.org/K12/faq/433848) dates its moving automotive line to 1913.                                                                                                                              |

The rider and Bronze crossbow were explicit earlier design choices. Treat changing either as a design decision. A roster change should update the model, portrait, tooltip, garrison text, rival equivalent and saved-town presentation together.

## 5. Code hierarchy and expansion risks

**Keep the ownership boundary.** Rust owns rules in a 30 Hz worker. TypeScript owns the world, interaction, rendering, sound and presentation. [Roster tests](../tests/era-roster.test.mjs) already exercise producer eligibility, prices and refunds across the six ages. Use these as protection for small extractions.

| Priority                | Risk                                                                                                                                                                                                   | Recommended boundary and test                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before adding buildings | [Building unlocks](../simulation/roster.rs#L102) use all 32 bits of one word. A 33rd ID cannot be represented. The 37 technology bits are separate and travel through a JavaScript number.             | Use versioned words or bytes for unlocks. Round-trip building 31 and 32 together, high research bits and old layouts. Migrate research before exceeding 53 exact integer bits.                    |
| High                    | The [worker](../src/sim.worker.ts), [WASM declarations](../src/simulation/api.ts), [snapshots](../src/simulation/snapshot.ts) and rival mapping repeat command names, field positions and numeric IDs. | Define a typed command union and one checked schema for IDs, strides, costs and durations. Assert producer and consumer agreement during the build. Keep stable save IDs.                         |
| Medium                  | [main.ts](../src/main.ts) holds 3,993 of 21,836 TypeScript lines across 98 files. Changes to a single selection panel touch frame coordination.                                                        | Extract building and recruitment presenters first, then placement and input controllers. Keep startup and frame scheduling in main. Test panel output from snapshots, including partial staffing. |
| Medium                  | [economy.rs](../simulation/economy.rs) and [combat.rs](../simulation/combat.rs) hold 2,991 of 9,759 Rust lines across 27 files. Broad parent imports hide dependencies.                                | Separate construction, delivery, damage cleanup and raid scheduling. Move one rule at a time and replay identical inputs before and after.                                                        |
| Medium                  | [World initialization](../src/world/world.ts) constructs mutable grid and resource data while presentation helpers import world state.                                                                 | Pass immutable battlefield definitions into layouts and formations. Keep live navigation state separate. Verify that loading a second map cannot reuse the first map's blocked cells.             |

## 6. Performance and verification

Local headless browser, 1,440 × 960, seed 0, raids off. [The benchmark](../tests/valley-performance.mjs) samples five seconds per scenario after a 1.4-second settling period. The 95th percentile is the frame time below which 95% of frames finished.

| Workload                    | WebGPU FPS | WebGL2 FPS | 95th percentile frame time |
| --------------------------- | ---------: | ---------: | -------------------------: |
| Opening                     |         60 |         60 |                      17 ms |
| Matched settlements         |         60 |         60 |                      17 ms |
| 200 moving Iron Age units   |         48 |         52 |                      33 ms |
| 256 structures, eight units |         60 |         60 |                      17 ms |

**Profile moving crowds first.** [Pair separation](../simulation/lib.rs#L385) has up to 19,900 pairs at 200 units and 130,816 at 512. [Training exits](../simulation/training.rs#L132) scan a 144 × 144 grid. The worker's sampled simulation times during movement were under 1 ms. They do not establish where the frame cost went. Compare animation, health bars, paths, scene submission, GPU time and worker steps separately before changing collision behavior.

The current FPS assertion only checks for a positive value. Add a repeatable comparison on the same hardware with 200 moving units **and** a populated town, active raids, fog, roads, a bridge crossing and a 15-minute memory check. Record frame times and stuck units together. No claim about lower-end hardware follows from this short run.

### Reproduce the review

From the repository root with the [development prerequisites](development.md) installed, run the checks and start the preview.

```sh
npm run check
npm run audit:balance
npm run dev
```

In a second terminal run `npm run test:valley-performance`. The [balance script](../tests/balance-audit.mjs) writes two JSON files under `test-results/`. It uses the [same battlefield loader](../tests/support/battlefield.mjs) as the layout tests, real WASM, fog enabled and seeds 0, 17 and 191 per map. Opening and peaceful scenarios run at 30 steps per second with one-second sampling. Match uses the game's own accelerated setup. Each scenario starts fresh. It excludes rendering and road feedback from the browser. The opening measures exposure under one fixed order. Human win rates remain unknown.

The build, type checks and **245 automated tests passed**. Selected browser checks passed on WebGPU and WebGL2 for the rival, recruitment UI, Industrial town, Academy queue and audio. Two legacy town tests now use their intended seed and explicit manual staffing. The audio test samples the actual bridge. [Deployment checks](../.github/workflows/pages.yml) do not cover the separate browser suites. This audit did not run every browser script or a human campaign through all six ages.

## Suggested delivery order

1. **Make the rival reliable.** Reserve stone, improve mine staffing and verify ordinary starts plus matched saved towns before changing raid sizes.
2. **Close economy and recovery gaps.** Test trade cycles, stranded players, mineral conflicts and the wall timer. Protect paid queues and existing layouts.
3. **Make results legible.** Correct staffing times, health and bonus labels. Explain age conversions and verify the mounted counter on both sides.
4. **Before expanding further**, widen building unlocks, extract the selection panels, profile crowded battles and settle the historical roster. Change one system per measured release.
