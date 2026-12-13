use super::*;
use std::cmp::Reverse;
use std::collections::BinaryHeap;
use std::ops::{Deref, DerefMut};

#[derive(Clone, Copy)]
pub struct BridgePassage {
    pub x: f32,
    pub z: f32,
    pub sin: f32,
    pub cos: f32,
    pub width: f32,
    pub rail_end: f32,
}
impl BridgePassage {
    const EMPTY: Self = Self {
        x: 0.0,
        z: 0.0,
        sin: 0.0,
        cos: 1.0,
        width: 0.0,
        rail_end: 0.0,
    };
    pub fn new(x: f32, z: f32, angle: f32, width: f32, span: u32) -> Self {
        let (sin, cos) = angle.sin_cos();
        Self {
            x,
            z,
            sin,
            cos,
            width,
            rail_end: span as f32 * 0.5 + 0.2,
        }
    }
    pub fn local(self, p: (f32, f32)) -> (f32, f32) {
        let dx = p.0 - self.x;
        let dz = p.1 - self.z;
        (dx * self.cos - dz * self.sin, dx * self.sin + dz * self.cos)
    }
    pub fn world(self, x: f32, z: f32) -> (f32, f32) {
        (
            self.x + x * self.cos + z * self.sin,
            self.z - x * self.sin + z * self.cos,
        )
    }
    fn rail(self, p: (f32, f32)) -> bool {
        let (x, z) = self.local(p);
        x.abs() < self.rail_end && (z.abs() - self.width).abs() < 0.38
    }
    fn blocks(self, a: (f32, f32), b: (f32, f32)) -> bool {
        if a.0.min(b.0) > self.x + (self.rail_end + self.width + 0.4)
            || a.0.max(b.0) < self.x - (self.rail_end + self.width + 0.4)
            || a.1.min(b.1) > self.z + (self.rail_end + self.width + 0.4)
            || a.1.max(b.1) < self.z - (self.rail_end + self.width + 0.4)
        {
            return false;
        }
        // A unit caught by a newly completed railing can step out once.
        if self.rail(a) && !self.rail(b) {
            return false;
        }
        let a = self.local(a);
        let b = self.local(b);
        for side in [-1.0, 1.0] {
            let mut enter = 0.0_f32;
            let mut leave = 1.0_f32;
            let mut hit = true;
            for (p, d, lo, hi) in [
                (a.0, b.0 - a.0, -self.rail_end, self.rail_end),
                (
                    a.1,
                    b.1 - a.1,
                    side * self.width - 0.38,
                    side * self.width + 0.38,
                ),
            ] {
                if d.abs() < 0.00001 {
                    if p < lo || p > hi {
                        hit = false;
                        break;
                    }
                } else {
                    let t1 = (lo - p) / d;
                    let t2 = (hi - p) / d;
                    enter = enter.max(t1.min(t2));
                    leave = leave.min(t1.max(t2));
                    if enter > leave {
                        hit = false;
                        break;
                    }
                }
            }
            if hit {
                return true;
            }
        }
        false
    }
}
// Copyable navigation snapshots also carry the narrow rail geometry. This keeps
// rotated bridges walkable without approximating thin railings as 2m obstacles.
#[derive(Clone, Copy)]
pub struct Navigation {
    cells: [bool; CELLS],
    pub tree_only: [bool; CELLS],
    bridge_cells: [bool; CELLS],
    pub roads: [u8; CELLS],
    bridges: [BridgePassage; MAX_BUILDINGS + 1],
    count: usize,
}
impl Navigation {
    pub fn new(cells: [bool; CELLS]) -> Self {
        Self {
            cells,
            tree_only: [false; CELLS],
            bridge_cells: [false; CELLS],
            roads: [0; CELLS],
            bridges: [BridgePassage::EMPTY; MAX_BUILDINGS + 1],
            count: 0,
        }
    }
    pub fn add_bridge(&mut self, bridge: BridgePassage) {
        if self.count >= self.bridges.len() {
            return;
        }
        self.bridges[self.count] = bridge;
        self.count += 1;
        for i in 0..CELLS {
            let (x, z) = bridge.local(center(i));
            if x.abs() < bridge.rail_end && z.abs() < bridge.width - 0.38 {
                self.bridge_cells[i] |= self.cells[i];
                self.cells[i] = false;
            }
        }
    }
    pub fn bridges(&self) -> &[BridgePassage] {
        &self.bridges[..self.count]
    }
    pub fn on_ground(&self, x: f32, z: f32) -> bool {
        // Opening a 2m navigation cell for a bridge must not open the sliver of
        // river outside its railing. Otherwise crowds can enter a dead-end pocket.
        !self.bridge_cells[cell(x, z)]
            || self.bridges().iter().any(|b| {
                let (x, z) = b.local((x, z));
                x.abs() < b.rail_end && z.abs() < b.width - 0.38
            })
    }
    pub fn off_rails(&self, x: f32, z: f32) -> bool {
        self.bridges[..self.count]
            .iter()
            .all(|b| (x - b.x).abs() > 9.0 || (z - b.z).abs() > 9.0 || !b.rail((x, z)))
    }
    pub fn rails_clear(&self, a: (f32, f32), b: (f32, f32)) -> bool {
        self.bridges[..self.count]
            .iter()
            .all(|bridge| !bridge.blocks(a, b))
    }
}
impl Deref for Navigation {
    type Target = [bool; CELLS];
    fn deref(&self) -> &Self::Target {
        &self.cells
    }
}
impl DerefMut for Navigation {
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.cells
    }
}
pub fn valid_step(grid: &Navigation, from: (f32, f32), to: (f32, f32)) -> bool {
    free(grid, to.0, to.1) && grid.rails_clear(from, to)
}
pub fn anchor(grid: &Navigation, p: (f32, f32)) -> usize {
    let at = cell(p.0, p.1);
    if grid.off_rails(center(at).0, center(at).1) && grid.rails_clear(p, center(at)) {
        return at;
    }
    let mut best = at;
    let mut distance = f32::MAX;
    for dz in -2..=2 {
        for dx in -2..=2 {
            let x = (at % GRID) as i32 + dx;
            let z = (at / GRID) as i32 + dz;
            if x < 0 || z < 0 || x >= GRID as i32 || z >= GRID as i32 {
                continue;
            }
            let id = z as usize * GRID + x as usize;
            let q = center(id);
            let d = (q.0 - p.0).hypot(q.1 - p.1);
            if d < distance && free(grid, q.0, q.1) && clear_segment(grid, p, q) {
                best = id;
                distance = d;
            }
        }
    }
    best
}
#[no_mangle]
pub extern "C" fn road_preferences_ptr() -> *mut u8 {
    SIM.with(|s| {
        s.borrow_mut()
            .as_mut()
            .map_or(std::ptr::null_mut(), |s| s.blocked.roads.as_mut_ptr())
    })
}

