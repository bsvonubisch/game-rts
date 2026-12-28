use super::*;

// Research is shared across the settlement. Switching priorities or losing a
// building pauses the project without deleting any accumulated work.
pub const CHARTER: u64 = 1;
pub const ENGINEERING: u64 = 2;
pub const ARTILLERY: u64 = 4;
pub const HOISTS: u64 = 8;
pub const FORESTRY: u64 = 1 << 4;
pub const MASONRY: u64 = 1 << 5;
pub const HERBALISM: u64 = 1 << 6;
pub const PROSPECTING: u64 = 1 << 7;
pub const WAGONS: u64 = 1 << 8;
pub const SCAFFOLDING: u64 = 1 << 9;
pub const FRAMING: u64 = 1 << 10;
pub const APPRENTICESHIP: u64 = 1 << 11;
pub const SCHOLARSHIP: u64 = 1 << 12;

// Index is a permanent project ID used by layouts and game/technologies.ts.
// Keep the original Gunpowder projects in slots 0..4, including old saves.
pub const COPPICING: u64 = 1 << 13;
pub const TRAILS: u64 = 1 << 14;
pub const AXLES: u64 = 1 << 15;
pub const FIELD_CARE: u64 = 1 << 16;
pub const WHEELS: u64 = 1 << 17;
pub const RELAYS: u64 = 1 << 18;
pub const GUILDS: u64 = 1 << 19;
pub const REFINING: u64 = 1 << 20;
pub const STEAM: u64 = 1 << 21;
pub const MECHANIZED: u64 = 1 << 22;
pub const METALLURGY: u64 = 1 << 23;
pub const ASSEMBLY: u64 = 1 << 24;
pub const MASS: u64 = 1 << 25;
pub const RAIL: u64 = 1 << 26;
pub const URBAN: u64 = 1 << 27;
pub const TELEGRAPH: u64 = 1 << 28;
pub const HEALTH: u64 = 1 << 29;
pub const MEDICINE: u64 = 1 << 30;
pub const CIVIL: u64 = 1 << 31;
pub const ORGANIZATION: u64 = 1 << 32;
pub const ARMOR: u64 = 1 << 33;
pub const FORTS: u64 = 1 << 34;
pub const LOGISTICS: u64 = 1 << 35;
pub const HEAVY: u64 = 1 << 36;
pub const GRID_CONTROL: u64 = 1 << 37;
pub const CONTAINERS: u64 = 1 << 38;
pub const BRACING: u64 = 1 << 39;
pub const BREACH: u64 = 1 << 40;
pub const BODKIN: u64 = 1 << 41;
pub const VOLLEY: u64 = 1 << 42;
pub const SHELLS: u64 = 1 << 43;
pub const FLAK: u64 = 1 << 44;
pub const DRILLING: u64 = 1 << 45;
pub const OFFSHORE: u64 = 1 << 46;
pub const BOATBUILDING: u64 = 1 << 47;
pub const SHIPWRIGHTS: u64 = 1 << 48;
const PROJECTS: [(u32, f32); 49] = [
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
    (5, 240.), // STEAM
    (5, 240.), // MECHANIZED
    (5, 300.), // METALLURGY
    (5, 300.), // ASSEMBLY
    (5, 360.), // MASS
    (5, 300.), // RAIL
    (5, 240.), // URBAN
    (5, 240.), // TELEGRAPH
    (5, 240.), // HEALTH
    (5, 300.), // MEDICINE
    (5, 300.), // CIVIL
    (5, 240.), // ORGANIZATION
    (5, 300.), // ARMOR
    (5, 300.), // FORTS
    (5, 240.), // LOGISTICS
    (5, 360.), // HEAVY
    (6, 300.), // GRID_CONTROL
    (6, 240.), // CONTAINERS
    (1, 120.), // BRACING
    (2, 150.), // BREACH
    (3, 165.), // BODKIN
    (4, 180.), // VOLLEY
    (5, 270.), // SHELLS
    (6, 240.), // FLAK
    (5, 210.), // DRILLING
    (6, 240.), // OFFSHORE
    (1, 120.), // BOATBUILDING
    (3, 180.), // SHIPWRIGHTS
];
pub fn project_seconds(discovery: u64) -> f32 {
    PROJECTS[discovery.trailing_zeros() as usize].1
}
pub fn available(age: u32) -> u64 {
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

impl Default for Academy {
    fn default() -> Self {
        Self {
            completed: 0,
            queue: Vec::new(),
            paused: false,
            work: [0.; PROJECTS.len()],
            staff: 0,
        }
    }
}
pub struct Academy {
    pub completed: u64,
    queue: Vec<usize>,
    paused: bool,
    work: [f32; PROJECTS.len()],
    staff: u32,
}
impl Academy {
    pub(crate) fn active(&self) -> Option<usize> {
        if self.paused {
            None
        } else {
            self.queue.first().copied()
        }
    }
    pub fn knows(&self, discovery: u64) -> bool {
        self.completed & discovery == discovery
    }
    pub fn movement(&self, kind: u32) -> f32 {
        match kind {
            1 if self.knows(TRAILS) => 1.1,
            CART | TRACTOR if self.knows(AXLES) => 1.2,
            2 | KNIGHT | SCOUT if self.knows(RELAYS) => 1.15,
            _ => 1.,
        }
    }
    pub fn care(&self) -> u8 {
        if self.knows(MEDICINE) {
            return 12;
        }
        if self.knows(FIELD_CARE) {
            8
        } else {
            5
        }
    }
    pub fn recovery(&self) -> u8 {
        if self.knows(HEALTH) {
            return if self.knows(HERBALISM) { 3 } else { 2 };
        }
        if self.knows(HERBALISM) {
            2
        } else {
            1
        }
    }
}
pub fn unit_unlocked(s: &Simulation, kind: u32) -> bool {
    can_train(&s.academy, s.age, kind)
}
pub fn can_train(academy: &Academy, age: u32, kind: u32) -> bool {
    let need = match kind {
        FLAK_TEAM => FLAK,
        ENGINEER => ENGINEERING,
        CANNON => ARTILLERY,
        TRACTOR => STEAM,
        BUILDER => CIVIL,
        CARRIAGE => STEAM | ARMOR,
        super::HEAVY if age >= 6 => HEAVY | STEAM,
        super::HEAVY => HEAVY,
        _ => 0,
    };
    contemporary(kind, age) == kind && age >= unit_age(kind) && academy.knows(need)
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
    let rate = s.energy.factor(ACADEMY, &s.academy);
    progress(&mut s.academy, staff as u32, dt * rate);
}
pub fn pursue(a: &mut Academy, age: u32, discovery: u64) {
    if a.queue.is_empty() && !a.knows(discovery) && available(age) & discovery != 0 {
        a.queue.push(discovery.trailing_zeros() as usize);
    }
}
pub fn project_progress(a: &Academy, discovery: u64) -> f32 {
    a.work[discovery.trailing_zeros() as usize] / project_seconds(discovery)
}
pub fn progress(a: &mut Academy, staff: u32, dt: f32) {
    a.staff = staff;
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
pub extern "C" fn restore_technologies(value: f64) -> u32 {
    let mask = value as u64;
    if mask as f64 != value {
        return 0;
    }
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
pub extern "C" fn research_info(field: u32) -> f64 {
    SIM.with(|store| {
        let b = store.borrow();
        let Some(s) = b.as_ref() else {
            return 0.;
        };
        let a = &s.academy;
        match field {
            0 => a.completed as f64,
            1 => a.active().map_or(-1., |i| i as f64),
            2 => a.staff as f64,
            _ => {
                let offset = field as usize - 3;
                if offset < PROJECTS.len() {
                    a.work[offset] as f64
                } else if offset == PROJECTS.len() {
                    a.queue.len() as f64
                } else {
                    a.queue
                        .get(offset - PROJECTS.len() - 1)
                        .map_or(-1., |&id| id as f64)
                }
            }
        }
    })
}
