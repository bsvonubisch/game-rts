# Modern city performance

[Open the local city](http://127.0.0.1:4173/?seed=0&raids=off&demo=modern) after starting the preview. It has 400 player units, 256 structures, a working freight line, a complete technology tree and a Modern rival. The demo arranges units along streets and leaves the saved layout alone. All building slots are occupied.

## Large city rendering · 0.68.0

The [400-unit comparison scene](http://127.0.0.1:4173/?seed=0&raids=off&demo=modern&map=river&fog=off) uses Frontier Valley with raids and fog off. The city has 256 structures. This comparison used the same headless desktop browser at 1440 × 960 before and after the rendering changes. Each phase covers 8.7 seconds. The 95th percentile is the frame time that 95% of frames met or beat.

| Renderer | View | Average FPS before → after | Frame time, 95th percentile before → after | Average draw calls before → after |
| --- | --- | ---: | ---: | ---: |
| WebGPU | City | 36.4 → 53.1 | 34 → 33 ms | 458 → 405 |
| WebGPU | Army moving | 32.2 → 41.6 | 34 → 34 ms | 455 → 404 |
| WebGPU | Across the river | 59.7 → 59.7 | 17 → 17 ms | 181 → 160 |
| WebGL2 | City | 41.5 → 59.9 | 33 → 17 ms | 459 → 406 |
| WebGL2 | Army moving | 35.8 → 46.6 | 34 → 33 ms | 456 → 404 |
| WebGL2 | Across the river | 60 → 60 | 17 → 17 ms | 180 → 160 |

The renderer now skips distant scenery and its shadows, reuses unchanged unit and building transforms and draws small leaves, grass and wheels with fewer triangles. With at least 96 units at a camera radius of 68 or more, resting infantry hold their pose and shadows refresh every third frame outside placement mode. Movement, actions and stealth opacity keep their normal updates. The simulation still runs at 30 Hz. Moving a large army remains the most demanding part of this test.

Run `npm run test:modern-performance -- --demo` with the preview on port 4173 and other browser tests stopped. The benchmark loads the city, orders the army to move and pans across the river. It saves results in `test-results/modern-performance-demo.json`. Frame rates depend on the machine, browser, background load and camera position.

## Sniper batching · 0.67.1

The two runs compare two ways of drawing friendly snipers with a visible stealth pulse. The first draws the animated parts separately for each sniper. The second batches matching parts and changes the opacity of each unit independently. The 95th percentile is the time within which 95% of the frames arrived. The visible column counts player units whose positions project inside the viewport. The moving column covers all 400 units, including those outside the camera view. Both counts and the timing columns are from the second run. Each sample covers 20 seconds in a headless desktop browser at 1440 × 960.

| Renderer | Scene | Visible | Moving | FPS, separate → batched | Draw calls, separate → batched | Frame time, 95th percentile | Average simulation update |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WebGPU | working city | 370 | 7 | 28.8 → 32.4 | 720 → 432 | 34 ms | 1.43 ms |
| WebGPU | march with raids | 372 | 192 | 25.8 → 28.9 | 866 → 446 | 50 ms | 1.71 ms |
| WebGPU | close-up streets | 24 | 86 | 59.7 → 59.6 | 165 → 159 | 17 ms | 1.47 ms |
| WebGL2 | working city | 370 | 6 | 35.1 → 37.9 | 723 → 432 | 34 ms | 1.6 ms |
| WebGL2 | march with raids | 372 | 188 | 31 → 33.6 | 867 → 448 | 34 ms | 1.49 ms |
| WebGL2 | close-up streets | 24 | 85 | 60 → 60 | 171 → 160 | 17 ms | 1.48 ms |

During the march with raids, batching cut draw calls by about 48% on each renderer. WebGPU averaged 28.9 FPS and WebGL2 averaged 33.6 FPS. Only part of the army moved at once. The number of units on screen and the amount of movement vary between runs. Browser, display refresh rate, camera, map and background load can all change the results.

### Reproduce the sniper batching load

1. Run `npm run check` and start `npm run dev` on port 4173.
2. Run `npm run test:modern-performance` with other browser tests stopped. The default sample length is 20 seconds per phase. Set `SAMPLE_SECONDS` to change it.
3. See `test-results/modern-performance.json` for frame times, simulation timings, draw calls, mesh counts and population. Screenshots are in `test-results/screenshots/`.

The test uses fresh browser storage for each renderer. It loads a staffed city with all 37 building types, matches the rival and uses the developer controls to pack the remaining army near the bridge. The population starts with 94 people including 20 stationed in towers and forts, then reaches 400. Fog is on. The city runs at normal speed with raids off for the first sample. The test enables raids, requests a wave and issues a group move with routes visible for the second sample. The final sample zooms in until the high-resolution street textures are active.
