# Playing First Dawn

## Play

Click the **age name** or open the **?** menu and choose **Age guide**. Each tab explains what you gain, which building trains each new unit and what to research. The bottom of the guide tracks the cost of your next age. Research unlocks tools and upgrades. To advance, select your government building and pay the age cost. The [age reference](age-reference.md) lists costs and training times.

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
| Pan                                | Mouse at any edge or corner, WASD or arrow keys                                                                                                 |
| Rotate                             | Q / E, or drag with the middle mouse button                                                                        |
| Tilt                               | Drag vertically with the middle mouse button                                                                       |
| Zoom                               | Mouse wheel                                                                                                        |
| Move camera on the map             | Click the minimap                                                                                                  |
| Save / recall a group              | Ctrl + 1–9 / 1–9                                                                                                   |
| Pause or resume movement           | P                                                                                                                  |
| Clear selection / cancel move mode | Escape                                                                                                             |
| Show controls                      | H or the question-mark button                                                                                      |

Choose Grid, Line, or Wedge in the Orders panel. A gold ground ring marks each selected unit. Stone Age workers wear amber clothing and carry stone axes; Bronze Age workers wear linen tunics, wrapped caps, ochre aprons and carry bronze tools; Iron Age builders wear amber tunics, full leather tool aprons, boots and uncovered curly hair, and carry iron tools. Warriors retain teal military colors with iron helmets and armor. The 200-unit button resets the battlefield into an army test; Reset restores the settlement with three workers, two melee warriors, two ranged units, and one horse rider, one hut, one storehouse, and empty resource stocks.

A green formation preview shows destination slots and facing while dragging; Escape cancels it. Units keep the chosen facing when they arrive. Gold route lines show selected units’ remaining paths around obstacles, including gathering, deliveries, construction and combat. Deselection hides them; arrival removes them. Crowd avoidance can nudge formation positions while units pass one another.

The minimap starts at the top left with north up. It follows the camera in quarter turns, and the arrow beside N always points north. Click a spot on the map to center the view there. Drag the title to reposition it or double-click to reset. You can also focus the title with Tab and use arrow keys to move it or Home to reset. The position is saved in this browser. Resource totals and worker activity counts are in the top bar. Click Wood, Stone, Bronze, Iron, People, or Housing for live details directly beneath the top bar, and use Escape or the close button to dismiss them. Worker counters still cycle through the matching workers. Selection details and contextual controls appear on the right only when something is selected: Orders for combat units, construction for workers, and recruitment for training grounds. Starting and newly built buildings show their name above the model only when selected. The introductory help panel stays closed until opened with Help.

Developer tools show FPS, grant resources, advance one age at a time through Modern, and spawn units near the camera on open ground. Spawning respects housing, occupied ground and the 512-unit limit including queued recruits. Loading a test city replaces your settlement. Use Help to review the controls.

## Gather and build

Start with zero resources. Assign some workers to trees and others to stone deposits. Workers carry up to ten resources per trip and automatically deliver them to a reachable completed storehouse before returning to work. Only delivered resources can be spent. Nearby deposits of the same kind are sought when a node is exhausted. Stop or move orders interrupt work; any carried resources remain with the worker until a later gathering order sends them to deliver.

| Building         | Cost                 | Purpose                                                                                     |
| ---------------- | -------------------- | ------------------------------------------------------------------------------------------- |
| Hut              | 40 wood + 20 stone   | Housing for eight people, ten with Timber framing                                      |
| Storehouse       | 60 wood + 30 stone   | Resource drop-off and worker recruitment; workers choose a nearby reachable completed depot |
| Training grounds | 100 wood + 60 stone  | Trains warriors and ranged infantry after construction completes                               |
| Government hall  | 120 wood + 80 stone  | Advances your settlement through all seven ages                                                  |
| Bridge    | 80 wood + 30 stone   | Opens a walkable crossing once both banks are connected                                     |
| Forester’s lodge | 80 wood + 40 stone | After finishing the hall, employ up to three foresters |
| Stable | 120 wood + 60 stone | Bronze · Chariots, then cavalry and freight carts in Iron |
| Defense tower | 160 wood + 100 stone | Bronze · Room for four existing archers, adds 4 range |
| Healer’s house | 100 wood + 60 stone | Bronze · Train healers |
| Academy | 220 wood + 180 stone | Bronze · Train researchers and choose technologies for your town |
| Banner | 10 wood | Bronze · Decorative flag |
| Bronze statue | 20 stone + 30 bronze | Bronze · Cast bust on a plinth |
| Flower bed | 5 wood + 5 stone | Bronze · Decorative planting |
| Deep mine | 160 wood + 120 stone | Iron · Expand from one miner to four |
| Stone wall | 5 wood + 30 stone per section | Iron · Drag to build a line |
| Gatehouse | 40 wood + 60 stone | Iron · Friendly passage through a wall |
| Siege workshop | 160 wood + 100 stone | Iron · Train rams and later trebuchets |
| Keep | 220 wood + 300 stone | Medieval · Train knights and station up to four existing crossbow guards |
| Sawmill | 160 wood + 80 stone | Medieval · Employ up to three sawyers |
| Trading post | 140 wood + 100 stone | Gunpowder · Research Trade charter, then assign up to three traders |
| Smelter | 180 wood + 140 stone | Gunpowder · Assign up to three workers to refine iron into metal |
| Powder mill | 160 wood + 120 stone | Gunpowder · Assign up to three refiners |

