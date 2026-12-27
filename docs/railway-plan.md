# Freight from beyond the island

## What to try

Load [Steam Junction](https://vu-rts.web.app/?map=river&seed=17&raids=off&demo=industrial) or [Rail City](https://vu-rts.web.app/?map=river&seed=17&raids=off&demo=rail). Click the train timer under the resource bar. The freight desk tracks a coastal shipment and two local routes. Click a line to visit its pickup depot, or select **Freight pier** to watch the train meet the cargo ship.

| Town | Surplus sold | Protected wood | Maximum shipment | Round trip |
| --- | ---: | ---: | ---: | ---: |
| Steam Junction | 200 wood | 300 | 60 iron | 20–24 s |
| Rail City | 200 wood | 400 | 40 refined metal | 18–30 s |

## One coastal contract

Research Railway engineering at the academy and build a depot. Choose the goods, set a reserve and drag the engine across the diagram to the pier. **Connect pier** works too. The game routes track automatically, including tunnels under existing structures. The permanent connection costs 120 wood and 60 stone and includes the train and its crew. It uses no extra building slots. A second depot can take over the contract for the same fee. It cannot add another departure.

The train takes up to ten whole lots per minute at trading post rates. With 360 wood and a reserve of 300, the next shipment trades 60 wood for 18 iron. The setup fee and local consumption can still use the reserve. Stock leaves on departure and imports arrive on return. The trading post can run several smaller orders alongside this one.

Use the oil counter to choose **Oil first** or **Coal first**. In Modern, give **Rail** priority to run trains at full speed during a shortage if there is enough power for the depots. With **Grid control**, a full grid and 48 oil enable express service. The train takes up to 12 lots every minute, with 15-second trips while boosted. Switch to **Even** to conserve oil. The reserve protects the last 12 oil from the boost.

Steam engines use 8 oil to reach the pier and return in 20 seconds. They switch to 2 coal and 24 seconds when oil runs low. Modern depots draw two megawatts each and use backup traction during outages. If the depot drops below half health, repair it. A depot connected to track when the contract opens needs a working piece within ten units. A broken connection holds the cargo. A destroyed terminal returns its undelivered export once. Pause finishes the current trip. Layouts save the order and paused state, then start a fresh timetable.

## Local freight

Staff two depots, connect the tracks within ten units of each and put a warehouse or storehouse within 18 of the receiving end. A pickup depot serves works within 28. Drag a branch from this line to collect within 14 of the dead end. Select the end to see its pickup circle. A siding needs no extra crew.

Connect an **Oil drill** to a pickup depot or siding. It sends 0.6 oil per second straight to town and pumps an extra 0.6 into a holding tank. A tanker carries up to 48 oil without using the regular cargo space. Offshore platforms double both rates. If you lose the line, the direct supply keeps running.

Steam trains carry 32 loads. They burn 6 oil for a faster round trip or use 1 coal when oil is short. Electric trains carry 40 loads, rising to 48 with Container shipping. A partly loaded train departs after six seconds. Busy lines rotate which producer loads first. Assigned tractors and trucks keep their own pickups. They can deliver to a nearby rail stop if it saves a drive. If a link breaks, the crew walks accepted freight to storage and the other loads stay with the producer or truck.

## Balance check

Run `node tests/rail-economy.mjs` after a build to compare ten minutes of each freight setup on all five maps. The benchmark uses a fixed seed, all available technology, staffed works, identical stocks, no raids and one paid coastal connection for towns with rail. The truck comparison removes all tracks and depots. Remote works use workers when no truck is available. The comparison measures operating results on existing layouts. It excludes the cost of constructing the town and training its staff.

| Ten minutes on Splitwater | Vehicles | Local rail loads | Net wood | Net iron | Net refined metal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Steam Junction, tractors | 14 | 0 | +8,690 | +5,257 | +1,443 |
| Steam Junction, rail | 0 | 3,792 | +7,060 | +3,100 | +1,443 |
| Steam Junction, mixed | 4 | 3,792 | +7,060 | +6,251 | +1,443 |
| Rail City, trucks | 14 | 0 | +8,940 | +6,073 | +1,443 |
| Rail City, rail | 0 | 4,596 | +6,910 | +3,057 | +1,843 |
| Rail City, mixed | 4 | 4,596 | +6,910 | +6,210 | +1,843 |

The local trains can replace ten vehicles on the long runs. The remaining four serve producers near storage. Keeping these short routes earns more iron than leaving workers to deliver on foot. Each coastal connection delivered 100 lots in the test. The wood difference includes the export payments and the connection fee.
