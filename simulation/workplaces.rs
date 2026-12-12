use super::*;

pub const LODGE: u32 = 7;
pub const MINE: u32 = 8;
const SLOTS: usize = 3;
const YARD_CAPACITY: u8 = 6;
// A mixed load is a cargo type, never a stock index. It stays intact even
// if the worker receives a different job before reaching the storehouse.
pub const MIXED_ORE: usize = 4;
pub const MINE_LOAD: [f32; 4] = [0.0, 4.0, 3.0, 3.0];

#[derive(Default)]
pub struct Production {
    progress: [f32; SLOTS],
    pub stored: u8,
    // At a mill, the number of sawyers at their stations. At a lodge,
    // the number supporting its timber output, capped across nearby mills.
    sawyers: u8,
}

const MILL_REACH: f32 = 20.;
pub fn update_mills(s: &mut Simulation) {
    if s.age < 3 {
        return;
    }
    for b in &mut s.buildings {
        b.production.sawyers = 0;
    }
    for u in &s.units {
        let Job::Produce(site, _) = u.job else {
            continue;
        };
        let b = &mut s.buildings[site];
        if u.hp > 0. && u.phase == 3 && b.kind == SAWMILL && available(b) && !b.clearing {
            b.production.sawyers += 1;
        }
    }
    for i in 0..s.buildings.len() {
        let b = &s.buildings[i];
        if b.kind != LODGE || !available(b) {
            continue;
        }
        let staff = s
            .buildings
            .iter()
            .filter(|m| {
                m.kind == SAWMILL
                    && m.production.sawyers > 0
                    && (b.x - m.x).powi(2) + (b.z - m.z).powi(2) <= MILL_REACH * MILL_REACH
            })
            .map(|m| m.production.sawyers)
            .fold(0u8, u8::saturating_add);
        s.buildings[i].production.sawyers = staff.min(SLOTS as u8);
    }
}
#[no_mangle]
pub extern "C" fn sawyers(site: u32) -> u32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .and_then(|s| s.buildings.get(site as usize))
            .map_or(0, |b| b.production.sawyers as u32)
    })
}

fn output(b: &Building) -> usize {
    if b.kind == MINE {
        MIXED_ORE
    } else {
        0
    }
}

fn assignment(u: &Unit) -> Option<(usize, usize)> {
    if u.hp <= 0.0 {
        return None;
    }
    [
        Some(u.job),
        u.interrupted.as_ref().map(|o| o.job),
        u.after_construction,
    ]
    .into_iter()
    .find_map(|job| match job {
        Some(Job::Produce(site, slot)) => Some((site, slot)),
        _ => None,
    })
}

fn available(b: &Building) -> bool {
    b.active && b.progress >= 1.0 && matches!(b.kind, LODGE | MINE | SAWMILL | TRADING_POST)
}

fn station(b: &Building, slot: usize, d: f32) -> (f32, f32) {
    let (sn, cs) = b.rotation.sin_cos();
    let x = (slot as f32 - 1.0) * 2.25;
    (b.x + x * cs + d * sn, b.z - x * sn + d * cs)
}

// Keep each worker by their own nursery bed or ore bin, facing the yard.
fn approach(s: &Simulation, id: usize, site: usize, slot: usize) -> Option<Vec<(f32, f32, bool)>> {
    let b = &s.buildings[site];
    let u = &s.units[id];
    for step in 0..=7 {
        let p = station(b, slot, 4.65 + step as f32 * 0.2);
        if free(&s.blocked, p.0, p.1) {
            if let Some(path) = route(&s.blocked, (u.x, u.z), p) {
                return Some(path);
            }
        }
    }
    None
}

pub fn resume(s: &mut Simulation, id: usize, site: usize, slot: usize) -> bool {
    if !s.buildings.get(site).is_some_and(available) {
        return false;
    }
    if s.units[id].carry > 0.001 {
        if !return_load(s, id) {
            stop(s, id);
            return false;
        }
        s.units[id].job = Job::Produce(site, slot);
        return true;
    }
    let Some(path) = approach(s, id, site, slot) else {
        return false;
    };
    let u = &mut s.units[id];
    u.job = Job::Produce(site, slot);
    u.cargo = output(&s.buildings[site]);
    u.phase = 2;
    u.path = path;
    u.cursor = 0;
    true
}

#[no_mangle]
pub extern "C" fn assign_workplace(worker: u32, building: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        assign(s, worker, building as usize)
    })
}
pub fn assign(s: &mut Simulation, worker: u32, site: usize) -> i32 {
    let Some(b) = s.buildings.get(site).filter(|b| available(b)) else {
        return -1;
    };
    let mut taken = [false; SLOTS];
    let mut candidates = Vec::new();
    for (id, u) in s.units.iter().enumerate() {
        if let Some((at, slot)) = assignment(u) {
            if at == site {
                taken[slot] = true;
                continue;
            }
        }
        if u.kind == 1
            && u.hp > 0.0
            && (worker as usize == id
                || (worker == u32::MAX
                    && u.phase == 0
                    && !u.fighting
                    && u.interrupted.is_none()
                    && matches!(u.job, Job::None)))
        {
            candidates.push(((u.x - b.x).hypot(u.z - b.z), id));
        }
    }
    if taken.iter().all(|v| *v) {
        return -2;
    }
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, id) in candidates {
        for slot in [1, 0, 2] {
            if taken[slot] || (s.units[id].carry > 0.001 && approach(s, id, site, slot).is_none()) {
                continue;
            }
            if !resume(s, id, site, slot) {
                continue;
            }
            let u = &mut s.units[id];
            u.fighting = false;
            u.target = -1;
            u.interrupted = None;
            u.after_construction = None;
            u.move_order = None;
            u.grace = 3.0;
            u.suppress_auto_repair = false;
            return id as i32;
        }
    }
    -3
}

