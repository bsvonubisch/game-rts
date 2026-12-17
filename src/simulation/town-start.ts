import type { API } from "./api";
import type { Layout } from "../game/layout";

// Use the storehouse as the origin so the muster and workers follow a
// translated town. dev_spawn checks age, housing and occupied positions.
const armies = [
  [0, 0, 3, 3],
  [0, 0, 3, 3, 4, 4, 2, 5],
  [0, 0, 3, 3, 4, 4, 2, 2, 5, 7],
  [0, 0, 3, 3, 4, 4, 2, 2, 5, 8, 8, 9],
  [4, 4, 3, 3, 3, 3, 2, 2, 5, 8, 8, 10, 11, 11],
  [4, 4, 3, 3, 3, 3, 17, 17, 5, 10, 11, 11, 15, 15, 16, 16],
];
const supplies = [
  [240, 160],
  [400, 300, 150],
  [550, 400, 200, 150],
  [750, 550, 300, 250],
  [900, 750, 250, 350, 150, 250, 120],
  [1000, 800, 300, 400, 180, 200, 350, 200],
  [900, 750, 250, 300, 150, 100, 300, 120],
];

export function deployTown(api: API, layout: Layout, staffed: boolean) {
  const home = layout.buildings.find((b) => b.kind === 1);
  if (!home || !layout.preset) return false;
  api.dev_prepare_town();
  const { age } = layout;
  for (const [kind, amount] of supplies[age].entries())
    api.dev_grant(kind, amount);
  if (age === 6) {
    if (!api.dev_rail_army()) return false;
    for (const z of [-5, 5]) api.dev_spawn(22, home.x + 6, home.z + z);
  } else {
    // Preserve the single founding rider before the stable unlocks.
    if (age === 0) api.spawn_kind(2, home.x + 6, home.z + 9);
    for (const [i, role] of armies[age].entries()) {
      api.dev_spawn(
        role,
        home.x + 5 - 2.5 * (i % 5),
        home.z + 7 + Math.floor(i / 5) * 2.5,
      );
    }
  }
  for (const dx of [7, 9, 11]) api.dev_spawn(1, home.x + dx, home.z + 1);
  // Before shafts unlock, start surface crews with real gathering orders.
  if (staffed && age < 2) {
    for (const task of age === 0 ? [2, 2, 2] : [2, 2, 2, 3, 3, 3]) {
      const worker = api.dev_spawn(1, home.x + 5, home.z - 5);
      if (worker >= 0) api.work_nearest(worker, task);
    }
  }
  return true;
}
