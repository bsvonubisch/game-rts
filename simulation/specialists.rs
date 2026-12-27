use super::*;

fn workplace(s: &Simulation, site: usize) -> bool {
    s.buildings.get(site).is_some_and(|b| {
        b.active
            && b.progress >= 1.
            && matches!(b.kind, workplaces::LODGE | workplaces::MINE | COAL_MINE)
    })
}
pub fn cart_at(s: &Simulation, site: usize) -> bool {
    assigned_cart(&s.units, site)
}
pub(super) fn assigned_cart(units: &[Unit], site: usize) -> bool {
    units
        .iter()
        .any(|u| u.hp > 0. && hauler(u.kind) && u.assignment == Some(site))
}
fn pickup_route(s: &Simulation, id: usize, site: usize) -> Option<Vec<(f32, f32, bool)>> {
    let b = &s.buildings[site];
    let u = &s.units[id];
    let p = building_exit(b.x, b.z, b.rotation);
    // Reserve a free spot in front of the workers, including the two
    // shoulders of the entrance. Check the actual route end after snapping.
    let (sn, cs) = b.rotation.sin_cos();
    let mut fallback = None;
    for side in [0., 1.95, -1.95] {
        let goal = (p.0 + side * cs, p.1 - side * sn);
        let occupied = s.units.iter().enumerate().any(|(other, v)| {
            let end = v.path.last().map_or((v.x, v.z), |w| (w.0, w.1));
            other != id
                && v.hp > 0.
                && !v.garrisoned
                && (end.0 - goal.0).hypot(end.1 - goal.1) < 1.55
        });
        let Some(path) = route(&s.blocked, (u.x, u.z), goal) else {
            continue;
        };
        let end = path.last().map_or((u.x, u.z), |v| (v.0, v.1));
        if (end.0 - p.0).hypot(end.1 - p.1) >= 2.6 {
            continue;
        }
        if !occupied {
            return Some(path);
        }
        fallback.get_or_insert(path);
    }
    fallback
}

// Staffed towns park a cart or motor vehicle at each off-rail producer.
pub(super) fn start_freight(s: &mut Simulation, site: usize) {
    let b = &s.buildings[site];
    if !workplace(s, site)
        // Iron Age carts predate the sawmill's cached worker counts.
        || !s.units.iter().any(|u| u.hp > 0. && matches!(u.job, Job::Produce(id, _) if id==site))
        || b.production.station.is_some()
        || cart_at(s, site)
    {
        return;
    }
    let exit = building_exit(b.x, b.z, b.rotation);
    let at = nearest(&s.blocked, exit.0, exit.1);
    let id = s.units.len();
    let mut truck = make_unit(contemporary(CART, s.age), at.0, at.1, b.rotation);
    truck.assignment = Some(site);
    s.units.push(truck);
    let Some(path) = pickup_route(s, id, site) else {
        s.units.pop();
        return;
    };
    if let Some(&(x, z, _)) = path.last() {
        (s.units[id].x, s.units[id].z) = (x, z);
    }
    s.units[id].phase = 11;
}

#[no_mangle]
pub extern "C" fn assign_support(unit: u32, target: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        let (id, target) = (unit as usize, target as usize);
        let Some(u) = s.units.get(id).filter(|u| u.hp > 0. && !u.garrisoned) else {
            return 0;
        };
        let path = match u.kind {
            HEALER
                if target != id
                    && s.units
                        .get(target)
                        .is_some_and(|t| t.hp > 0. && !t.garrisoned && t.kind != HEALER) =>
            {
                vec![]
            }
            CART | TRACTOR
                if workplace(s, target)
                    && (!cart_at(s, target) || u.assignment == Some(target)) =>
            {
                let Some(path) = pickup_route(s, id, target) else {
                    return 0;
                };
                if u.carry > 0. {
                    vec![]
                } else {
                    path
                }
            }
            _ => return 0,
        };
        if hauler(u.kind) {
            s.buildings[target].production.station = None;
        }
        let u = &mut s.units[id];
        u.carrier = None;
        u.assignment = Some(target);
        u.path = path;
        u.cursor = 0;
        u.move_order = None;
        u.interrupted = None;
        u.repath = 0.;
        u.wait_load = 0.;
        u.phase = if u.carry > 0. { 4 } else { 1 };
        1
    })
}
#[no_mangle]
pub extern "C" fn buffered_loads(site: u32) -> u32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .and_then(|s| s.buildings.get(site as usize))
            .map_or(0, |b| b.production.stored as u32)
    })
}