#[no_mangle]
pub extern "C" fn add_terrain_bridge(x: f32, z: f32, angle: f32, width: f32) -> u32 {
    if ![x, z, angle, width].iter().all(|v| v.is_finite()) || !(2.0..=4.0).contains(&width) {
        return 0;
    }
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if !s.terrain_bridges.is_empty() {
            return 0;
        }
        s.terrain_bridges
            .push(BridgePassage::new(x, z, angle, width, 12));
        rebuild_navigation(s);
        1
    })
}

// A ford opens four rows for traffic. Keep the underlying water mask intact
// for construction, even when roads or buildings rebuild navigation.
#[no_mangle]
pub extern "C" fn add_ford(west: f32, z: f32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.fords.push((west, z));
            rebuild_navigation(s);
        }
    })
}

pub(super) fn cell(x: f32, z: f32) -> usize {
    let gx = ((x + HALF_MAP) / 2.0).floor().clamp(0.0, EDGE) as usize;
    let gz = ((z + HALF_MAP) / 2.0).floor().clamp(0.0, EDGE) as usize;
    gz * GRID + gx
}
pub(super) fn center(i: usize) -> (f32, f32) {
    (
        (i % GRID) as f32 * 2.0 - EDGE,
        (i / GRID) as f32 * 2.0 - EDGE,
    )
}
pub(super) fn free(grid: &Navigation, x: f32, z: f32) -> bool {
    x > -EDGE
        && x < EDGE
        && z > -EDGE
        && z < EDGE
        && !grid[cell(x, z)]
        && grid.off_rails(x, z)
        && grid.on_ground(x, z)
}
pub(super) fn nearest(grid: &Navigation, x: f32, z: f32) -> (f32, f32) {
    let x = x.clamp(-HALF_MAP + 3., HALF_MAP - 3.);
    let z = z.clamp(-HALF_MAP + 3., HALF_MAP - 3.);
    if free(grid, x, z) {
        return (x, z);
    }
    let mut best = (0.0, 0.0);
    let mut dist = f32::MAX;
    for i in 0..CELLS {
        if !grid[i] && grid.off_rails(center(i).0, center(i).1) {
            let p = center(i);
            let d = (p.0 - x).powi(2) + (p.1 - z).powi(2);
            if d < dist {
                dist = d;
                best = p;
            }
        }
    }
    best
}
pub(super) fn heuristic(a: usize, b: usize) -> u32 {
    let dx = (a % GRID).abs_diff(b % GRID) as u32;
    let dz = (a / GRID).abs_diff(b / GRID) as u32;
    // At most a 15% road discount: prefer a road only for a modest detour.
    85 * dx.max(dz) + 34 * dx.min(dz)
}
pub(super) fn clear_segment(grid: &Navigation, from: (f32, f32), to: (f32, f32)) -> bool {
    if !grid.rails_clear(from, to) {
        return false;
    }
    let dx = to.0 - from.0;
    let dz = to.1 - from.1;
    let steps = ((dx * dx + dz * dz).sqrt() / 0.2).ceil() as usize;
    for i in 1..=steps {
        let t = i as f32 / steps as f32;
        if !free(grid, from.0 + dx * t, from.1 + dz * t) {
            return false;
        }
    }
    true
}
pub(super) fn route(
    grid: &Navigation,
    from: (f32, f32),
    to: (f32, f32),
) -> Option<Vec<(f32, f32, bool)>> {
    let goal = nearest(grid, to.0, to.1);
    let end = anchor(grid, goal);
    route_with_traffic(grid, from, end, true, &|at| (at == end).then_some(goal))
}
// A raider can finish in any reachable cell with a valid attack position.
// The target's own cell (often inside a building) only guides the search.
pub(super) fn raid_route(
    grid: &Navigation,
    from: (f32, f32),
    to: (f32, f32),
    approach: impl Fn(usize) -> Option<(f32, f32)>,
) -> Option<Vec<(f32, f32, bool)>> {
    route_with_traffic(grid, from, cell(to.0, to.1), false, &approach)
}
fn route_with_traffic(
    grid: &Navigation,
    from: (f32, f32),
    end: usize,
    keep_right: bool,
    finish: &dyn Fn(usize) -> Option<(f32, f32)>,
) -> Option<Vec<(f32, f32, bool)>> {
    let start = center(anchor(grid, from));
    if !clear_segment(grid, from, start) {
        // A pushed unit can be on valid ground beside a rail end but unable to
        // reach any cell center in a straight line. Walk around the corner first.
        for radius in [0.5, 1.0, 1.5, 2.0, 2.5, 3.0] {
            for direction in 0..16 {
                let angle = direction as f32 * std::f32::consts::TAU / 16.0;
                let p = (from.0 + angle.cos() * radius, from.1 + angle.sin() * radius);
                if clear_segment(grid, from, p) && clear_segment(grid, p, center(anchor(grid, p))) {
                    if let Some(mut path) = route_from_anchor(grid, p, end, keep_right, finish) {
                        path.insert(0, (p.0, p.1, false));
                        return Some(path);
                    }
                }
            }
        }
        return None;
    }
    route_from_anchor(grid, from, end, keep_right, finish)
}
fn route_from_anchor(
    grid: &Navigation,
    from: (f32, f32),
    end: usize,
    keep_right: bool,
    finish: &dyn Fn(usize) -> Option<(f32, f32)>,
) -> Option<Vec<(f32, f32, bool)>> {
    let start = anchor(grid, from);
    if let Some(goal) = finish(start).filter(|p| clear_segment(grid, from, *p)) {
        return Some(vec![(goal.0, goal.1, true)]);
    }
    let mut costs = [u32::MAX; CELLS];
    let mut parents = [usize::MAX; CELLS];
    let mut open = BinaryHeap::new();
    costs[start] = 0;
    open.push(Reverse((heuristic(start, end), start)));
    while let Some(Reverse((score, at))) = open.pop() {
        if score > costs[at] + heuristic(at, end) {
            continue;
        }
        if let Some(goal) = finish(at) {
            let mut path = vec![(goal.0, goal.1, true)];
            let mut p = at;
            while p != start {
                let c = center(p);
                path.push((c.0, c.1, false));
                p = parents[p];
            }
            path.reverse();
            if let Some(first) = path.first() {
                if !clear_segment(grid, from, (first.0, first.1)) {
                    let p = center(start);
                    path.insert(0, (p.0, p.1, false));
                }
            }
            if keep_right {
                bridge_lanes(grid, from, &mut path);
            }
            return Some(path);
        }
        let ax = (at % GRID) as i32;
        let az = (at / GRID) as i32;
        for dz in -1i32..=1 {
            for dx in -1i32..=1 {
                if dx == 0 && dz == 0 {
                    continue;
                }
                let nx = ax + dx;
                let nz = az + dz;
                if nx < 0 || nz < 0 || nx >= GRID as i32 || nz >= GRID as i32 {
                    continue;
                }
                let next = nz as usize * GRID + nx as usize;
                if grid[next]
                    || !grid.off_rails(center(next).0, center(next).1)
                    || !grid.rails_clear(
                        if at == start && start == cell(from.0, from.1) {
                            from
                        } else {
                            center(at)
                        },
                        center(next),
                    )
                {
                    continue;
                }
                if dx != 0
                    && dz != 0
                    && (grid[az as usize * GRID + nx as usize]
                        || grid[nz as usize * GRID + ax as usize])
                {
                    continue;
                }
                let base = if dx != 0 && dz != 0 { 140 } else { 100 };
                let preference = (grid.roads[at] as u32 + grid.roads[next] as u32) / 2;
                let g = costs[at] + base - base * 15 * preference / (100 * 255);
                if g < costs[next] {
                    costs[next] = g;
                    parents[next] = at;
                    open.push(Reverse((g + heuristic(next, end), next)));
                }
            }
        }
    }
    None
}