You begin with a single horse rider. Your first chance to replace that rider comes when you unlock the stable in Bronze. The government hall shows the next age’s buildings, new recruits and training locations. Existing riders upgrade automatically to chariots in Bronze and cavalry in Iron. Research preserves active orders and paid queues.

Research Bronze at the government hall for 300 wood and 200 stone in 25 seconds. Iron costs 500 wood, 400 stone and 200 bronze and takes 40 seconds. In Iron, select the civic hall and choose **Advance to Medieval Age**. Pay 750 wood, 600 stone, 200 bronze and 300 iron. After 60 seconds spearmen become pikemen with extra reach, and new recruits at the garrison yard use the upgraded form too.

In Medieval, select the town hall and choose **Advance to Gunpowder Age**. Research costs 1,000 wood, 800 stone, 250 bronze and 400 iron and takes 75 seconds. Existing crossbow units become musketeers, including those in towers. A musketeer has range 16 in the field and 20 in a bastion or citadel.

### Academy research

In the Bronze Age, train a **researcher** at a completed Academy. Keep them stationary within 12 units of any completed Academy. Select the Academy, choose an age tab and click a technology. A book marks each active researcher and the project appears above their Academy. If two Academies are in reach, the nearest one gets credit.

All Academies work together on one project. The table shows base times with one researcher. Two researchers halve them. Click a technology to start, then click more to queue them. A finished technology automatically gives way to the next one. Use the arrows to reorder projects, **Pause** to hold the entire queue or **×** to remove an entry. Moving a project to the front changes the active research. Removing a project keeps its progress if you add it again in the same match. Your queue survives age changes, and earlier tabs remain available. Research waits when no researchers are in range. Discoveries apply to the whole settlement and survive saving a layout. The queue and unfinished progress reset on layout load.

| First age | Technology | Time | Effect |
| --- | --- | ---: | --- |
| Bronze | Forestry | 1:30 | Chop trees 25% faster |
| Bronze | Masonry | 1:45 | Construct buildings 25% faster |
| Bronze | Herbal medicine | 2:00 | Recover 2 HP/s between fights |
| Bronze | Coppicing | 1:30 | Foresters produce timber 25% faster |
| Bronze | Trail craft | 1:45 | Workers move 10% faster |
| Iron | Prospecting | 2:00 | Gather surface minerals 25% faster |
| Iron | Reinforced wagons | 2:00 | Cart capacity rises from 4 to 6 loads |
| Iron | Scaffolding | 2:15 | Workers repair buildings 50% faster |
| Iron | Iron axles | 2:00 | Freight carts move 20% faster |
| Iron | Field care | 2:15 | Healers restore 8 HP/s instead of 5 |
| Medieval | Timber framing | 2:30 | Each home houses 10 people |
| Medieval | Apprenticeship | 2:30 | Train all recruits 25% faster |
| Medieval | Scholarship | 2:30 | Research technologies 25% faster |
| Medieval | Water wheels | 2:15 | Each sawyer boosts timber by 30% |
| Medieval | Relay stables | 2:30 | Riders and knights move 15% faster |
| Gunpowder | Trade charter | 2:30 | Unlock Trading post |
| Gunpowder | Civil engineering | 3:00 | Train field engineers |
| Gunpowder | Artillery | 3:30 | Train field cannons |
| Gunpowder | Mine hoists | 2:45 | Mine loads in 6s instead of 9s |
| Gunpowder | Merchant guilds | 3:00 | Traders exchange lots every 9s |
| Gunpowder | Efficient refining | 3:00 | Refiners finish batches in 8s |

### Production and trade

**Powder mills.** Gather raw sulfur from yellow deposits or level 4 mines, then assign workers to a powder mill. Each worker draws 10 sulfur from storage and adds 5 gunpowder when their 10-second batch finishes. Without enough sulfur, production waits. Only finished gunpowder counts toward recruitment.

**Smelters.** A worker turns 10 iron into 5 metal every 10 seconds. Efficient refining reduces both the smelter and powder mill cycle to 8 seconds. Watch the metal counter or the government hall to see how close you are to the 200 metal requirement for Industrial.

**Minimap.** Visible rival buildings appear as outlined red squares. Troops appear as bright red dots and workers as lighter ones. The minimap respects fog and sniper concealment.

**Radar station.** From Industrial onward, choose **Army → Radar station** with a worker selected. It costs 320 wood and 260 stone. Once built, it reveals the entire battlefield, including moving rivals, without an operator. Additional stations keep the map visible if one is destroyed. When the last one is gone, explored terrain stays on the map and live sightings depend on local vision again.

**Modern advancement.** Select the Industrial city hall. Pay 1,800 wood, 1,400 stone, 450 bronze, 650 iron, 350 refined metal and 200 coal. After 150 seconds your existing tractors become freight trucks and keep their assignments. Your Factory becomes a Vehicle plant. Research Steam power if you skipped it. The Institute of technology becomes a Research campus and keeps your research queue. The Communications center continues to warn you of incoming raids.

