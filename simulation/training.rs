use super::*;

pub(crate) fn housing_capacity(s: &Simulation) -> usize {
    s.buildings
        .iter()
        .filter(|b| b.active && b.progress >= 1.)
        .map(|b| housing_places(b.kind, &s.academy))
        .sum()
}
pub(crate) fn reserved_population(s: &Simulation) -> usize {
    living(s)
        + s.buildings
            .iter()
            .filter(|b| b.active)
            .map(|b| b.queue.len())
            .sum::<usize>()
}

pub struct Recruit {
    pub id: u32,
    pub kind: u32,
    pub paid: [f32; STOCK_COUNT],
}
pub(crate) fn recruit_cost(kind: u32, age: u32) -> [f32; STOCK_COUNT] {
    let (wood, stone, metal) = match kind {
        1 => (30., 0., 5.),
        2 => (40., 20., 20.),
        3 => (30., 20., 10.),
        SPEAR => (25., 15., 15.),
        HEALER => (40., 20., 15.),
        CART => (65., 20., 15.),
        RAM => (100., 40., 35.),
        KNIGHT => (60., 35., 45.),
        TREBUCHET => (150., 80., 50.),
        ENGINEER => (45., 20., 20.),
        RESEARCHER => (40., 15., 10.),
        CANNON => (140., 70., 65.),
        SCOUT => (55., 20., 20.),
        RPG => (55., 20., 25.),
        FLAK_TEAM => (65., 20., 35.),
        _ => (20., 10., 10.),
    };
    [
        wood,
        stone,
        if age == 1 { metal } else { 0. },
        if age >= 2 { metal } else { 0. },
        match kind {
            3 if age >= 4 => 5.,
            CANNON => 20.,
            RPG | FLAK_TEAM => 15.,
            _ => 0.,
        },
        0.,
        0.,
        0.,
    ]
}
pub(crate) fn housing_places(kind: u32, academy: &academy::Academy) -> usize {
    match kind {
        APARTMENT => 24,
        0 if academy.knows(academy::FRAMING) => 10,
        0 => 8,
        _ => 0,
    }
}
pub(crate) fn recruit_price(kind: u32, age: u32, academy: &academy::Academy) -> [f32; STOCK_COUNT] {
    let mut c = recruit_cost(kind, age);
    if machine(kind) {
        let (wood, metal, fuel) = match kind {
            TRACTOR => (80., 30., 10.),
            BUILDER => (90., 35., 12.),
            CARRIAGE => (120., 60., 20.),
            DRONE => (50., 35., 10.),
            PLANE => (180., 120., 40.),
            HELICOPTER => (110., 70., 25.),
            _ => (150., 90., 30.),
        };
        c = [wood, 0., 0., 0., 0., 0., metal, fuel];
        let percent = 100
            - (if academy.knows(academy::MASS) { 20 } else { 0 })
            - (if academy.knows(academy::LOGISTICS) {
                10
            } else {
                0
            });
        for price in &mut c {
            *price = (*price * percent as f32 / 100.).ceil();
        }
    }
    c
}
pub(crate) fn training_rate(kind: u32, academy: &academy::Academy) -> f32 {
    let mut rate = if academy.knows(academy::APPRENTICESHIP) {
        1.25
    } else {
        1.
    };
    if machine(kind) {
        if academy.knows(academy::ASSEMBLY) {
            rate *= 1.3;
        }
    } else if matches!(
        kind,
        0 | 2 | 3 | SPEAR | KNIGHT | SCOUT | RAM | TREBUCHET | CANNON
    ) && academy.knows(academy::ORGANIZATION)
    {
        rate *= 1.25;
    }
    rate
}
pub(crate) const POWER_RADIUS: f32 = 22.;
pub(crate) fn grid_bonus(academy: &academy::Academy) -> f32 {
    if academy.knows(academy::GRID_CONTROL) {
        1.5
    } else {
        1.25
    }
}
pub fn advance_training(s: &mut Simulation, dt: f32) {
    let capacity = housing_capacity(s);
    for index in 0..s.buildings.len() {
        let b = &s.buildings[index];
        if !b.active {
            continue;
        }
        let Some(recruit) = b.queue.first() else {
            continue;
        };
        let kind = recruit.kind;
        if living(s) >= capacity {
            continue;
        }
        let duration = duration(kind);
        let mut rate = training_rate(kind, &s.academy);
        if matches!(b.kind, FACTORY | YARD)
            && s.buildings.iter().any(|p| {
                p.active
                    && p.kind == POWER
                    && p.progress >= 1.
                    && (p.x - b.x).hypot(p.z - b.z) <= POWER_RADIUS
            })
        {
            rate *= grid_bonus(&s.academy);
        }
        s.buildings[index].training = (b.training + dt * rate).min(duration);
        if s.buildings[index].training < duration || living(s) >= MAX_UNITS {
            continue;
        }
        if !airborne(kind) {
            traffic::clear_exit(s, index);
        }
        let b = &s.buildings[index];
        let slot = airfield::limited(kind).then(|| airfield::reserve(s, index, kind));
        let spawn = if let Some(flight) = &slot {
            flight.home
        } else if airborne(kind) {
            // Launch from the rotated landing pad. Mirror exitPoint in main.ts.
            let (sn, cs) = b.rotation.sin_cos();
            let pad = (b.x - 2. * cs + 3. * sn, b.z + 2. * sn + 3. * cs);
            rally::air_slot(s, pad, false)
        } else {
            // Only ground production needs a clear exit in front of the building.
            let exit = building_exit(b.x, b.z, b.rotation);
            std::iter::once(exit)
                .chain(
                    site_cells(exit.0, exit.1, 0., 2.5)
                        .filter(|&i| {
                            let p = center(i);
                            free(&s.blocked, p.0, p.1)
                        })
                        .map(center),
                )
                .filter(|p| {
                    let forward = (p.0 - b.x) * b.rotation.sin() + (p.1 - b.z) * b.rotation.cos();
                    free(&s.blocked, p.0, p.1)
                        && forward >= 6.0
                        && (p.0 - exit.0).hypot(p.1 - exit.1) <= 2.5
                        && clear_segment(&s.blocked, exit, *p)
                        && free(&s.blocked, exit.0, exit.1)
                        && !s
                            .units
                            .iter()
                            .any(|u| u.on_ground() && (u.x - p.0).hypot(u.z - p.1) < 1.8)
                })
                .min_by(|a, bp| {
                    (a.0 - exit.0)
                        .hypot(a.1 - exit.1)
                        .total_cmp(&(bp.0 - exit.0).hypot(bp.1 - exit.1))
                })
        };
        if let Some((x, z)) = spawn {
            let rotation = b.rotation;
            let path = b
                .rally
                .and_then(|target| rally::rally_route(s, (x, z), target, kind));
            let mut recruit = make_unit(kind, x, z, rotation);
            if let Some(flight) = slot {
                recruit.flight = flight;
            }
            if kind == BUILDER && path.is_none() {
                recruit.assignment = Some(index);
            }
            if let Some(path) = path {
                recruit.path = path;
                recruit.phase = 1;
                recruit.grace = if kind == 1 { 3.0 } else { 0.0 };
            }
            insert_unit(s, recruit);
            s.buildings[index].queue.remove(0);
            s.buildings[index].training = 0.0;
        }
    }
}
#[no_mangle]
pub extern "C" fn train(building: u32, kind: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        if kind > LAST_UNIT {
            return -1;
        }
        let Some(b) = s.buildings.get(building as usize) else {
            return -1;
        };
        if !b.active
            || !trains(b.kind, kind, s.age)
            || !academy::unit_unlocked(s, kind)
            || b.progress < 1.0
        {
            return -2;
        }
        if airfield::full(s, kind) {
            return -8;
        }
        if b.queue.len() >= 5 {
            return -3;
        }
        if living(s) + s.buildings.iter().map(|b| b.queue.len()).sum::<usize>() >= MAX_UNITS {
            return -4;
        }
        let c = recruit_price(kind, s.age, &s.academy);
        if (0..STOCK_COUNT).any(|i| s.stock[i] + 0.001 < c[i]) {
            return -5;
        }
        if reserved_population(s) >= housing_capacity(s) {
            return -7;
        }
        for i in 0..STOCK_COUNT {
            s.stock[i] = (s.stock[i] - c[i]).max(0.0);
        }
        let id = s.next_recruit_id;
        s.buildings[building as usize]
            .queue
            .push(Recruit { id, kind, paid: c });
        s.next_recruit_id = s.next_recruit_id.wrapping_add(1).max(1);
        1
    })
}
#[no_mangle]
pub extern "C" fn cancel_training(building: u32) -> u32 {
    cancel_queued(building, None)
}
// Match the recruit itself, rather than a slot that may shift when training
// finishes between the displayed snapshot and the player's click.
#[no_mangle]
pub extern "C" fn cancel_recruit(building: u32, recruit: u32) -> u32 {
    cancel_queued(building, Some(recruit))
}
fn cancel_queued(building: u32, id: Option<u32>) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let Some(b) = s.buildings.get_mut(building as usize) else {
            return 0;
        };
        if !b.active {
            return 0;
        }
        let index = match id {
            Some(id) => b.queue.iter().position(|r| r.id == id),
            None => b.queue.len().checked_sub(1),
        };
        let Some(index) = index else {
            return 0;
        };
        let recruit = b.queue.remove(index);
        if index == 0 {
            b.training = 0.0;
        }
        for i in 0..STOCK_COUNT {
            s.stock[i] += recruit.paid[i];
        }
        1
    })
}
#[no_mangle]
pub extern "C" fn training_ids_ptr() -> *const u32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.training_ids.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn training_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.training_output.as_ptr())
    })
}
