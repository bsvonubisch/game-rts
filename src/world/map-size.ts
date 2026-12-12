// Navigation cells are two world units across. Keep GRID_SIZE in sync with
// simulation/lib.rs. Snapshots and road preferences share this grid.
export const MAP_SIZE = 160;
export const HALF_MAP = MAP_SIZE / 2;
export const GRID_SIZE = MAP_SIZE / 2;
export const EDGE = HALF_MAP - 1;
export const BUILD_LIMIT = HALF_MAP - 2;
export const cellIndex = (x: number, z: number) =>
  Math.floor((z + HALF_MAP) / 2) * GRID_SIZE + Math.floor((x + HALF_MAP) / 2);