**Vehicle plants.** Assign up to four machinists. Each contributes 25% of base production speed. Research Armored transport for carriers and Heavy artillery & tanks for tanks. A tank costs 150 wood, 90 refined metal and 30 coal before discounts. Existing armored carriages and heavy artillery upgrade automatically. Orders already paid for finish at the original exit and retain their refund value. Order new tanks at the Vehicle plant. The Artillery works still produces field artillery.

**Armored carriers.** In Modern, select machine gun infantry, snipers, RPG infantry, field medics or engineers and right-click a carrier. It waits for up to four passengers. Hover over the carrier to see portraits and counts by troop type. The number above the health bar counts only people already inside. The selection panel also lists troops on their way to board. Ranged passengers fire automatically. Nearby infantry still keep pace with a moving carrier within 8 units.

Select the carrier and click **Unload** beside one name, **Unload here** for everyone, or **Unload at…** and click the destination. A passenger stays aboard if there is no clear ground. Move into open space and unload again.

**Area strikes.** The impact circle affects units and buildings on both sides. Troops inside carriers and towers, concealed units and aircraft can all take damage. Bridges are exempt.

**Machine gun infantry.** Rifle infantry upgrade automatically, including garrisoned units. Each burst deals three hits for a total of 36 damage if all land. Train new infantry at the City barracks.

**Scout cars.** The Scout stables become a Scout garage. Each mounted scout upgrades to a scout car paired with a drone. Send the car to explore. The drone travels with it and increases sight from 32 to 42 units without a separate order or housing slot.

**Airport and strike drones.** In the Modern Age select a worker and choose **Economy → Airport**. Reserve 32 × 16 clear ground and pay 360 wood and 280 stone. Each independent drone takes 15 seconds at base speed, costs 50 wood, 35 refined metal and 10 coal before discounts, and reserves one housing place. The Research campus continues its own work separately.

Select the Airport and right-click land or water to set its rally point. Drones launch from the marked pad and fly straight to it. Select a drone and right-click to scout, or Shift-right-click to queue waypoints. Double-click one to select the same type. Each drone reveals an area with a radius of 48. It can fly over walls, buildings and rivers without creating roads. An explicit attack order commits it to a single enemy ground unit or building. The drone disappears on a successful hit. It stays available if its target disappears. Right-click terrain to cancel. A scout car keeps its separate companion for vision.

**Modern infantry and vehicles.** Industrial guards become snipers, rifle infantry become machine gun infantry, field artillery becomes rocket trucks and heavy artillery becomes tanks. Snipers only move on your orders. They fire at infantry and workers in range, favoring infantry, and only become visible to enemies while moving. RPG infantry favor vehicles and buildings. All three Modern infantry types can enter a tower or fort. Your own concealed snipers pulse in place and stay selectable. Select a tower to view its occupants, their health and range.

**Assigning units.** Hover over a completed building with an eligible unit selected. A gold arrow shows where a right-click can station a guard, assign a worker or put a freight vehicle on deliveries. The blocked cursor means the corresponding places are taken, including those reserved for guards on their way. Workers repair a damaged building first.

**Harbor and landings.** From Bronze, select **Harbor** under the minimap. Found a dock with a transport for 100 wood and 40 stone. Choose a shore or let the town find one. The lagoon on Twin Harbors is separate from the open ocean. Select infantry or workers and right-click the boat, or use **Board selected**. The boat waits for boarding. Click **Land troops**, then choose another beach. Anyone without space stays aboard. Use **Return after landing** for an automatic trip home. A Bronze rowboat has four seats. Later ships grow to twelve seats, with more room required for mounts and vehicles. Empty a boat before dismantling its dock.

**Coastal freight.** Research Railway engineering in Industrial and finish one rail depot. Open the freight desk from the depot or select **Freight** in the top bar. Choose export and import goods and how much to keep in town. Drag the engine to the pier or click **Connect pier**. The link costs 120 wood and 60 stone, including its crew. You can have one coastal contract per town. Changing goods or the reserve at the same terminal is free.

A departure takes up to ten whole lots from surplus stock every minute. Steam Junction keeps 300 wood and swaps up to 200 excess wood for 60 iron, using 8 oil or 2 coal per trip. Rail City keeps 400 wood and imports up to 40 refined metal. Electric trains take 18 seconds at full power or 30 seconds on backup. Steam takes 20 seconds burning oil or 24 seconds burning coal. Pause to finish the current trip and hold the next one. Repair a damaged terminal or restore its connecting track to release a held train. Losing the terminal returns undelivered export cargo.

**Local rail.** Staff two depots and join their tracks. Keep track within 10 of each depot and storage within 18 of the receiving end. The other depot collects from mines, oil drills and lodges within 28. A branch ending near a remote producer acts as a siding with a pickup radius of 14. Select the end to see its reach. Trucks can deliver there when it cuts down the drive. The crew finishes interrupted loads on foot. See the [freight guide](railway-plan.md) for costs and town comparisons.

**Rail city.** Open Layouts and load Rail city with staffing enabled. This preset contains two operating freight lines, 20 mixed perimeter towers, nine anti-air stations, startup supplies and room for expansion. It uses its own terrain seed. Loading it leaves your saved layout intact.