fn freight(s: &mut Simulation, id: usize, dt: f32) {
    let u = &s.units[id];
    if u.repath > 0. || u.interrupted.is_some() {
        return;
    }
    if u.carry > 0. {
        if u.assignment.is_none() && u.phase != 4 {
            return;
        }
        if work_sites::at_entrance(s, id) {
            s.units[id].path.clear();
            s.units[id].cursor = 0;
            deposit_cargo(s, id);
        } else if !u.path.is_empty() {
            return;
        } else if rail::handoff(s, id) {
            return;
        } else {
            return_load(s, id);
            s.units[id].repath = 0.8;
            return;
        }
    }
    let Some(site) = s.units[id].assignment else {
        return;
    };
    if !workplace(s, site) {
        s.units[id].assignment = None;
        return;
    }
    let b = &s.buildings[site];
    let p = building_exit(b.x, b.z, b.rotation);
    let u = &s.units[id];
    // A worker or another cart can occupy the exact last waypoint. Stop as
    // soon as the cart enters the pickup area at the front of the yard.
    if (u.x - p.0).hypot(u.z - p.1) > 2.6 {
        if !u.path.is_empty() {
            return;
        }
        if let Some(path) = pickup_route(s, id, site) {
            let u = &mut s.units[id];
            u.path = path;
            u.cursor = 0;
            u.phase = 1;
        } else {
            s.units[id].repath = 1.;
        }
        return;
    }
    let capacity = if u.kind == TRACTOR && s.age >= 6 {
        if s.academy.knows(academy::CONTAINERS) {
            10
        } else {
            8
        }
    } else if u.kind == TRACTOR {
        6
    } else {
        4
    } + if s.academy.knows(academy::WAGONS) {
        2
    } else {
        0
    };
    let loads = b.production.stored.min(capacity);
    let u = &mut s.units[id];
    u.path.clear();
    u.cursor = 0;
    u.phase = 11;
    u.angle = (b.x - u.x).atan2(b.z - u.z);
    if loads == 0 {
        return;
    }
    u.wait_load += dt;
    if loads < capacity && u.wait_load < 4. {
        return;
    }
    let (cargo, count) = s.buildings[site].production.pickup(loads);
    u.cargo = cargo;
    u.carry = count as f32 * 10.;
    u.wait_load = 0.;
    if !rail::handoff(s, id) {
        return_load(s, id);
    }
}

fn follow(s: &mut Simulation, id: usize) {
    let u = &s.units[id];
    let Some(target) = u.assignment else { return };
    if u.repath > 0. || u.interrupted.is_some() {
        return;
    }
    let t = &s.units[target];
    if t.hp <= 0. || t.garrisoned {
        s.units[id].assignment = None;
        return;
    }
    let d = (u.x - t.x).hypot(u.z - t.z);
    let path = if d > 4.5 {
        let p = (t.x + (u.x - t.x) * 2.8 / d, t.z + (u.z - t.z) * 2.8 / d);
        route(&s.blocked, (u.x, u.z), p)
    } else {
        Some(Vec::new())
    };
    let u = &mut s.units[id];
    u.repath = 0.6;
    if let Some(path) = path {
        u.path = path;
        u.cursor = 0;
    }
}

pub(super) const HOSPITAL_CARE: f32 = 9.;
pub fn advance(s: &mut Simulation, dt: f32) {
    s.tended.fill(false);
    for b in &s.buildings {
        if b.active
            && b.kind == CLINIC
            && b.progress >= 1.
            && b.hp > 0.
            && s.academy.knows(academy::MEDICINE)
        {
            for (i, u) in s.units.iter_mut().enumerate() {
                if u.hp > 0.
                    && !u.fighting
                    && u.recover_in <= 0.
                    && u.hp < max_health(u.kind)
                    && !machine(u.kind)
                    && (b.x - u.x).hypot(b.z - u.z) <= 12.
                    && !s.tended[i]
                {
                    u.hp = (u.hp + dt * HOSPITAL_CARE).min(max_health(u.kind));
                    s.tended[i] = true;
                }
            }
        }
    }

    for id in 0..s.units.len() {
        if s.units[id].hp <= 0. || s.units[id].carrier.is_some() {
            continue;
        }
        match s.units[id].kind {
            ENGINEER if s.age >= 5 => {
                let (x, z) = (s.units[id].x, s.units[id].z);
                for v in &mut s.units {
                    if machine(v.kind) && v.hp > 0. && (x - v.x).hypot(z - v.z) <= 5. && !v.fighting
                    {
                        v.hp = (v.hp + dt * 6.).min(max_health(v.kind));
                    }
                }
            }
            CART | TRACTOR => freight(s, id, dt),
            HEALER => {
                follow(s, id);
                let u = &s.units[id];
                if u.recover_in > 0. || u.interrupted.is_some() {
                    continue;
                }
                let patient = s
                    .units
                    .iter()
                    .enumerate()
                    .filter(|(i, t)| {
                        *i != id
                            && !s.tended[*i]
                            && t.hp > 0.
                            && t.hp < max_health(t.kind)
                            && t.recover_in <= 0.
                            && !t.fighting
                            && !t.garrisoned
                            && !matches!(
                                t.kind,
                                CART | RAM
                                    | TREBUCHET
                                    | CANNON
                                    | TRACTOR
                                    | CARRIAGE
                                    | HEAVY
                                    | BUILDER
                            )
                            && (u.x - t.x).hypot(u.z - t.z) <= 6.
                            && clear_segment(&s.blocked, (u.x, u.z), (t.x, t.z))
                    })
                    .min_by(|(_, a), (_, b)| {
                        (a.hp / max_health(a.kind)).total_cmp(&(b.hp / max_health(b.kind)))
                    })
                    .map(|(i, _)| i);
                if let Some(i) = patient {
                    s.tended[i] = true;
                    let p = &mut s.units[i];
                    p.hp = (p.hp + dt * s.academy.care() as f32).min(max_health(p.kind));
                    let target = (p.x, p.z);
                    let u = &mut s.units[id];
                    u.phase = 12;
                    if u.path.is_empty() {
                        u.angle = (target.0 - u.x).atan2(target.1 - u.z)
                    }
                } else if s.units[id].phase == 12 {
                    s.units[id].phase = 0;
                }
            }
            _ => {}
        }
    }
}
