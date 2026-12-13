use super::*;

pub const LODGE: u32 = 7;
pub const MINE: u32 = 8;
const SLOTS: usize = 4;
const STRIDE: usize = 10; // output, four (worker, progress) pairs, mine level or trade order
pub(crate) fn refine(
    stock: &mut [f32; STOCK_COUNT],
    academy: &academy::Academy,
    kind: u32,
    progress: &mut f32,
    dt: f32,
) {
    let (input, output) = if kind == SMELTER {
        (3, METAL)
    } else {
        (SULFUR, POWDER)
    };
    if stock[input] >= 10. {
        *progress += dt
            / if academy.knows(academy::REFINING) {
                8.
            } else {
                10.
            };
        if *progress >= 1. {
            stock[input] -= 10.;
            stock[output] += if output == METAL && academy.knows(academy::METALLURGY) {
                6.5
            } else {
                5.
            };
            *progress = 0.;
        }
    }
}

pub(crate) const LOTS: [f32; STOCK_COUNT] = [20., 15., 10., 8., 5., 12., 4., 12.];
// Imported ore must yield less than one export lot, even with metallurgy.
// Applying the spread to every purchase also closes indirect trade cycles.
pub(crate) const IMPORTS: [f32; STOCK_COUNT] = [20., 15., 10., 6., 5., 9., 4., 12.];
const YARD_CAPACITY: u8 = 12;
pub fn yard_capacity(age: u32) -> u8 {
    match age {
        0..=4 => 6,
        5 => 8,
        _ => YARD_CAPACITY,
    }
}
// A mixed load is a cargo type, never a stock index. It stays intact even
// if the worker receives a different job before reaching the storehouse.
pub const MINE_CARGO: usize = 5;
pub const COAL_LOAD: usize = MINE_CARGO + 5;
pub const MINE_LOADS: [[f32; STOCK_COUNT]; 6] = [
    [0., 10., 0., 0., 0., 0., 0., 0.],
    [0., 6., 4., 0., 0., 0., 0., 0.],
    [0., 4., 3., 3., 0., 0., 0., 0.],
    [0., 3., 2., 2., 0., 3., 0., 0.],
    [0., 2., 1., 1., 0., 2., 0., 4.],
    [0., 0., 0., 0., 0., 0., 0., 10.],
];
pub(crate) const UPGRADE_COSTS: [[f32; 4]; 4] = [
    [60., 40., 0., 0.],
    [120., 80., 0., 0.],
    [160., 120., 0., 60.],
    [220., 160., 0., 90.],
];

#[derive(Default)]
pub struct Production {
    pub staff: u8,
    pub station: Option<usize>,
    pub signal: usize,
    pub delivered: u32,
    progress: [f32; SLOTS],
    pub stored: u8,
    // Preserve the actual cargo type of each load even if the mine upgrades.
    loads: [u8; YARD_CAPACITY as usize],
    level: usize,
    routes: [Option<(usize, usize)>; 3],
    // Work belongs to the exchange being performed, even as workers move.
    jobs: [Option<(usize, usize)>; 3],
    traders: u8,
    // At a mill, the number of sawyers at their stations. At a lodge,
    // the number supporting its timber output, capped across nearby mills.
    sawyers: u8,
}

