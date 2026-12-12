use super::*;

// Research is shared across the settlement. Switching priorities or losing a
// building pauses the project without deleting any accumulated work.
pub const CHARTER: u32 = 1;
pub const ENGINEERING: u32 = 2;
pub const ARTILLERY: u32 = 4;
pub const HOISTS: u32 = 8;
const SECONDS: [f32; 4] = [18., 20., 30., 24.];

#[derive(Default)]
pub struct Academy {
    pub completed: u32,
    active: Option<usize>,
    work: [f32; 4],
    staff: u32,
}
pub fn unit_unlocked(s: &Simulation, kind: u32) -> bool {
    let need = match kind {
        ENGINEER => ENGINEERING,
        CANNON => ARTILLERY,
        _ => 0,
    };
    s.age >= unit_age(kind) && s.academy.completed & need == need
}
fn ready(b: &Building) -> bool {
    b.active && b.kind == ACADEMY && b.progress >= 1. && b.hp > 0.
}
pub fn update(s: &mut Simulation, dt: f32) {
    if s.age < 4 {
        return;
    }
    let staff = s
        .units
        .iter()
        .filter(|u| {
            u.kind == RESEARCHER
                && u.hp > 0.
                && u.path.is_empty()
                && s.buildings
                    .iter()
                    .any(|b| ready(b) && (u.x - b.x).hypot(u.z - b.z) <= 12.)
        })
        .count();
    let a = &mut s.academy;
    a.staff = staff as u32;
    if let Some(i) = a.active {
        a.work[i] = (a.work[i] + dt * staff as f32).min(SECONDS[i]);
        if a.work[i] >= SECONDS[i] {
            a.completed |= 1 << i;
            a.active = None;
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
        if s.age < 4
            || !s.buildings.get(site as usize).is_some_and(ready)
            || project >= 4
            || s.academy.completed & (1 << project) != 0
        {
            return 0;
        }
        let current = Some(project as usize);
        s.academy.active = if s.academy.active == current {
            None
        } else {
            current
        };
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
        if s.age < 4 || !s.units.is_empty() || !s.buildings.is_empty() || mask > 15 {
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
            1 => a.active.map_or(-1., |i| i as f32),
            2 => a.staff as f32,
            3..=6 => a.work[field as usize - 3],
            _ => 0.,
        }
    })
}
