use super::*;
use std::ops::{Deref, DerefMut};

#[derive(Clone, Copy)]
pub struct BridgePassage {
    pub x: f32,
    pub z: f32,
    pub sin: f32,
    pub cos: f32,
    pub width: f32,
}
impl BridgePassage {
    const EMPTY: Self = Self {
        x: 0.0,
        z: 0.0,
        sin: 0.0,
        cos: 1.0,
        width: 0.0,
    };
    pub fn new(x: f32, z: f32, angle: f32, width: f32) -> Self {
        let (sin, cos) = angle.sin_cos();
        Self {
            x,
            z,
            sin,
            cos,
            width,
        }
    }
    fn local(self, p: (f32, f32)) -> (f32, f32) {
        let dx = p.0 - self.x;
        let dz = p.1 - self.z;
        (dx * self.cos - dz * self.sin, dx * self.sin + dz * self.cos)
    }
    fn rail(self, p: (f32, f32)) -> bool {
        let (x, z) = self.local(p);
        x.abs() < 6.2 && (z.abs() - self.width).abs() < 0.38
    }
    fn blocks(self, a: (f32, f32), b: (f32, f32)) -> bool {
        if a.0.min(b.0) > self.x + 9.0
            || a.0.max(b.0) < self.x - 9.0
            || a.1.min(b.1) > self.z + 9.0
            || a.1.max(b.1) < self.z - 9.0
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
                (a.0, b.0 - a.0, -6.2, 6.2),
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
    pub roads: [u8; CELLS],
    bridges: [BridgePassage; 65],
    count: usize,
}
impl Navigation {
    pub fn new(cells: [bool; CELLS]) -> Self {
        Self {
            cells,
            roads: [0; CELLS],
            bridges: [BridgePassage::EMPTY; 65],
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
            if x.abs() < 6.2 && z.abs() < bridge.width - 0.38 {
                self.cells[i] = false;
            }
        }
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
            .push(BridgePassage::new(x, z, angle, width));
        rebuild_navigation(s);
        1
    })
}
