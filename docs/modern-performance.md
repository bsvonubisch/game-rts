# Modern city performance · 0.64

[Open the local city](http://127.0.0.1:4173/?seed=0&raids=off&demo=modern) after starting the preview. It has 400 player units, 256 structures, a working freight line, a complete technology tree and a Modern rival. The demo arranges units along streets and leaves the saved layout alone. A fully built city has no spare building slots.

## Local measurements

Each row covers 20 seconds in a headless desktop browser at 1440 × 960. The last three columns refer to the current build. Frame times use browser animation callbacks. The 95th percentile is the time within which 95% of the frames arrived.

| Renderer | Scene | 0.62 FPS | 0.64 FPS | 95th percentile, before → after | 99th percentile | Average simulation update | Moving units |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WebGPU | Working city | 34.8 | 37.8 | 33 → 33 ms | 34 ms | 1.31 ms | 7 |
| WebGPU | March with raids enabled | 28.4 | 34.1 | 50 → 33 ms | 50 ms | 1.63 ms | 199 |
| WebGL2 | Working city | 38.7 | 41.5 | 33 → 33 ms | 34 ms | 1.58 ms | 7 |
| WebGL2 | March with raids enabled | 31.5 | 37.1 | 50 → 33 ms | 34 ms | 1.81 ms | 200 |

During the march, the number of frames over 50.5 ms fell from 24 to zero on WebGPU and from 14 to zero on WebGL2. There was one 67 ms frame during the current WebGPU working-city sample. Neither renderer sustained 60 FPS in this workload.

The renderer skips disabled meshes before processing active geometry, reuses wheel instances and streams path vertices into reusable buffers. The simulation update averaged under 2 ms in these samples. For further improvements, profile scene traversal, unit animation and rendering together.

## Reproduce the load

1. Run `npm run check` and start `npm run dev` on port 4173.
2. Run `npm run test:modern-performance` with other browser tests stopped. The default sample length is 20 seconds per phase. Set `SAMPLE_SECONDS` to change it.
3. See `test-results/modern-performance.json` for frame times, simulation timings, draw calls, mesh counts and population. Screenshots are in `test-results/screenshots/`.

The test uses fresh browser storage for each renderer. It loads the staffed city, matches the rival and uses the developer controls to pack the remaining army near the bridge. All 33 structure types and 12 active unit types are present. The 256 structures include 128 wall and gate sections. The population starts with 94 people including 20 stationed in towers and forts, then reaches 400. Fog is on. The city runs at normal speed with raids off for the first sample. The test enables raids, requests a wave and issues a group move with routes visible for the second sample.

The current run averaged 370–371 player positions in the viewport. This checks a mass move with raid activity enabled. It does not measure 400 units simultaneously fighting. The earlier baseline used the same scenario with one vacant job and a slightly different roster distribution. These are single-run measurements on this machine. Browser, display refresh rate, camera, map and background load can all change the results.
