use super::*;

const REPAIR_PER_SECOND: f32 = 12.0;
// Reuse the local follow-up radius. Explicit jobs and combat orders keep priority.
pub(crate) fn auto_repair(s: &mut Simulation, dt: f32) {
    s.repair_scan = (s.repair_scan - dt).max(0.0);
    if s.repair_scan > 0.0 {
        return;
    }
    if !s.buildings.iter().any(repairable) {
        return;
    }
    s.repair_scan = 0.5;
    for id in 0..s.units.len() {
        let u = &s.units[id];
        if !matches!(u.kind, 1 | ENGINEER)
            || u.hp <= 0.0
            || u.carrier.is_some()
            || u.suppress_auto_repair
            || u.fighting
            || u.grace > 0.0
            || u.interrupted.is_some()
            || !u.path.is_empty()
            || u.move_order.is_some()
            || !matches!(u.job, Job::None)
        {
            continue;
        }
        let mut candidates: Vec<_> = s
            .buildings
            .iter()
            .enumerate()
            .filter(|(_, b)| {
                repairable(b) && (b.x - u.x).hypot(b.z - u.z) <= workers::FOLLOW_UP_RADIUS
            })
            .map(|(i, b)| ((b.x - u.x).hypot(b.z - u.z), i))
            .collect();
        candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (_, building) in candidates {
            if travel_to_repair(s, id, building) {
                break;
            }
        }
    }
}
pub(crate) fn repairable(b: &Building) -> bool {
    b.active && b.progress >= 1.0 && b.hp > 0.0 && b.hp < building_health(b.kind)
}
pub(crate) fn travel_to_repair(s: &mut Simulation, id: usize, building: usize) -> bool {
    let Some(b) = s.buildings.get(building).filter(|b| repairable(b)) else {
        return false;
    };
    let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) else {
        return false;
    };
    let u = &mut s.units[id];
    u.job = Job::Repair(building);
    u.phase = 8;
    u.path = path;
    u.cursor = 0;
    true
}
pub(crate) fn continue_repair(s: &mut Simulation, id: usize, finished: usize) {
    let (x, z) = (s.buildings[finished].x, s.buildings[finished].z);
    let mut candidates: Vec<_> = s
        .buildings
        .iter()
        .enumerate()
        .filter(|(i, b)| {
            *i != finished && repairable(b) && (b.x - x).hypot(b.z - z) <= workers::FOLLOW_UP_RADIUS
        })
        .map(|(i, b)| ((b.x - s.units[id].x).hypot(b.z - s.units[id].z), i))
        .collect();
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, index) in candidates {
        if travel_to_repair(s, id, index) {
            return;
        }
    }
    let u = &mut s.units[id];
    u.job = Job::None;
    u.phase = 0;
    u.path.clear();
    u.cursor = 0;
}
pub(crate) fn advance_repair(s: &mut Simulation, id: usize, building: usize, dt: f32) {
    if repairs::repairable(&s.buildings[building])
        && s.units[id].path.is_empty()
        && !work_sites::near_building(s, id, building)
    {
        travel_to_repair(s, id, building);
        return;
    }
    let b = &mut s.buildings[building];
    if !b.active || b.hp <= 0.0 || b.progress < 1.0 {
        let u = &mut s.units[id];
        u.path.clear();
        u.cursor = 0;
        u.job = Job::None;
        u.phase = 0;
        return;
    }
    if !repairable(b) {
        continue_repair(s, id, building);
        return;
    }
    let u = &mut s.units[id];
    if !u.path.is_empty() {
        return;
    }
    u.phase = 9;
    u.angle = (b.x - u.x).atan2(b.z - u.z);
    let rate = if u.kind == ENGINEER {
        if matches!(b.kind, 3 | WALL | GATE | TOWER | KEEP) {
            36.
        } else {
            24.
        }
    } else if s.academy.knows(academy::SCAFFOLDING) {
        REPAIR_PER_SECOND * 1.5
    } else {
        REPAIR_PER_SECOND
    };
    b.hp = (b.hp + dt * rate).min(building_health(b.kind));
}
#[no_mangle]
pub extern "C" fn assign_repair(id: u32, building: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let id = id as usize;
        if !s
            .units
            .get(id)
            .is_some_and(|u| matches!(u.kind, 1 | ENGINEER) && u.hp > 0.0 && !u.garrisoned)
        {
            return 0;
        }
        if !travel_to_repair(s, id, building as usize) {
            return 0;
        }
        let u = &mut s.units[id];
        u.carrier = None;
        u.suppress_auto_repair = false;
        u.interrupted = None;
        u.after_construction = None;
        u.fighting = false;
        u.target = -1;
        u.grace = 3.0;
        1
    })
}