**Oil and offshore drilling.** Research Petroleum drilling in Industrial and use a worker to build an Oil drill for 180 wood and 120 stone. Each pumpjack supplies 0.6 oil per second directly and fills a 36-oil tank at the same rate when connected to a working line. One tank wagon carries up to 48 extra oil alongside normal cargo. Local steam engines burn 6 oil to run faster or automatically use 1 coal when oil runs low. The town holds up to 240 oil in a separate reserve. In Modern, research Offshore platforms and rotate a coastal well with its back towards open water. The placement hint confirms an offshore rig, which supplies 1.2 oil per second directly and another 1.2 by rail. Click the oil counter to visit a drill, locate a leak or check a delivery. The graph shows the net change in stored oil over the last minute of play. Gold dots mark tanker arrivals. A falling line between deliveries is normal if the next train brings enough oil to cover the drop. A well below half health stops producing and spills one oil per second. Repair it to at least half health to stop the leak.

**Electricity.** Select **Raw → Oil** or **Power** in the top bar for fuel, generation and demand across town. Each Modern power station costs 320 wood and 260 stone. It supplies 24 MW on its own and up to 60 MW with oil. It burns only the fuel needed to meet demand, up to one oil per second per station. Add another station when demand exceeds capacity. If fuel runs out, build or repair a well.

| Building | Demand |
| --- | ---: |
| Airport | 16 MW |
| Vehicle plant | 12 MW |
| ICBM silo | 10 MW |
| Construction yard or radar station | 6 MW |
| Research campus, smelter or powder mill | 4 MW |
| Anti-air station | 3 MW |
| Railway depot | 2 MW |

At full power, vehicle plants, construction yards and airports produce 25% faster, or 50% faster with Grid control. Shortages slow those queues, research and refining. Even without a station, they still run at 65% of base speed. Defenses, repairs and basic training remain available.

The placement preview shows the new building’s electrical demand and the spare capacity or shortfall it would leave on today’s grid. Select an existing site to check its draw and production speed or backup status. The cooling towers release more steam as the load rises.

**Power priority.** Open **Raw → Oil**. In Steam Junction, choose **Oil first** for speed or **Coal first** to save oil. The other fuel takes over when needed. In Rail City, **Even** shares a shortage evenly. **Vehicles** prioritizes vehicle plants, construction yards and the airport. **Research** covers research and refining. **Rail** protects local trains and the pier service. Changing priority preserves cargo, queues and research already in progress.

In the **Freight desk**, choose **Follow** on a local line or a moving coastal train. Use the wheel to zoom while following. Press **Esc**, pan, or select **Stop following** to take back the camera. The line number focuses the pickup depot instead.

With **Grid control**, a fully powered city with at least 48 oil gives the chosen sector a 20% boost. The boost burns 0.8 extra oil per second. It stops near 12 oil or during a shortage. **Even** saves fuel. Express trains make a 15-second pier trip and take up to 12 lots per minute. A departing train commits its cargo, so changing priority in transit only affects its speed.

**Freight trucks.** Right-click a mine or lodge to collect its output. A truck carries eight loads, ten with either Reinforced wagons or Container shipping, and twelve with both. Container shipping takes 240 seconds of base research. Industrial loading yards hold eight loads and Modern yards hold twelve.

**Trading posts.** Choose a route, set an export and an import, then press **Start trade**. Each post saves three independent routes. Traders run them in order, one route per trader. If you have more traders than routes, the extra traders repeat the routes in order. With fewer traders, the last routes wait for workers. Select a route and press **Stop trade** to end it. An exchange takes 12 seconds, or 9 with Merchant guilds. A lot is 20 wood, 15 stone, 10 bronze, 8 iron, 12 sulfur, 5 gunpowder or 4 metal. Insufficient stock pauses that exchange.

**Field engineers** repair nearby damaged buildings automatically. Select one and right-click a damaged building to choose the next repair. Engineers restore 24 HP per second to ordinary buildings and 36 to towers, citadels, walls, gates and bridges. They take one housing place like workers.

Stone Age huts have round thatched roofs, storehouses are rectangular storage lodges, training grounds are open practice rings, and government halls are tall hide pavilions with standing-stone entrances. Bronze Age homes have L-shaped courtyards, storehouses have paired silos, training grounds have open adobe yards, and government halls have three stepped terraces. Iron Age buildings have separate silhouettes: a chimney cottage, long granary, L-shaped barracks, portico civic hall with a roof lantern, compact stone lookout and open chariot workshop. Medieval cottages have timber frames, flower boxes and golden roofs. Look for the teal-roofed town hall, the keep’s four corner platforms and the turning sails of a staffed sawmill. Bridges progress from packed earth to timber, stone and dressed masonry. Units use their open ends and follow smooth bank approaches; footprints stay unchanged.

![Distinct Stone Age buildings](stone-age-buildings.png)

![The same settlement in the Bronze Age](bronze-age-buildings.png)

Building sites level the terrain across the rotated footprint, blend into the surrounding slope, and remove decorative grass beneath them. Demolition restores the original terrain and grass. Terrain is rebuilt only when sites change.