pub fn advance(s: &mut Simulation, id: usize, site: usize, slot: usize, dt: f32) {
    if !available(&s.buildings[site]) {
        stop(s, id);
        return;
    }
    if s.units[id].phase == 4 {
        if work_sites::at_entrance(s, id) {
            deposit_cargo(s, id);
            if !resume(s, id, site, slot) {
                stop(s, id);
            }
        } else if !return_load(s, id) {
            stop(s, id);
        }
        return;
    }
    let b = &mut s.buildings[site];
    if b.clearing {
        return;
    }
    let (x, z) = station(b, slot, 3.3);
    let u = &mut s.units[id];
    if (u.x - x).hypot(u.z - z) > 2.9 {
        if !resume(s, id, site, slot) {
            stop(s, id);
        }
        return;
    }
    u.angle = (x - u.x).atan2(z - u.z);
    u.phase = 3;
    u.cargo = output(b);
    if b.kind == TRADING_POST {
        // Imported lots are settled immediately. These traders never hold
        // physical cargo. Charge only at completion, rechecking shared stock
        // for every slot so simultaneous trades cannot overdraw the treasury.
        if s.stock[POWDER] + 10. > 60. || s.stock[2] < 5. {
            return;
        }
        let progress = &mut b.production.progress[slot];
        *progress += dt / 12.;
        if *progress >= 1. {
            s.stock[2] -= 5.;
            s.stock[POWDER] += 10.;
            *progress = 0.;
        }
        return;
    }
    if b.kind == SAWMILL {
        b.production.progress[slot] = (b.production.progress[slot] + dt / 6.) % 1.;
        return;
    }
    if b.production.stored > 0 && !specialists::cart_at(s, site) {
        s.buildings[site].production.stored -= 1;
        s.units[id].carry = 10.;
        if !return_load(s, id) {
            stop(s, id);
        }
        return;
    }
    let b = &mut s.buildings[site];
    // A mature tree or finished batch waits at its station when the cart yard is full.
    let progress = &mut b.production.progress[slot];
    *progress += if b.kind == MINE {
        dt / 9.
    } else {
        dt * (1. + 0.2 * b.production.sawyers as f32) / 12.
    };
    if *progress >= 1.0 {
        *progress = 1.;
        if specialists::cart_at(s, site) {
            let yard = &mut s.buildings[site].production;
            if yard.stored < YARD_CAPACITY {
                yard.stored += 1;
                yard.progress[slot] = 0.;
            }
            return;
        }
        let b = &mut s.buildings[site];
        b.production.progress[slot] = 0.;
        s.units[id].carry = if b.kind == MINE {
            MINE_LOAD.iter().sum()
        } else {
            10.
        };
        if !return_load(s, id) {
            stop(s, id);
        }
    }
}

fn stop(s: &mut Simulation, id: usize) {
    let u = &mut s.units[id];
    u.job = Job::None;
    u.phase = 0;
    u.path.clear();
    u.cursor = 0;
}

pub fn release(s: &mut Simulation, site: usize) {
    for id in 0..s.units.len() {
        let u = &mut s.units[id];
        if u.kind == CART && u.assignment == Some(site) {
            u.assignment = None;
            if u.carry <= 0. {
                u.path.clear();
                u.cursor = 0;
                u.phase = 0;
            }
        }
        if matches!(u.after_construction,Some(Job::Produce(at,_)) if at==site) {
            u.after_construction = None;
        }
        if let Some(order) = &mut u.interrupted {
            if matches!(order.job,Job::Produce(at,_) if at==site) {
                order.job = Job::None;
                order.goals.clear();
            }
        }
        if matches!(u.job,Job::Produce(at,_) if at==site) {
            stop(s, id);
        }
    }
}

pub fn snapshot(s: &mut Simulation) {
    s.workplaces.clear();
    for b in &s.buildings {
        s.workplaces.push(output(b) as f32);
        for progress in b.production.progress {
            s.workplaces.extend_from_slice(&[-1.0, progress.min(1.0)]);
        }
    }
    for (id, u) in s.units.iter().enumerate() {
        if let Some((site, slot)) = assignment(u) {
            s.workplaces[site * 7 + 1 + slot * 2] = id as f32;
        }
    }
}

#[no_mangle]
pub extern "C" fn workplaces_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.workplaces.as_ptr())
    })
}