impl Production {
    pub fn pickup(&mut self, capacity: u8) -> (usize, u8) {
        let cargo = self.loads[0];
        let count = self.loads[..self.stored.min(capacity) as usize]
            .iter()
            .take_while(|v| **v == cargo)
            .count();
        self.loads.rotate_left(count);
        self.stored -= count as u8;
        (cargo as usize, count as u8)
    }
}
pub(crate) fn upgrade_unlocked(level: usize, age: u32) -> bool {
    level < 2 || (level == 2 && age >= 4) || (level == 3 && age >= 5)
}
pub(crate) fn batch_rate(academy: &academy::Academy, kind: u32, sawyers: u8) -> f32 {
    if matches!(kind, MINE | COAL_MINE) {
        (if academy.knows(academy::MECHANIZED) {
            1.35
        } else {
            1.
        }) / if academy.completed & academy::HOISTS != 0 {
            6.
        } else {
            9.
        }
    } else {
        let bonus = if academy.knows(academy::WHEELS) {
            0.3
        } else {
            0.2
        };
        let rate = if academy.knows(academy::COPPICING) {
            1.25
        } else {
            1.
        };
        rate * (1. + bonus * sawyers as f32) / 12.
    }
}
#[no_mangle]
pub extern "C" fn upgrade_mine(site: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        let Some(b) = s
            .buildings
            .get_mut(site as usize)
            .filter(|b| b.kind == MINE && available(b))
        else {
            return -1;
        };
        let level = b.production.level;
        let Some(cost) = UPGRADE_COSTS.get(level) else {
            return -2;
        };
        if !upgrade_unlocked(level, s.age) {
            return -3;
        }
        if cost.iter().enumerate().any(|(i, c)| s.stock[i] < *c) {
            return -4;
        }
        for (v, c) in s.stock.iter_mut().zip(cost) {
            *v -= c;
        }
        b.production.level += 1;
        (level + 2) as i32
    })
}
// Layout restoration runs before the first unit is spawned.
#[no_mangle]
pub extern "C" fn restore_mine_level(site: u32, level: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if !s.units.is_empty() || !(1..=5).contains(&level) || (level >= 4 && s.age < level) {
            return 0;
        }
        let Some(b) = s
            .buildings
            .get_mut(site as usize)
            .filter(|b| b.active && b.kind == MINE)
        else {
            return 0;
        };
        b.production.level = level as usize - 1;
        1
    })
}
#[no_mangle]
pub extern "C" fn set_trade(site: u32, export: u32, import: u32) -> u32 {
    set_trade_route(site, 0, export, import)
}
#[no_mangle]
pub extern "C" fn set_trade_route(site: u32, index: u32, export: u32, import: u32) -> u32 {
    let index = index as usize;
    if index >= 3 {
        return 0;
    }
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if s.age < 4 {
            return 0;
        }
        let Some(b) = s
            .buildings
            .get_mut(site as usize)
            .filter(|b| b.kind == TRADING_POST && available(b))
        else {
            return 0;
        };
        let order = if export == u32::MAX && import == u32::MAX {
            None
        } else if export < STOCK_COUNT as u32
            && import < STOCK_COUNT as u32
            && export != import
            && (s.age >= 5 || export.max(import) < COAL as u32)
        {
            Some((export as usize, import as usize))
        } else {
            return 0;
        };
        if order.is_some()
            && b.production
                .routes
                .iter()
                .enumerate()
                .any(|(i, r)| i != index && *r == order)
        {
            return 0;
        }
        b.production.routes[index] = order;
        for (i, job) in b.production.jobs.iter_mut().enumerate() {
            if job.is_some() && !b.production.routes.contains(job) {
                *job = None;
                b.production.progress[i] = 0.;
            }
        }
        1
    })
}
pub(crate) const MILL_REACH: f32 = 20.;
pub fn update_mills(s: &mut Simulation) {
    if s.age < 3 {
        return;
    }
    for b in &mut s.buildings {
        b.production.staff = 0;
        b.production.sawyers = 0;
        b.production.traders = 0;
    }
    for u in &s.units {
        let Job::Produce(site, slot) = u.job else {
            continue;
        };
        let b = &mut s.buildings[site];
        if u.hp > 0. && u.phase == 3 && available(b) && !b.clearing {
            b.production.staff += 1;
        }
        if u.hp > 0. && b.kind == TRADING_POST {
            b.production.traders |= 1 << slot;
        }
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
        s.buildings[i].production.sawyers = staff.min(3);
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
    if b.kind == COAL_MINE {
        return COAL_LOAD;
    }
    if b.kind == MINE {
        MINE_CARGO + b.production.level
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

pub(crate) fn available(b: &Building) -> bool {
    b.active
        && b.progress >= 1.0
        && matches!(
            b.kind,
            LODGE
                | MINE
                | SAWMILL
                | TRADING_POST
                | POWDER_MILL
                | SMELTER
                | FACTORY
                | COAL_MINE
                | DEPOT
                | TELEGRAPH
                | YARD
                | WAREHOUSE
                | CLINIC
        )
}

fn station(b: &Building, slot: usize, d: f32) -> (f32, f32) {
    let (sn, cs) = b.rotation.sin_cos();
    let x = if matches!(b.kind, MINE | FACTORY | COAL_MINE) {
        [-0.91, 0.91, -2.73, 2.73][slot]
    } else {
        (slot as f32 - 1.) * 2.25
    };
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

// Give every empty workplace a first worker before topping up crews.
// Use normal assignments so reservations, upgrades and paths still apply.
#[no_mangle]
pub extern "C" fn dev_staff_idle() -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        let mut staffed = vec![0; s.buildings.len()];
        for u in &s.units {
            if let Some((site, _)) = assignment(u) {
                staffed[site] += 1;
            }
        }
        let mut assigned = 0;
        for round in 0..SLOTS {
            for (site, count) in staffed.iter_mut().enumerate() {
                if *count == round && assign(s, u32::MAX, site) >= 0 {
                    *count += 1;
                    assigned += 1;
                }
            }
        }
        assigned
    })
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
pub(crate) fn crew_slots(b: &Building) -> &'static [usize] {
    if matches!(b.kind, FACTORY | COAL_MINE) {
        &[0, 1, 2, 3]
    } else if b.kind == MINE {
        &[0, 1, 2, 3][..=b.production.level.min(3)]
    } else {
        &[1, 0, 2][..if matches!(b.kind, TELEGRAPH | DEPOT) {
            2
        } else {
            3
        }]
    }
}
pub fn assign(s: &mut Simulation, worker: u32, site: usize) -> i32 {
    let Some(b) = s.buildings.get(site).filter(|b| available(b)) else {
        return -1;
    };
    if b.kind == CLINIC && !s.academy.knows(academy::MEDICINE) {
        return -1;
    }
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
    let slots = crew_slots(b);
    if slots.iter().all(|i| taken[*i]) {
        return -2;
    }
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, id) in candidates {
        for &slot in slots {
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
    if matches!(b.kind, DEPOT | TELEGRAPH | YARD | WAREHOUSE | CLINIC) {
        return;
    }
    if b.kind == FACTORY {
        return;
    }
    if matches!(b.kind, POWDER_MILL | SMELTER) {
        refine(
            &mut s.stock,
            &s.academy,
            b.kind,
            &mut b.production.progress[slot],
            dt,
        );
        return;
    }
    if b.kind == TRADING_POST {
        // Imported lots are settled immediately. These traders never hold
        // physical cargo. Charge only at completion, rechecking shared stock
        // for every slot so simultaneous trades cannot overdraw the treasury.
        // Fill configured routes in order. Extra workers repeat them.
        let yard = &mut b.production;
        let rank = (yard.traders & ((1 << slot) - 1)).count_ones() as usize;
        let job = yard.routes.iter().flatten().copied().cycle().nth(rank);
        if yard.jobs[slot] != job {
            yard.jobs[slot] = job;
            yard.progress[slot] = 0.;
        }
        let Some((export, import)) = job else {
            return;
        };
        if s.stock[export] < LOTS[export] {
            return;
        }
        let progress = &mut b.production.progress[slot];
        *progress += dt
            / if s.academy.knows(academy::GUILDS) {
                9.
            } else {
                12.
            };
        if *progress >= 1. {
            s.stock[export] -= LOTS[export];
            s.stock[import] += IMPORTS[import];
            *progress = 0.;
        }
        return;
    }
    if b.kind == SAWMILL {
        b.production.progress[slot] = (b.production.progress[slot] + dt / 6.) % 1.;
        return;
    }
    if b.production.stored > 0 && b.production.station.is_none() && !specialists::cart_at(s, site) {
        s.units[id].cargo = s.buildings[site].production.pickup(1).0;
        s.units[id].carry = 10.;
        if !return_load(s, id) {
            stop(s, id);
        }
        return;
    }
    let b = &mut s.buildings[site];
    // A mature tree or finished batch waits at its station when the cart yard is full.
    let progress = &mut b.production.progress[slot];
    *progress += dt * batch_rate(&s.academy, b.kind, b.production.sawyers);
    if *progress >= 1.0 {
        *progress = 1.;
        if s.buildings[site].production.station.is_some() || specialists::cart_at(s, site) {
            let yard = &mut s.buildings[site].production;
            if yard.stored < yard_capacity(s.age) {
                yard.loads[yard.stored as usize] = s.units[id].cargo as u8;
                yard.stored += 1;
                yard.progress[slot] = 0.;
            }
            return;
        }
        let b = &mut s.buildings[site];
        b.production.progress[slot] = 0.;
        s.units[id].carry = 10.;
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
        if hauler(u.kind) && u.assignment == Some(site) {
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
        let setting = if b.kind == 3 {
            b.span as usize
        } else if b.kind == DEPOT {
            b.production.signal
        } else if b.kind == MINE {
            b.production.level + 1
        } else {
            // Three six-bit order IDs fit exactly into a single float.
            b.production
                .routes
                .iter()
                .enumerate()
                .fold(0, |mask, (i, order)| {
                    mask | (order.map_or(0, |(from, to)| 1 + from * STOCK_COUNT + to) << (6 * i))
                })
        };
        s.workplaces.push(setting as f32);
    }
    for (id, u) in s.units.iter().enumerate() {
        if let Some((site, slot)) = assignment(u) {
            s.workplaces[site * STRIDE + 1 + slot * 2] = id as f32;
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