Press a disabled action to hear a short knock and see what is missing. Select workers to see the construction buttons. Decorations appear in their own section starting in Bronze. They occupy a 2×2 footprint and do not generate roads. A green footprint marks a valid site, while red indicates blocked terrain, existing buildings, or unavailable resources. Costs are deducted once when a foundation is accepted. Workers must reach the site to build, and additional workers speed up construction. Buildings can be placed over units. Occupants walk clear at their normal speed; the reserved foundation shows Clearing site and construction waits until everyone is outside before blocking movement. Selected builders then construct it; other displaced units resume gathering, delivery, construction, or queued movement after the site clears. Carried resources are retained and credited only at a reachable storehouse. New player orders override the interrupted task. If no escape route exists, placement is rejected without spending resources. Empty foundations block movement immediately. If construction is interrupted, right-click the foundation with workers selected to resume. Escape cancels an unplaced preview. Select a foundation or completed building and choose Demolish building to remove it. Construction costs are not refunded; queued recruits are refunded. Workers assigned to the demolished structure stop, delivery routes are recalculated, and the space can be rebuilt. At least one functioning storehouse must remain: finish its replacement before demolishing the existing drop-off.

Choose Grid or Free in the workers panel, or press G to toggle. Grid mode shows a local grid and aligns each unrotated footprint to two-unit tiles (huts occupy 3 × 3 tiles, storehouses and training grounds 4 × 4). Different building sizes therefore use different center offsets while sharing the same grid edges. Leave one empty tile between parallel unrotated foundations for a walkable passage; Free mode retains the exact position under the pointer. Both allow continuous rotation.

Placement shows a translucent copy of the finished building. Rotate it continuously through 360° using Q/E, the wheel, or middle-button dragging. Shift slows keyboard and wheel rotation for fine adjustments. These controls rotate the preview while placing; normal camera rotation and zoom resume afterward. The chosen orientation is retained by the building, its collision footprint, and its minimap marker. Existing buildings cannot yet be rotated after placement.

All recruitment buildings show a directional arrow and a circular unit-exit area during placement and whenever selected. The exit rotates with the building, and recruits spawn within that marked area facing outward. Placement protects production exits. Friendly units blocking a ready recruit move aside and then resume their orders; recruitment waits if no safe space is available.

Select a recruitment building and right-click open ground to set its rally point, or use **Set rally point** and click a destination. New recruits emerge through the marked exit and walk there, spreading out around occupied destinations. A gold flag and dashed line appear while that building is selected. **Clear** restores waiting at the exit; Escape cancels placement. Each building keeps its own destination through age advancement. Changing it does not change existing units' orders.

Click any building to see its purpose, construction progress, cost, builders, build time, and footprint. Storehouse stats also show the shared settlement stock. Selecting a building leaves its workers' jobs running.

The top bar shows total people / completed housing capacity. Click Housing for housed, unhoused, and vacant-place counts; there is no separate shortage line in the counter. Every recruit uses one place, including carts and rams. The starting hut provides eight places for all eight starting people. Each completed new hut adds eight places; foundations add none. Select a hut to see its assigned residents, capacity, and available places. Residents are assigned to completed huts in order. Housing is required for recruitment and dev spawning. Queued recruits reserve places immediately across all production buildings; cancelling a recruit releases its place. If houses are demolished, existing people remain and training waits for housing before producing more units. Incomplete houses provide no capacity. People do not physically move inside houses.

The three 1v1 islands are Crown Pass, Twin Harbors and Splitwater. **Layouts → Load layout** lets you try a saved town on any of them. The rival reserves space for its walls before placing buildings. Placing or moving a building clears trees at its site, with no timber payout. Cancel a preview to leave the trees untouched. Stone, bronze and iron deposits must be mined out first.

Each wild tree holds 300 wood and each stone deposit holds 800 stone. Trees lose foliage while harvested and deposits shrink. When exhausted, all wild trees and surface deposits disappear permanently. Their footprints become open ground.

### Renewable supplies

Build a **Forester’s lodge** for 80 wood and 40 stone once you have completed a government hall or reached Bronze. Each forester plants a sapling in one of the three beds, grows it and cuts it for 10 wood in 12 seconds. A forester replants after handing the load to the cart yard or delivering it to a storehouse.

The **Deep mine** unlocks in Iron. It needs open ground and supplies unlimited underground resources independently of surface deposits. Each miner brings all the listed materials together in one load every 9 seconds, plus travel. A load keeps its original contents if you upgrade during delivery. Fill the new slot after each upgrade.

| Level | Cost | Miners | Per load |
| --- | --- | ---: | --- |
| 1 | 160 wood + 120 stone to build | 1 | 10 stone |
| 2 | 60 wood + 40 stone | 2 | 6 stone + 4 bronze |
| 3 | 120 wood + 80 stone | 3 | 4 stone + 3 bronze + 3 iron |
| 4 · Gunpowder Age | 160 wood + 120 stone + 60 iron | 4 | 3 stone + 2 bronze + 2 iron + 3 sulfur |
| 5 · Industrial Age | 220 wood + 160 stone + 90 iron | 4 | 2 stone + 1 bronze + 1 iron + 2 sulfur + 4 coal |

In Medieval, place a **Sawmill** within 20 units of your lodges. Each sawyer at work adds 20% to timber production at every lodge in range. The combined bonus from all mills caps at 60%. Water wheels raises the bonus to 30% per sawyer, up to 90%. At full speed each forester cuts 10 wood every 7.5 seconds before delivery time. The sawmill needs a working lodge to benefit your settlement.

Buildings with vacancies display a staffing count. Select one to see how many more workers it needs. A building without staff shows a worker warning.

