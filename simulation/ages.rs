use super::*;
pub const LAST_AGE: u32 = 6;
pub fn age_cost(age: u32) -> [f32; STOCK_COUNT] {
    let mut cost = [0.; STOCK_COUNT];
    cost[..4].copy_from_slice(&match age {
        0 => [300.0, 200.0, 0.0, 0.0],
        1 => [500.0, 400.0, 200.0, 0.0],
        2 => [750., 600., 200., 300.],
        3 => [1000., 800., 250., 400.],
        4 => [1500., 1200., 400., 600.],
        5 => [1800., 1400., 450., 650.],
        _ => [0.0; 4],
    });
    if age == 4 {
        cost[METAL] = 200.;
    }
    if age == 5 {
        cost[METAL] = 350.;
        cost[COAL] = 200.;
    }
    cost
}
pub fn age_seconds(age: u32) -> f32 {
    match age {
        0 => 25.,
        1 => 40.,
        2 => 60.,
        4 => 120.,
        5 => 150.,
        _ => 75.,
    }
}
// The same conversion is used for living units, scenario spawns and paid
// queues. No replacement is purchased and no order is cancelled.
pub fn contemporary(kind: u32, age: u32) -> u32 {
    match kind {
        0 if age >= 4 => SPEAR,
        RAM | TREBUCHET if age >= 4 => CANNON,
        RAM if age == 3 => TREBUCHET,
        2 | KNIGHT if age >= 5 => SCOUT,
        CART if age >= 5 => TRACTOR,
        _ => kind,
    }
}
pub fn enter_age(s: &mut Simulation) {
    s.age += 1;
    s.research_hall = None;
    s.research_time = 0.;
    for u in &mut s.units {
        let next = contemporary(u.kind, s.age);
        if next != u.kind {
            u.hp *= max_health(next) / max_health(u.kind);
            u.kind = next;
        }
    }
    for b in &mut s.buildings {
        for (i, r) in b.queue.iter_mut().enumerate() {
            let next = contemporary(r.kind, s.age);
            if next != r.kind {
                if i == 0 {
                    b.training *= duration(next) / duration(r.kind);
                }
                r.kind = next;
            }
        }
    }
}

pub fn advance_research(s: &mut Simulation, dt: f32) {
    if s.research_hall.is_none() {
        return;
    }
    s.research_time = (s.research_time + dt).min(age_seconds(s.age));
    if s.research_time >= age_seconds(s.age) {
        enter_age(s);
    }
}
#[no_mangle]
pub extern "C" fn age() -> u32 {
    SIM.with(|s| s.borrow().as_ref().map_or(0, |s| s.age))
}
#[no_mangle]
pub extern "C" fn age_progress() -> f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(0.0, |s| s.research_time / age_seconds(s.age))
    })
}
#[no_mangle]
pub extern "C" fn age_hall() -> i32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .and_then(|s| s.research_hall)
            .map_or(-1, |i| i as i32)
    })
}
#[no_mangle]
pub extern "C" fn advance_age(building: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        if s.age >= LAST_AGE {
            return -5;
        }
        let Some(b) = s
            .buildings
            .get(building as usize)
            .filter(|b| b.active && b.kind == 4)
        else {
            return -1;
        };
        if b.progress < 1.0 {
            return -2;
        }
        if s.research_hall.is_some() {
            return -3;
        }
        let cost = age_cost(s.age);
        if (0..cost.len()).any(|i| s.stock[i] + 0.001 < cost[i]) {
            return -4;
        }
        for i in 0..cost.len() {
            s.stock[i] = (s.stock[i] - cost[i]).max(0.0);
        }
        s.research_hall = Some(building as usize);
        s.research_time = 0.0;
        1
    })
}
#[no_mangle]
pub extern "C" fn dev_advance() -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if s.age >= LAST_AGE {
            return 0;
        }
        enter_age(s);
        1
    })
}
