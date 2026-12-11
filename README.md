# First Dawn

[Play in your browser](https://bsvonubisch.github.io/game-rts/) · [Player guide](docs/gameplay.md) · [Code map](docs/architecture.md) · [Development and tests](docs/development.md)

A desktop-browser 3D RTS with a clay diorama world, playable Stone, Bronze and Iron Ages, gathering, construction, recruitment and raider combat. Start with three workers, two melee units, two ranged units, one rider, one hut and one storehouse. Build a government hall to advance the whole settlement.

![First Dawn battlefield](docs/preview.png)

## Play

Left-click to select; drag to select a group; right-click to move, gather or work. Double-click selects the same unit type. F1 selects workers; F2 selects the army. Hold and drag a movement order to aim a formation. WASD pans, Q/E rotates, the mouse wheel zooms, and Space focuses the selection. Help lists all controls.

Workers build and repair, resume gathering after temporary construction jobs, and deliver resources to storehouse entrances. Housing is required for recruitment. Click an occupied queue portrait to cancel that specific recruit for its original resource cost. Towers start empty and accept up to four existing archers.

Roads form between buildings and along traveled paths. Unused traffic trails fade; units modestly prefer useful roads. Bridges progress from earth to timber to stone, with open-end access and smooth approaches. The bottom developer bar grants resources, advances ages and spawns units or raids for testing.

Use a desktop browser with hardware acceleration. WebGPU is preferred; WebGL is the fallback. No saves, strategic enemy AI, fog of war or multiplayer yet. Later ages are [planned](docs/age-progression.md), with [concept artwork](docs/age-art/README.md). [Art direction 2](docs/art-directions/README.md) guides the procedural models.

## Develop

Node.js 22+ is required.

```sh
npm ci
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/`. Rebuild after edits; the preview serves the generated `dist/` folder. Rust changes require `rustc` and the `wasm32-unknown-unknown` target. Frontend-only builds can use the committed WASM binary. CI always rebuilds it.

| Location                               | Contents                                            |
| -------------------------------------- | --------------------------------------------------- |
| `src/art/`                             | Clay models and age-specific animation              |
| `src/world/`                           | Terrain, foundations, roads and scenario            |
| `src/render/`, `src/ui/`               | Scene views and interface                           |
| `src/game/`                            | Shared definitions and formation layout             |
| `src/simulation/`, `src/sim.worker.ts` | WASM interface, snapshots and worker commands       |
| `simulation/`                          | Authoritative Rust gameplay                         |
| `tests/`, `scripts/`                   | Regression/browser tests and build tools            |
| `public/`                              | Static interface, portraits and compiled simulation |

See [AGENTS.md](AGENTS.md) for contributor/agent guidance. `npm test` discovers all fast regression suites automatically. Browser checks and release instructions are in the [development guide](docs/development.md). Generated reports and screenshots stay in ignored `test-results/`; the root contains only project files and configuration.

Pushes to `main` build, test and deploy through GitHub Pages. Performance figures are specific to the machine and scenario measured; use `npm run test:performance` for the normal-clock benchmark.
