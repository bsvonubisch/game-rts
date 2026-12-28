//! Personal sight is independent of camera position. Unknown, remembered and
//! visible cells share the navigation grid, but never affect pathfinding.
use super::*;

#[derive(Default)]
pub(super) struct Vision {
    enabled: bool,
    cells: Vec<u8>,
}

impl Vision {
    pub fn known(&self, x: f32, z: f32) -> bool {
        !self.enabled || self.cells[cell(x, z)] != 0
    }

    pub fn visible(&self, x: f32, z: f32) -> bool {
        !self.enabled || self.cells[cell(x, z)] == 2
    }

    // Fill each scanline of a circle instead of testing every cell per unit.
    pub(crate) fn reveal(&mut self, x: f32, z: f32, radius: f32) {
        if self.cells.is_empty() {return}
        let start = cell(x, z - radius) / GRID;
        let end = cell(x, z + radius) / GRID;
        for row in start..=end {
            let dz = row as f32 * 2. - EDGE - z;
            let r2 = radius * radius - dz * dz;
            if r2 < 0. {
                continue;
            }
            let reach = r2.sqrt();
            let left = ((x - reach + EDGE) * 0.5).ceil().max(0.) as usize;
            let right = (((x + reach + EDGE) * 0.5).floor() + 1.).clamp(0., GRID as f32) as usize;
            if left < right {
                self.cells[row * GRID + left..row * GRID + right].fill(2);
            }
        }
    }

    pub fn update(&mut self, units: &[Unit], sites: &[Building], age: u32) {
        if self.cells.is_empty() {
            return;
        }
        // Keep exploration memory when the last station goes offline.
        if sites
            .iter()
            .any(|b| b.kind == RADAR && b.active && b.progress >= 1. && b.hp > 0.)
        {
            self.cells.fill(2);
            return;
        }
        for value in &mut self.cells {
            *value = (*value).min(1);
        }
        for u in units.iter().filter(|u| u.hp > 0. && !u.aboard()) {
            let radius = if airborne(u.kind) {
                48.
            } else if age >= 6 && u.kind == SCOUT {
                42.
            } else if u.garrisoned || u.kind == SCOUT {
                32.
            } else if u.kind == 1 {
                20.
            } else {
                23.0_f32.max(attack_range(u.kind, age) + 4.)
            };
            self.reveal(u.x, u.z, radius);
        }
        for b in sites.iter().filter(|b| b.active && b.progress >= 1.) {
            if b.kind == 3 {
                // A bridge reveals its deck. Only sentries can scout inland.
                let (sn, cs) = b.rotation.sin_cos();
                for i in (0..=b.span).step_by(2) {
                    let d = i as f32 - b.span as f32 * 0.5;
                    self.reveal(b.x + d * cs, b.z - d * sn, 7.);
                }
            } else {
                let radius = match b.kind {
                    1 | 4 => 30.,
                    5 | KEEP => 25.,
                    WALL | GATE | TRACK | FLAG | STATUE | GARDEN => 7.,
                    _ => 18.,
                };
                self.reveal(b.x, b.z, radius);
            }
        }
    }
}

#[no_mangle]
pub extern "C" fn set_fog(enabled: u32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.vision.enabled = enabled != 0;
            s.vision.cells.resize(CELLS, 0);
            s.vision.update(&s.units, &s.buildings, s.age);
        }
    });
}

#[no_mangle]
pub extern "C" fn vision_ptr() -> *const u8 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.vision.cells.as_ptr())
    })
}