Idle builders automatically take open jobs when they complete a lodge, mine, sawmill, powder mill, smelter or trading post. Workers borrowed from other jobs return to their previous tasks. Select workers and right-click a completed building, or click **Assign idle worker** in its panel to call the nearest available worker. **Release** frees one worker. Moving a building preserves its staffing and progress. Loading a saved layout starts with fresh workers, and mines in older layouts automatically produce all three minerals.

## Train units

| Recruit | Where to train | Wood / stone | Metal in Bronze / Iron and later | Time |
| --- | --- | --- | --- | --- |
| Worker | Storehouse | 30 / 0 | 5 / 5 | 8s |
| Warrior | Training grounds | 20 / 10 | 10 / 10 | 8s |
| Archer → crossbow unit → musketeer | Training grounds → drill square | 30 / 20 | 10 / 10 | 8s |
| Chariot → cavalry | Stable | 40 / 20 | 20 / 20 | 14s |
| Spearman | Training grounds | 25 / 15 | 15 / 15 | 10s |
| Healer | Healer’s house | 40 / 20 | 15 / 15 | 12s |
| Freight cart | Stable | 65 / 20 | — / 15 | 14s |
| Ram | Siege workshop | 100 / 40 | — / 35 | 18s |
| Knight | Keep | 60 / 35 | — / 45 | 18s |
| Trebuchet | Siege workshop | 150 / 80 | — / 50 | 24s |
| Researcher | Academy | 40 / 15 | 10 / 10 | 10s |
| Field engineer | Academy | 45 / 20 | — / 20 | 12s |
| Field cannon | Foundry | 140 / 70 | — / 65 | 26s |

In Age V add **5 gunpowder per new musketeer** and **20 per field cannon** to the prices above. Existing orders keep their paid price and upgrades are free. Each field cannon includes one operator. Select either the operator or the carriage to move them together. The whole unit needs one housing place and targets enemy buildings.

In Stone you can train workers, warriors and archers for wood and stone alone. In Iron, the chariot workshop becomes the cavalry stable and the training grounds become the iron barracks. Bronze recruits also cost bronze. Recruits from Iron onward also cost iron. Each producer accepts five queued recruits. Click any occupied queue portrait to cancel that specific recruit and refund its original payment, including metal paid in an earlier age. Training pauses with the game. A finished recruit moves friendly blockers aside before spawning; displaced workers resume their jobs. Placement protects existing production exits, and new units join the army without interrupting existing selections, control groups, or worker jobs. The shared unit limit is 512, including reserved queue slots. Horse riders have distinct mounted models, four animated horse legs, and wider separation. They follow combat-unit selection and movement controls; they defend automatically when enemies approach.

## Specialists and fortifications

- **Spearmen** are slower than warriors but deal extra damage to mounted raiders. Use them near bridges or exposed workers.
- **Healers** automatically help one wounded ally within six units once out of combat. They add 5 HP per second, or 8 with Field care. Several healers can help different allies, but only one can heal each patient. Right-click a friendly unit to follow it.
- **Freight carts** haul timber or mixed ore. Select a cart and right-click a completed lodge or mine. The assigned cart handles all new loads and takes up to four per trip, or six with Reinforced wagons. A yellow clock marks idle, unassigned carts. When six loads are waiting, workers hold the next finished batches at their stations until the cart returns. Only deliveries to the storehouse add to your stock. Moving the cart elsewhere lets workers resume their own deliveries.
- **Knights** are heavily armored cavalry trained at the keep. Select crossbow units and right-click the keep to defend it while it trains.
- **Trebuchets** attack rival buildings at long range. Give the order by right-clicking a building. Escort them with troops to deal with moving enemies.
- **Stone wall** connects existing towers, gates and walls from the Iron Age. Drag diagonally for a corner. Press **Tab** while dragging to swap the bend. Release to place the whole line at the displayed cost. Hold **Shift** on release to keep building. **Esc** cancels. Red sections block the entire order.
- **Gatehouse** adds a passage along a dragged line, favoring a road where possible. Click a straight wall to convert it for 35 wood and 30 stone. Only friendly units pass through a completed gate.
- **Tower** builds a tower at each end of a drag with walls between them. Click a wall or corner to replace it for 155 wood and 70 stone. Assign archers once construction finishes.
- A pulsing green plus marks units gaining health. **Repairing** appears above a damaged building while workers are restoring it and changes to **Repair paused** when the game is paused.
- **Rams** attack rival buildings. Select a ram and right-click the training grounds, house or outpost across the river. Escort it with troops to defend against mobile enemies.

## Combat, roads and worker commands

New games start with **2 melee, 2 ranged, 1 horse rider and 3 workers**, housed in the starting hut. Archers use bows through Iron and upgrade to crossbows in Medieval. Train them at the training grounds. Stone archers have range **12** and deal 14 damage. Bronze and Iron archers and Medieval crossbow units have range **14** and deal 22 damage. Their detection range extends two units beyond firing range. Arrows and bolts have lightweight flight animations; damage resolves on release.

From Bronze onward, defense towers cost **160 wood + 100 stone**, use a compact **6×6 footprint** and have **500 HP**. They start empty, with room for four of your existing archers. Select ground archers and right-click a completed tower to enter; slots are reserved while they walk there. Occupants keep their identity, health and housing usage. The tower panel shows each occupant’s health, incoming archers and release controls. Demolition or destruction releases survivors onto free ground. Enemy archers can shoot and kill occupants; melee raiders attack the tower itself. Empty slots can be refilled. Ground army selection excludes occupants until released.

