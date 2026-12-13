use super::*;

const REPAIR_PER_SECOND: f32 = 12.0;
const YARD_RADIUS: f32 = 33.;
const DISPATCH_RADIUS: f32 = 54.;
pub(super) const BUILD_BOOST_RADIUS: f32 = 18.;

fn yard(b: &Building) -> bool {
    b.active && b.kind == YARD && b.progress >= 1. && b.hp > 0.
}

// One bonus per building, even where districts overlap. A yard needs a
// different yard to cover it. Store the result for construction and the HUD.
pub(super) fn service(s: &mut Simulation, dt: f32) {
    let yards: Vec<_> = s
        .buildings
        .iter()
        .enumerate()
        .filter(|(_, b)| yard(b))
        .map(|(i, b)| (i, b.x, b.z))
        .collect();
    for (i, b) in s.buildings.iter_mut().enumerate() {
        b.production.yard = b.active
            && yards.iter().any(|&(id, x, z)| {
                i != id && (b.x - x).powi(2) + (b.z - z).powi(2) <= YARD_RADIUS * YARD_RADIUS
            });
        if b.production.yard && repairable(b) {
            b.hp = (b.hp + 4. * dt).min(building_health(b.kind));
        }
    }
}

fn local_route(start: (f32, f32), path: &[(f32, f32, bool)], radius: f32) -> bool {
    let mut p = start;
    let mut distance = 0.;
    for &(x, z, _) in path {
        distance += (x - p.0).hypot(z - p.1);
        p = (x, z);
    }
    distance <= radius * 1.6
}

// Return to a field post before looking for another job. This prevents
// chains of nearby damaged buildings from drawing a vehicle across the map.
fn return_to_post(s: &mut Simulation, id: usize, post: (f32, f32)) {
    let u = &mut s.units[id];
    let at = nearest(&s.blocked, post.0, post.1);
    if (u.x - at.0).hypot(u.z - at.1) < 1.25 {
        return;
    }
    if let Some(path) = route(&s.blocked, (u.x, u.z), at) {
        if local_route((u.x, u.z), &path, BUILD_BOOST_RADIUS) {
            u.path = path;
            u.cursor = 0;
            u.phase = 1;
        }
    }
}

