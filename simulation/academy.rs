use super::*;

// Research is shared across the settlement. Switching priorities or losing a
// building pauses the project without deleting any accumulated work.
pub const CHARTER: u32 = 1;
pub const ENGINEERING: u32 = 2;
pub const ARTILLERY: u32 = 4;
pub const HOISTS: u32 = 8;
pub const FORESTRY: u32 = 1 << 4;
pub const MASONRY: u32 = 1 << 5;
pub const HERBALISM: u32 = 1 << 6;
pub const PROSPECTING: u32 = 1 << 7;
pub const WAGONS: u32 = 1 << 8;
pub const SCAFFOLDING: u32 = 1 << 9;
pub const FRAMING: u32 = 1 << 10;
pub const APPRENTICESHIP: u32 = 1 << 11;
pub const SCHOLARSHIP: u32 = 1 << 12;

// Index is a permanent project ID used by layouts and game/technologies.ts.
// Keep the original Gunpowder projects in slots 0..4, including old saves.
pub const COPPICING: u32 = 1 << 13;
pub const TRAILS: u32 = 1 << 14;
pub const AXLES: u32 = 1 << 15;
pub const FIELD_CARE: u32 = 1 << 16;
pub const WHEELS: u32 = 1 << 17;
pub const RELAYS: u32 = 1 << 18;
pub const GUILDS: u32 = 1 << 19;
pub const REFINING: u32 = 1 << 20;
const PROJECTS: [(u32, f32); 21] = [
    (4, 150.), // Trade charter
    (4, 180.), // Civil engineering
    (4, 210.), // Artillery
    (4, 165.), // Mine hoists
    (1, 90.),  // Forestry
    (1, 105.), // Masonry
    (1, 120.), // Herbal medicine
    (2, 120.), // Prospecting
    (2, 120.), // Reinforced wagons
    (2, 135.), // Scaffolding
    (3, 150.), // Timber framing
    (3, 150.), // Apprenticeship
    (3, 150.), // Scholarship
    (1, 90.),  // Coppicing
    (1, 105.), // Trail craft
    (2, 120.), // Iron axles
    (2, 135.), // Field care
    (3, 135.), // Water wheels
    (3, 150.), // Relay stables
    (4, 180.), // Merchant guilds
    (4, 180.), // Efficient refining
];
fn available(age: u32) -> u32 {
    PROJECTS
        .iter()
        .enumerate()
        .fold(0, |mask, (i, &(required, _))| {
            if age >= required {
                mask | (1 << i)
            } else {
                mask
            }
        })
}

#[derive(Default)]
pub struct Academy {
    pub completed: u32,
    queue: Vec<usize>,
    paused: bool,
    work: [f32; PROJECTS.len()],
    staff: u32,
}
impl Academy {
    fn active(&self) -> Option<usize> {
        if self.paused {
            None
        } else {
            self.queue.first().copied()
        }
    }
    pub fn knows(&self, discovery: u32) -> bool {
        self.completed & discovery == discovery
    }
    pub fn movement(&self, kind: u32) -> f32 {
        match kind {
            1 if self.knows(TRAILS) => 1.1,
            CART if self.knows(AXLES) => 1.2,
            2 | KNIGHT if self.knows(RELAYS) => 1.15,
            _ => 1.,
        }
    }
    pub fn care(&self) -> u8 {
        if self.knows(FIELD_CARE) {
            8
        } else {
            5
        }
    }
    pub fn recovery(&self) -> u8 {
        if self.knows(HERBALISM) {
            2
        } else {
            1
        }
    }
}
pub fn unit_unlocked(s: &Simulation, kind: u32) -> bool {
    let need = match kind {
        ENGINEER => ENGINEERING,
        CANNON => ARTILLERY,
        _ => 0,
    };
    s.age >= unit_age(kind) && s.academy.knows(need)
}
fn ready(b: &Building) -> bool {
    b.active && b.kind == ACADEMY && b.progress >= 1. && b.hp > 0.
}
// Credit a researcher to just one Academy, even when two catchments overlap.
pub fn station(s: &Simulation, u: &Unit) -> Option<usize> {
    if u.kind != RESEARCHER || u.hp <= 0. || !u.path.is_empty() {
        return None;
    }
    s.buildings
        .iter()
        .enumerate()
        .filter(|(_, b)| ready(b))
        .map(|(i, b)| (i, (u.x - b.x).hypot(u.z - b.z)))
        .filter(|(_, d)| *d <= 12.)
        .min_by(|a, b| a.1.total_cmp(&b.1))
        .map(|(i, _)| i)
}
pub fn update(s: &mut Simulation, dt: f32) {
    if s.age == 0 {
        return;
    }
    let staff = s.units.iter().filter(|u| station(s, u).is_some()).count();
    let a = &mut s.academy;
    a.staff = staff as u32;
    if let Some(i) = a.active() {
        let duration = PROJECTS[i].1;
        let rate = if a.knows(SCHOLARSHIP) { 1.25 } else { 1. };
        a.work[i] = (a.work[i] + dt * staff as f32 * rate).min(duration);
        if a.work[i] >= duration {
            a.completed |= 1 << i;
            a.queue.remove(0);
        }
    }
}
#[no_mangle]
pub extern "C" fn select_research(site: u32, project: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if !s.buildings.get(site as usize).is_some_and(ready)
            || project as usize >= PROJECTS.len()
            || available(s.age) & (1 << project) == 0
            || s.academy.completed & (1 << project) != 0
        {
            return 0;
        }
        let id = project as usize;
        let a = &mut s.academy;
        if a.queue.first() == Some(&id) {
            a.paused = !a.paused;
        } else if a.queue.contains(&id) {
            return 0;
        } else {
            a.queue.push(id);
        }
        1
    })
}
// Address projects by ID so an automatic completion never shifts a pending
// click onto another entry. Removing a project retains its earned work.
#[no_mangle]
pub extern "C" fn edit_research(site: u32, project: u32, action: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if !s.buildings.get(site as usize).is_some_and(ready) {
            return 0;
        }
        let a = &mut s.academy;
        let Some(i) = a.queue.iter().position(|&id| id == project as usize) else {
            return 0;
        };
        match action {
            0 => {
                a.queue.remove(i);
                if a.queue.is_empty() {
                    a.paused = false;
                }
            }
            1 if i > 0 => a.queue.swap(i, i - 1),
            2 if i + 1 < a.queue.len() => a.queue.swap(i, i + 1),
            _ => return 0,
        }
        1
    })
}
#[no_mangle]
pub extern "C" fn restore_technologies(mask: u32) -> u32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        if !s.units.is_empty() || !s.buildings.is_empty() || mask & !available(s.age) != 0 {
            return 0;
        }
        s.academy.completed = mask;
        1
    })
}
#[no_mangle]
pub extern "C" fn research_info(field: u32) -> f32 {
    SIM.with(|store| {
        let b = store.borrow();
        let Some(s) = b.as_ref() else {
            return 0.;
        };
        let a = &s.academy;
        match field {
            0 => a.completed as f32,
            1 => a.active().map_or(-1., |i| i as f32),
            2 => a.staff as f32,
            _ => {
                let offset = field as usize - 3;
                if offset < PROJECTS.len() {
                    a.work[offset]
                } else if offset == PROJECTS.len() {
                    a.queue.len() as f32
                } else {
                    a.queue
                        .get(offset - PROJECTS.len() - 1)
                        .map_or(-1., |&id| id as f32)
                }
            }
        }
    })
}