Garrisoned troops gain four units of range. Bronze, Iron and Medieval defenders have range **18**. Damage and firing intervals stay unchanged. Elevated arrows can cross ground obstacles. Stone towers use timber platforms and thatch; Bronze towers share the settlement’s rounded adobe, ochre trim, timber supports and woven canopy. Advancing upgrades occupants and the tower together.

Combat units within **18 world units of a friendly unit actively fighting** join that fight, including helping a worker defend itself. Distant troops stay put; workers keep their tasks unless personally threatened. After combat, idle defenders return near their previous position, using nearby free ground if it has become blocked. Interrupted movement queues and worker jobs resume instead. New player orders override the return order.

The selected-unit panel shows current and maximum health, a health meter, and the healing rate during active recovery. Group selections show combined health and the number healing. Pausing replaces the healing indicator with a paused status. Combat units always have overhead health bars; worker and building bars appear only below full health. Each bar has a fixed dark frame and a fill anchored on the left. Bars face the camera throughout rotation and tilting; building bars sit above their model and disappear at full repair or destruction. Damaged completed buildings show **Needs repair**, changing to **Repairing** while workers work. Hovering uses a small cursor tooltip; selecting a building opens its details. Hovered or selected buildings display their rotated footprint and nearby grid, matching placement.

**Rival settlement.** Both sides start with a house, a storehouse, three workers, two melee troops, two ranged troops and one rider. Red pennants identify the rival town. Workers carry up to ten resources per trip and add them to the stockpile at the storehouse. A second house costs 40 wood and 20 stone. A training yard costs 100 wood and 60 stone. A Stone Age worker costs 30 wood.

The rival pays the same prices for troops, construction and age upgrades. Every recruit needs a free bed. Each side can build one government hall and advance at its own pace. The rival starts its Industrial economy with a target of 22 workers and its Modern economy with 24, plus two researchers. As the economy grows and space permits, further districts can bring the workforce to 40. The rival reserves space for a full runway and adds a sawmill, another forester, storage, coal production, trade, apartments, health care and communications as resources and research allow. Its workers start gathering bronze in Bronze, iron in Iron, sulfur in Gunpowder and coal in Industrial. They staff the smelter and powder mill. The Factory runs without assigned workers. The Academy researches Artillery, Steam power and Armored transport.

**Raids off** recalls deployed troops, stops the guards engaging and suspends the next wave countdown. The settlement continues to develop. Re-enable raids to resume the countdown. The earlier of the two ages sets the recovery time between raids. The minimap shows visible raiders in red. A pulsing red marker remains over recent attacks even under fog. Click the marker to jump to the fight. The recent losses feed groups repeated losses for 15 seconds and opens the full activity log when clicked.

**Disrupting raids.** Automatic defense targets active raiders and guards. Right-click a building, civilian or mustering soldier to target them explicitly. Destroy the training grounds to cancel its current recruit or destroy houses to limit training. Surviving workers can rebuild after an eight-second delay and must pay the building cost again. Destroying a building adds 35 seconds to the next raid timer. Destroying the rival storehouse suspends new raids. Surviving workers can deliver materials to its old site and rebuild it. Losing both the storehouse and all workers ends the rival economy. Troops already in the field continue fighting.

**Two armies.** The home guard starts with two soldiers and can grow to 14 in Modern, in addition to the tower crews. Troops waiting to join a raid also help defend the settlement. Guards respond to intruders near any rival building and return to their posts when the threat passes. They stay home even when a raid is short of recruits. Hover over a soldier in town to see its assignment.

**Growing raids.** The first raid can leave after **two minutes**. The first five Stone waves aim for one, two, two, three and three attackers. The rival can field one raider per three workers, rounded up, plus one each for a completed siege workshop, smelter, powder mill, Factory, airport, radar station and silo. Survivors in the field count toward this total. Shortages, losses and training time can delay a wave or reduce its size. Routes vary between matches and account for recent approaches and defenses. Groups of eight or more can split across routes.

In Stone you have 75–95 seconds after clearing each wave. Later raid countdowns run for 55–75 seconds in Bronze, 35–55 in Iron, 33–53 in Medieval, 30–50 in Gunpowder and 27–47 in Industrial and Modern. The countdown pauses while the field force is full. The developer bar can still spawn test waves immediately.

Raiders approach the settlement, attack nearby people or buildings, and can destroy them. Combat units automatically defend; right-click an enemy to order an attack. Workers fight back only at close range. Surviving player units recover **1 health per second after 8 seconds out of combat**, up to their maximum health. Fighting or taking damage restarts the delay, and pausing freezes recovery. Health bars show damage, and a top-bar **Under attack** button focuses the latest attack. The developer bar can toggle raids or spawn a melee or archer raider. Rival army units have the same attack range as their counterparts in your army. A ?raids=off URL disables automatic raids for peaceful testing.

The right-side context dock combines selection, orders, construction and recruitment. Hover tooltips stay beside the cursor. Worker buttons assign each selected worker the nearest reachable **construction, repair, wood, stone, bronze or iron** task. Task buttons show live settlement-wide assignment counts, including travelling workers. Idle workers use a warm yellow highlight. Bronze remains locked until advancement. After completing a job, workers search within 20 world units of the previous site for reachable work of the same type. Builders continue other unfinished buildings; gatherers deliver their cargo and continue matching resources. If none are available, they become idle. Stop and new orders override this behavior.