#[no_mangle]
pub extern "C" fn repair_post(id: usize, axis: usize) -> f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .and_then(|s| s.units.get(id))
            .and_then(|u| u.repair_post)
            .map_or(f32::NAN, |(x, z)| if axis == 0 { x } else { z })
    })
}
fn dispatch(s: &mut Simulation, id: usize) {
    if let Some(post) = s.units[id].repair_post {
        return_to_post(s, id, post);
        if !s.units[id].path.is_empty() {
            return;
        }
        s.units[id].repair_post = None;
    }
    let u = &s.units[id];
    let pos = (u.x, u.z);
    let home = u
        .assignment
        .filter(|&site| s.buildings.get(site).is_some_and(yard))
        .or_else(|| {
            s.buildings
                .iter()
                .enumerate()
                .filter(|(_, b)| yard(b) && (pos.0 - b.x).hypot(pos.1 - b.z) <= 12.)
                .min_by(|(_, a), (_, b)| {
                    (pos.0 - a.x)
                        .hypot(pos.1 - a.z)
                        .total_cmp(&(pos.0 - b.x).hypot(pos.1 - b.z))
                })
                .map(|(i, _)| i)
        });
    s.units[id].assignment = home;
    let (x, z, radius) = home.map_or((pos.0, pos.1, BUILD_BOOST_RADIUS), |i| {
        let b = &s.buildings[i];
        (b.x, b.z, DISPATCH_RADIUS)
    });
    let mut pending: Vec<_> = s
        .buildings
        .iter()
        .enumerate()
        .filter_map(|(site, b)| {
            if !repairable(b) {
                return None;
            }
            let d = (b.x - x).hypot(b.z - z);
            if d > radius
                || s.units.iter().any(|v| {
                    v.kind == BUILDER && v.hp > 0. && matches!(v.job, Job::Repair(j) if j==site)
                })
            {
                return None;
            }
            Some(((b.x - pos.0).hypot(b.z - pos.1), site))
        })
        .collect();
    pending.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, site) in pending {
        let b = &s.buildings[site];
        if let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) {
            if local_route(pos, &path, radius) {
                if home.is_none() {
                    s.units[id].repair_post = Some(pos);
                }
                start_repair(&mut s.units[id], site, path);
                return;
            }
        }
    }
    // Leave the central production exit clear and reserve separate bays.
    let Some(home) = home else {
        return;
    };
    let (sn, cs) = s.buildings[home].rotation.sin_cos();
    for depth in [5.8, 8.7, 11.6] {
        for side in [-2.7, 2.7, -5.4, 5.4] {
            let at = (x + sn * depth + cs * side, z + cs * depth - sn * side);
            if !free(&s.blocked, at.0, at.1) {
                continue;
            }
            if (at.0 - pos.0).hypot(at.1 - pos.1) < 1.25 {
                return;
            }
            if s.units.iter().enumerate().any(|(i, v)| {
                let end = v.path.last().map_or((v.x, v.z), |p| (p.0, p.1));
                i != id && v.on_ground() && (end.0 - at.0).hypot(end.1 - at.1) < 2.4
            }) {
                continue;
            }
            if let Some(path) = route(&s.blocked, pos, at) {
                if !local_route(pos, &path, DISPATCH_RADIUS) {
                    continue;
                }
                let u = &mut s.units[id];
                u.path = path;
                u.cursor = 0;
                u.phase = 1;
                return;
            }
        }
    }
}

// Explicit jobs and combat orders keep priority.
pub(crate) fn auto_repair(s: &mut Simulation, dt: f32) {
    s.repair_scan = (s.repair_scan - dt).max(0.0);
    if s.repair_scan > 0.0 {
        return;
    }
    let damaged = s.buildings.iter().any(repairable);
    s.repair_scan = 0.5;
    for id in 0..s.units.len() {
        let u = &s.units[id];
        if !matches!(u.kind, 1 | ENGINEER | BUILDER)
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
        if u.kind == BUILDER {
            dispatch(s, id);
            continue;
        }
        if !damaged {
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
    start_repair(&mut s.units[id], building, path);
    true
}
fn start_repair(u: &mut Unit, building: usize, path: Vec<(f32, f32, bool)>) {
    u.job = Job::Repair(building);
    u.phase = 8;
    u.path = path;
    u.cursor = 0;
}
pub(crate) fn continue_repair(s: &mut Simulation, id: usize, finished: usize) {
    if s.units[id].kind == BUILDER {
        let u = &mut s.units[id];
        u.job = Job::None;
        u.phase = 0;
        u.path.clear();
        u.cursor = 0;
        return;
    }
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
    let rate = if u.kind == BUILDER {
        36.
    } else if u.kind == ENGINEER {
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
    b.hp =
        (b.hp + dt * rate * if b.production.yard { 1.5 } else { 1. }).min(building_health(b.kind));
}
#[no_mangle]
pub extern "C" fn assign_repair(id: u32, building: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let id = id as usize;
        if !s.units.get(id).is_some_and(|u| {
            matches!(u.kind, 1 | ENGINEER | BUILDER) && u.hp > 0.0 && !u.garrisoned
        }) {
            return 0;
        }
        if !travel_to_repair(s, id, building as usize) {
            return 0;
        }
        let u = &mut s.units[id];
        u.carrier = None;
        u.repair_post = None;
        u.suppress_auto_repair = false;
        u.interrupted = None;
        u.after_construction = None;
        u.fighting = false;
        u.target = -1;
        u.grace = 3.0;
        1
    })
}
