# A navy for First Dawn

All three stages are playable. Each town can own a dock with one transport from Bronze, one escort after Boatbuilding and one cargo vessel with a second landing from Iron.

| Age | Transport seats | Escort | How to use it |
| --- | ---: | --- | --- |
| Bronze | 4 | Scout skiff | Reveal a beach before committing troops. |
| Iron | 6 | Patrol galley | Protect a cargo run. Two ranged passengers can also shoot from the troop boat. |
| Medieval | 8 | Ballista cog | Research Shipwrights to upgrade the galley. A mounted unit uses four transport seats. |
| Gunpowder | 8 | Gun sloop | Patrol or hold near shore to shell buildings within 15. |
| Industrial | 10 | Steam gunboat | Guard a barge delivering timber to a railway. |
| Modern | 12 | Patrol frigate | Screen a vehicle landing against aircraft. Each vehicle uses six seats. |

Use **Harbor → Fleet** to commission or command the escort. Return to port to repair after 12 seconds without incoming fire. Sinking destroys passengers or undelivered cargo. The home dock can replace its transport for 65 wood and 20 stone. A replacement escort or cargo route costs the normal price.

## Original design notes

The following options include playtest ideas beyond the live controls.

## Three ways to start

| Option | First move in a match | Why pick it | Main risk |
| --- | --- | --- | --- |
| **A · Beach landings** | Load four infantry at a Bronze dock, scout a beach and land behind the enemy gate. | Break a stalemate at a bridge or mountain pass. The same boat can evacuate a stranded squad. | An unseen landing could decide the game too early. Defenders need time to react. |
| **B · Trade and convoys** | Load timber at a second landing, choose a home port and have a cargo boat repeat the trip. | Let distant forests and mines feed a town without another road. Late in the game, connect shipping to rail and oil. | Routes need enough cargo to justify building two ports. |
| **C · Fleet battles** | Patrol the lagoon, escort transports and intercept rival ships before they reach the beach. | Make the choice between a larger army and control of the water matter. | Warships can dominate a small island unless they have clear counters and limited reach inland. |

**I’d start with A on Twin Harbors, then add B and C.** A single boat carrying real units tests the hard parts that all three options share. The lagoon gives players a short crossing and keeps early boats away from a long trip around the entire island. The two existing land routes stay open.

## What changes with age

Upgrade the dock in place. Keep one transport line and one escort line. Split cargo into its own vessel once ports handle bulk freight. Names and capacities here are starting points for playtesting.

| Age | Shore and transport | Combat and research |
| --- | --- | --- |
| I · Stone | Workers can scout beaches. Show potential landing sites from shore. | Keep the opening focused on land. No dock required to advance. |
| II · Bronze | Wooden dock and a four-seat rowing boat. Carry infantry or workers. | Basic transport comes with the dock. Research **Boatbuilding** for a light skiff that scouts farther. |
| III · Iron | Transport galley carries six. Add a repeat route for goods between two landings. | A patrol galley lets two embarked archers fire. They use their existing housing places. |
| IV · Medieval | A cog carries eight people or trades four seats for a mounted unit. | Research **Shipwrights** for a ballista escort. Shore towers can drive off an unsupported landing. |
| V · Gunpowder | A merchant ship carries bulk cargo or tows a landing boat. | Unlock a gun sloop after powder production. Give it a visible broadside arc and a slow reload. Limit bombardment to the shoreline. |
| VI · Industrial | Steam port, coal-fired tug and barges. Transfer goods to an existing rail depot. | A steam gunboat escorts slower barges. A train can take the freight inland without a second trade payout. |
| VII · Modern | Landing craft carry a vehicle or infantry. Tankers collect oil from connected offshore facilities. | A patrol frigate protects convoys against aircraft. Aircraft threaten unescorted ships. Powered cranes shorten loading time. |

Preserve health percentage, passengers, paid queues, orders and routes when advancing. A boat in a narrow channel can keep its smaller hull until it reaches a suitable berth. Show the upgrade and its requirements in the age guide. No age requires control of the coast.

## How a landing should play

1. **Place a dock.** Snap to the shoreline. Show a walkable approach, the boat berth and the waters it can reach. Explain blocked placements before spending resources.
2. **Board.** Select the squad and right-click the boat. Show occupied seats by the health bar and passenger types on hover. Keep units in their control groups.
3. **Choose a beach.** Preview the route over water and the space available to unload. Reject cliffs, blocked shores and beaches on a different body of water. Show an alternative nearby.
4. **Land or withdraw.** The boat slows and drops its ramp. Troops step onto individual reachable tiles. Keep anyone who cannot disembark aboard. Offer **Return home** and **Repeat crossing**.
5. **Respond.** A defender with sight of the landing sees a minimap ping. Towers and ranged troops can hit boats. A transport cannot fire while unloading. Retreat orders interrupt automatic attacks.

## Map checks

A terrain survey sampled 16 seeds per map. Each entry counts seeds where a square of the stated width could travel through one connected body of water between the middle sections of all four outer map edges.

| Island | Width 6 | Width 10 | Width 14 | Design consequence |
| --- | ---: | ---: | ---: | --- |
| Twin Harbors | 16 | 16 | 16 | Treat the enclosed lagoon and open sea as separate routes. |
| Splitwater | 16 | 16 | 16 | Test the river separately. Show bridge clearance, and block passage under solid causeways. |
| Crown Pass | 16 | 16 | 9 | Keep the outer coast navigable for small transports. Verify wide hulls before offering them. |
| Three Crowns | 16 | 0 | 0 | Reserve a wider offshore channel for larger ships. |
| Four Corners | 16 | 0 | 0 | Check all four corners for equal travel times and usable beaches. |

The survey used a two-unit grid, checked every cell of each square against generated water and followed four neighboring directions. It measures open water only. A real boat also needs room for turns, docks, existing structures and other boats. A connected ocean does not guarantee a legal landing. Preserve the land available to each town when widening sea routes.

## Fit with existing towns

- **Freight and oil.** Put water routes in the Freight desk. Move actual loads between stops, reserve each load once and credit it once on delivery. Keep the current coastal contract independent. A tanker and a train collecting from the same drill must share its stored oil. Direct supply stays intact.
- **Power.** Show port demand under Power. A shortage slows cranes. Boats can still dock, unload and return home.
- **Town layouts.** Offer a dock and nearby beach from Bronze onward when placement is valid. In Steam Junction, demonstrate a barge feeding a rail pickup. In Rail City, demonstrate a tanker delivering oil and a landing craft carrying a vehicle. Keep existing exits clear.
- **Rivals.** Use the same costs, capacity, visibility and research. Compare a landing with an overland raid, scout the beach and vary targets. With raids disabled, keep developing ports and protecting home waters.
- **Performance and online play.** Share water routes across vessels, reserve berths and simplify distant wakes. Send orders over the existing match connection. Test boarding, sinking, reconnects and simultaneous unload orders from both players' views.

## First playable test

Load Bronze towns on Twin Harbors with one dock each. Ferry four units across the lagoon while the rival defends the road. Interrupt the crossing, land at a second beach, then recover the survivors. Repeat with a blocked beach, a destroyed dock and a sunk boat. Check passenger identity, housing, fog, alerts and control groups after each run. Compare frame times with the same towns before enabling fleets in four-player Rail City.