Idle workers automatically seek reachable damaged buildings within **20 world units**, without interrupting existing work, movement or combat. An explicit Stop keeps that worker idle until a new order. Searches are throttled to twice a second.

Use **Repair** to find the nearest damaged completed building, or right-click one with workers selected. Each worker restores **12 health per second** after reaching the site, then continues nearby repairs. Repairs cost worker time without consuming resources in this prototype. Carried resources are retained, interrupted repairs resume after combat or clearing a building site, and ruined or demolished buildings cannot be repaired.

Unfinished buildings show a floating percentage, progress bar and construction status (working, approaching, clearing, paused, or needs builders). These disappear on completion or demolition.

The minimap stays top left and resource/worker counts stay in the top bar.

The terrain has no preset road. Completed buildings automatically connect along walkable ground, and frequently travelled unit routes gradually wear into paths. Stone Age roads are rough worn earth; Bronze Age roads become slightly wider, smoother packed clay while preserving their routes and wear. Iron Age roads add restrained stone paving along the existing paths. Medieval towns use smaller rounded cobbles. Modern streets form blocks along building entrances. Their painted lanes match the new bridges. Streets stop at rail beds. Zoom in for finer asphalt and markings. Building foundations flatten local terrain and hide grass beneath their rotated footprints.


## Age-specific recruitment

A queued recruit keeps its original payment for refunds across age changes.

Only one government hall may exist, including foundations. Its research progress remains visible above the hall during advancement.

## Road lifecycle and attack warnings

Bridges are available in Splitwater. All bridges, including the initial river crossing, are selectable buildings. Their panel shows health, age-specific name, footprint and demolition. Demolition is blocked while living people or raiders occupy the deck. Removing a bridge also removes its navigation crossing and minimap marker; the site can be rebuilt.

Foundations appear when construction starts and follow the rotated footprint. Stone Age uses packed dirt, Bronze Age uses compacted clay, and Iron Age uses gravel and irregular stone. Medieval yards use sandy limestone. Gunpowder towns have terracotta gravel yards and dressed stone streets. Roads and worn paths appear over foundations in every age. Demolition removes the foundation and updates the surrounding street network.

Building connections and moving units generate roads. Traffic trails wait 30 seconds without use, then fade over up to 90 more seconds. Building connection roads persist while the buildings remain. Navigation gives strong roads up to a 15% route-cost reduction, allowing small detours without changing walking speed.

A dedicated attack notice appears as enemies engage nearby defenders or approach attack range. Click it to focus the fight; it disappears when the danger ends.


### Relocation and activity

Select a building and choose Move building to preview a new location, using the same Grid / Free and rotation controls as construction. Moving costs no resources and keeps the building ID, health, construction progress, training queue, research, garrison and chosen rally destination. Workers reroute to the new site; units in the way leave and resume their previous tasks. Escape cancels. Clear all living units from an occupied bridge before moving it. Building hover/selection shows only the footprint; the grid appears during placement and movement. Defense towers also show a circular firing radius (16 in Stone, 18 in later ages).

Activity (≡) in the top bar opens the latest 100 settlement events with simulation timestamps. It records unit creation/loss and building completion/destruction/demolition without popups. Its small badge counts unread entries. Initial entities and age upgrades are not creation events. A new match resets the log.

When a completed building or a worker near town takes damage, about a quarter of the available ground fighters within 138 units head to the attack, up to eight per response. Guards stay for 30 seconds after contact. Orders you give take priority. Snipers hold their position and troops in towers or vehicles stay aboard.

Use archers against spears, spears against cavalry and cavalry against archers. Escort siege units with infantry. In Modern, train flak infantry at the city barracks after researching Mobile air defense. They prioritize aircraft. Send RPG infantry against vehicles and structures.

Combat units engage nearby enemies during travel, including on the way to a rally point, then resume their queued destination when combat ends.

To withdraw, select troops who are fighting and right-click open ground. The whole selected formation breaks contact, including the rear ranks. Troops follow the new route and any additional waypoints without joining nearby fights. They can still take damage. Automatic defense resumes two seconds after each unit arrives. Right-clicking an enemy overrides the withdrawal immediately.


The landscape mixes oak, alder and pine groves, layered stone and ore outcrops, and a flowing river with shallow margins, reeds and gravel. Tree appearance changes as wood is harvested. The lodge grows replacement timber in its nursery. Streets bend smoothly around obstacles, with foundations remaining visually distinct in every age.


Bridge spans fit the local river width automatically. Use the **−** and **+** buttons or bracket keys to shorten or lengthen the preview in two-unit steps. **G** toggles free placement and **Auto fit** restores bank alignment. Both ends must reach land. Saved layouts retain the chosen span.

Large groups keep to the right while crossing bridges. Units leave room to move forward in a crowd, and recover their route if pushed against a riverbank or rail corner. Worker jobs and queued movement destinations remain intact.

Building shapes change with the age: Stone has round wattle homes, a raised reed granary, a circular council lodge and training rings. Bronze uses adobe courtyards, paired storage silos and a stepped civic hall. Iron introduces a twin-roof granary, a fortified drill court, a columned civic hall, a round stone lookout and a chariot workshop. These visual upgrades retain building activities and footprints.
