import { world, generate, valley, read } from "./battlefield.mjs";
import { catalog } from "../../scripts/support/roster.mjs";
export async function coastal(
  age = 1,
  map = "coast",
  raids = false,
  seed = 17,
) {
  const w = await generate(seed, map);
  const s = valley(age, w);
  for (let i = 0; i < w.terrainBlocked.length; i++)
    if (w.terrainBlocked[i] === 2)
      s.set_blocked(i % w.GRID_SIZE, Math.floor(i / w.GRID_SIZE), 2);
  for (const [x, z] of w.field.rivals.slice(1)) s.add_rival(x, z);
  s.set_raid_seed(53);
  const town = world.layoutOnMap(catalog.townLayout(age), w.field);
  s.restore_technologies(town.technologies);
  for (const b of town.buildings) {
    const site = s.restore_building(
      b.kind,
      b.x,
      b.z,
      b.rotation,
      1,
      1,
      b.span ?? 0,
    );
    if (b.mineLevel) s.restore_mine_level(site, b.mineLevel);
  }
  catalog.deployTown(s, town, true);
  s.dev_staff_layout(1);
  s.dev_match_layout(w.field.homeX, w.field.homeZ);
  s.enable_raids(Number(raids));
  const coast = read(s, "shore_ptr", s.shore_count());
  s.step(0);
  return {
    s,
    w,
    coast,
    nav: () => read(s, "navy_ptr", s.navy_count()),
    advance: (seconds) => {
      for (let i = 0; i < seconds * 10; i++) s.step(0.1);
    },
  };
}
