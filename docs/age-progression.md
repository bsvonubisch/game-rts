# First Dawn — age progression proposal

Status: Stone, Bronze and Iron are playable in prototype 0.10, with government research, global model upgrades, age-gated bronze/iron mining, stables and mounted-unit progression. The broader gameplay below, such as walls, siege and farming, and Medieval onward remain proposals. Later-age artwork depicts a visual target, not available game features. The age labels describe a fictional technology progression, not one universal historical timeline.

## Seven ages

| Age                 | Main gameplay change                                        | Economy and buildings                                                                    | Representative military                                                              | Clay art direction                                                                             |
| ------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| I — Stone Age       | Establish a settlement and control nearby resources         | Wood, stone, proposed food gathering; huts, storehouse, training grounds, timber bridges | Clubs, spears, slingers; current mounted prototype retained for testing              | Ochre thatch, thick timber, daub walls, rounded foliage, amber workers, teal warriors          |
| II — Bronze Age     | Food production and metalworking support specialized armies | Farms, granary, market, bronze foundry; introduce a single metal resource                | Bronze spearmen, archers, chariots; formal cavalry/scout progression                 | Adobe and plaster, bronze accents, woven baskets, larger clay kilns                            |
| III — Iron Age      | Fortifications and disciplined formations                   | Iron forge, quarry upgrades, civic hall, stone walls and bridges                         | Swordsmen, stronger spear formations, bowmen, light cavalry, rams                    | Tiled roofs, stone bases, iron tools, structured streets                                       |
| IV — Medieval Age   | Castles and siege warfare reshape map control               | Mills, workshops, improved farms, keeps and gates                                        | Crossbowmen, knights, pikemen, trebuchets                                            | Half-timber houses, chunky stone towers, sculpted armor and cloth                              |
| V — Gunpowder Age   | Firearms and artillery challenge heavy armor and tall walls | Academy, gunsmith, improved trade, bastions, shipyard if water gameplay is added         | Musketeers, pikemen, field cannons, mounted scouts                                   | Brick and plaster, bronze cannon barrels, broad fortifications                                 |
| VI — Industrial Age | Mechanized production and transport                         | Factories, foundries, rail depots; fuel becomes relevant                                 | Rifle infantry, improved artillery, reconnaissance cavalry                           | Red brick, riveted iron, rounded machinery, soft sculpted steam                                |
| VII — Modern Age    | Combined arms, power, and mobile production                 | Power station, vehicle factory, research campus, improved housing                        | Infantry, tanks, anti-vehicle teams; helicopters only after ground combat works well | Rounded concrete and brick, teal vehicles, amber civilian equipment, clay materials throughout |

## Progression rules

- Research an age advancement at a government hall. The prototype hall costs 120 wood + 80 stone, with Bronze advancement costing 300 wood + 200 stone over 25 seconds, and Iron costing 500 wood + 400 stone + 200 bronze over 40 seconds. The current storehouse remains a resource drop-off and worker-production building.
- Advancement costs resources and time. Require a small set of relevant completed buildings and technologies, rather than a large checklist. Exact costs follow combat and economy playtests.
- For this prototype, advancing upgrades the entire settlement automatically, including existing buildings and units, while retaining all orders, cargo, construction progress and queues. Individual upgrade costs remain a possible later design change, not the current rule.
- Preserve recognizable roles: worker, frontline infantry, ranged infantry, scout/cavalry, siege/artillery, transport. A later era changes these roles without multiplying the roster indefinitely.
- Keep useful counters within and across adjacent ages. Technology creates an advantage, but terrain, numbers, supply and positioning still matter. Avoid one obsolete unit defeating any modern unit indiscriminately; tune match age ranges accordingly.
- Wood and stone remain useful for construction. Add food next. Introduce metal in the Bronze Age and fuel in the Industrial Age. Defer money, ammunition, electricity networks and multiple separate ores until the core economy needs them. Power can initially be a building-capacity requirement rather than another harvested resource.
- Keep the clay style consistent: large readable forms, matte surfaces, restrained detail, amber civilian clothing and teal military accents. Modern machinery should look sculpted from the same material as the original huts.

## Match structure

Build and balance Stone Age skirmishes first. Add Stone-to-Bronze matches as the first progression experiment. Later allow configurable starting and ending ages, so players can have a short era-specific battle or a longer advancement game. A full Stone-to-Modern match should be an optional long format; do not make every match require seven research stages.

## Development order

1. Finish Stone Age play: combat, enemy AI, food and farming, housing consequences, clear victory/defeat, save/load, and bridge/pathfinding reliability. Current horse riders are prototype units; settle their final unlock during this pass.
2. Introduce a data-driven age/technology system and the Bronze Age only. Validate costs, upgrade visuals, the AI's research decisions, and old-unit usefulness before adding another era.
3. Add Iron and Medieval as separate milestones, with walls/gates and siege mechanics.
4. Add Gunpowder after ranged combat and siege are reliable.
5. Add Industrial and Modern last; profile vehicles, production and transport before considering aircraft.
6. Multiplayer follows a stable simulation, reproducible commands and agreed gameplay rules. It should not depend on every age being complete.

## Art and performance requirements

Produce one settlement sheet per age and individual front/side/back model studies before rebuilding that age's assets. The concept sheets are images, not model files or performance guarantees. Use shared palettes/materials, instanced repeatable parts, merged static meshes, distance-based detail and animation budgets. Measure both WebGPU and WebGL with representative armies and settlements. Keep decorative flourishes from changing collision footprints.

See the [age artwork gallery](age-art/README.md) for all seven visual directions and their prompts.