// Keep opposite flows on their own side of a crossing. Approaches remain outside
// the rail ends; only replace a route when every new segment is walkable.
fn bridge_lanes(grid: &Navigation, from: (f32, f32), path: &mut Vec<(f32, f32, bool)>) {
    for bridge in grid.bridges() {
        let points: Vec<_> = std::iter::once(from)
            .chain(path.iter().map(|p| (p.0, p.1)))
            .collect();
        let Some(inside) = points.iter().position(|p| {
            let (x, z) = bridge.local(*p);
            x.abs() < bridge.rail_end && z.abs() < bridge.width - 0.38
        }) else {
            continue;
        };
        let before = (0..inside)
            .rev()
            .find(|i| bridge.local(points[*i]).0.abs() >= bridge.rail_end);
        let after = (inside + 1..points.len())
            .find(|i| bridge.local(points[*i]).0.abs() >= bridge.rail_end);
        let (Some(a), Some(b)) = (before, after) else {
            continue;
        };
        let dir = bridge.local(points[b]).0.signum();
        if bridge.local(points[a]).0 * dir >= 0.0 {
            continue;
        }
        let lane = -dir * (bridge.width * 0.4).min(1.05);
        let entry = bridge.world(-dir * (bridge.rail_end + 0.6), lane);
        let exit = bridge.world(dir * (bridge.rail_end + 0.6), lane);
        if !clear_segment(grid, entry, exit) {
            continue;
        }
        let Some(a) = (0..=a)
            .rev()
            .find(|i| clear_segment(grid, points[*i], entry))
        else {
            continue;
        };
        let Some(b) = (b..points.len()).find(|i| clear_segment(grid, exit, points[*i])) else {
            continue;
        };
        if path[a..b - 1].iter().any(|p| p.2) {
            continue;
        }
        path.splice(
            a..b - 1,
            [(entry.0, entry.1, false), (exit.0, exit.1, false)],
        );
    }
}
