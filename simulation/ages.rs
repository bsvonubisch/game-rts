use super::*;
pub const BRONZE_COST: [f32; 2] = [300.0, 200.0];
pub const AGE_SECONDS: f32 = 25.0;
pub fn advance_research(s: &mut Simulation, dt: f32) {
    if s.research_hall.is_none() {
        return;
    }
    s.research_time = (s.research_time + dt).min(AGE_SECONDS);
    if s.research_time >= AGE_SECONDS {
        s.age = 1;
        s.research_hall = None;
        s.research_time = 0.0;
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
            .map_or(0.0, |s| s.research_time / AGE_SECONDS)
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
        if s.age >= 1 {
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
        if s.stock[0] + 0.001 < BRONZE_COST[0] || s.stock[1] + 0.001 < BRONZE_COST[1] {
            return -4;
        }
        s.stock[0] = (s.stock[0] - BRONZE_COST[0]).max(0.0);
        s.stock[1] = (s.stock[1] - BRONZE_COST[1]).max(0.0);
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
        if s.age >= 1 {
            return 0;
        }
        s.age = 1;
        s.research_hall = None;
        s.research_time = 0.0;
        1
    })
}
