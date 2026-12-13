//! Populate a fresh developer layout without advancing production or training.
//! A round per building prevents a single large workplace consuming all housing.
use super::*;

// The avenue beside the original storehouse stays clear on every copy of Rail City.
// Seat everyone before publishing the first frame, even when loaded paused.
#[no_mangle]
pub extern "C" fn dev_rail_army() -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        if s.age < 6 || !s.units.is_empty() || housing_capacity(s) < 24 + 3 {
            return 0;
        }
        let Some(home) = s.buildings.iter().find(|b| b.kind == 1 && b.active) else {
            return 0;
        };
        let (x, z) = (home.x, home.z);
        let facing = std::f32::consts::FRAC_PI_2;
        for row in 0..4 {
            let at = z + 7. + 3. * row as f32;
            for (kind, side) in [(HEAVY, 5.), (CARRIAGE, -1.)] {
                let (px, pz) = nearest(&s.blocked, x + side, at);
                let vehicle = s.units.len();
                s.units.push(make_unit(kind, px, pz, facing));
                if kind == CARRIAGE {
                    for role in [SPEAR, RPG, 3, 3] {
                        let mut unit = make_unit(role, px, pz, facing);
                        unit.carrier = Some(vehicle);
                        s.units.push(unit);
                    }
                }
            }
        }
        transport::advance(s);
        1
    })
}
#[no_mangle]
pub extern "C" fn dev_staff_layout(rail_city: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        let mut vacant = 0;
        for round in 0..4 {
            for id in 0..s.buildings.len() {
                let b = &s.buildings[id];
                if !b.active || b.progress < 1. || b.hp <= 0. {
                    continue;
                }
                let role = match b.kind {
                    5 | KEEP if towers::slots(s, id)[round] < 0 => {
                        if rail_city == 1 && s.age >= 6 && b.kind == 5 {
                            [3, 3, SPEAR, RPG][round]
                        } else {
                            3
                        }
                    }
                    ACADEMY
                        if round == 0
                            && !s.units.iter().any(|u| academy::station(s, u) == Some(id)) =>
                    {
                        RESEARCHER
                    }
                    _ if workplaces::available(b) && round < workplaces::crew_slots(b).len() => 1,
                    _ => continue,
                };
                if reserved_population(s) >= housing_capacity(s) || s.units.len() >= MAX_UNITS {
                    if role != 1 || workplaces::assign(s, u32::MAX, id) < 0 {
                        vacant += 1;
                    }
                    continue;
                }
                let exit = building_exit(b.x, b.z, b.rotation);
                let guard = matches!(b.kind, 5 | KEEP);
                let p = if guard {
                    (b.x, b.z)
                } else {
                    nearest(&s.blocked, exit.0, exit.1)
                };
                let mut unit = make_unit(role, p.0, p.1, b.rotation);
                if guard {
                    unit.garrison = Some((id, round));
                }
                let index = s.units.len();
                s.units.push(unit);
                if role == 1 {
                    if workplaces::assign(s, index as u32, id) < 0 {
                        s.units.pop();
                        vacant += 1;
                        continue;
                    }
                    // Use the ordinary reachable work slot, including rotated doors.
                    let u = &mut s.units[index];
                    if let Some(&(x, z, _)) = u.path.last() {
                        (u.x, u.z) = (x, z);
                    }
                    u.path.clear();
                    u.cursor = 0;
                    u.phase = 3;
                }
            }
        }
        towers::advance_garrisons(s);
        workplaces::update_mills(s);
        if rail_city == 1 && s.age >= 6 {
            // Resolve actual staffed routes first. A receiving depot alone
            // cannot collect freight, even from a mine right next door.
            rail::refresh(s);
            for (id, b) in s.buildings.iter().enumerate() {
                if b.kind != YARD
                    || !b.active
                    || b.progress < 1.
                    || reserved_population(s) >= housing_capacity(s)
                    || s.units.len() >= MAX_UNITS
                    || s.units
                        .iter()
                        .any(|u| u.kind == BUILDER && u.assignment == Some(id))
                {
                    continue;
                }
                let (sn, cs) = b.rotation.sin_cos();
                let (x, z) = nearest(
                    &s.blocked,
                    b.x + 5.8 * sn - 2.7 * cs,
                    b.z + 5.8 * cs + 2.7 * sn,
                );
                let mut vehicle = make_unit(BUILDER, x, z, b.rotation);
                vehicle.assignment = Some(id);
                s.units.push(vehicle);
            }
            for site in 0..s.buildings.len() {
                if reserved_population(s) >= housing_capacity(s) || s.units.len() >= MAX_UNITS {
                    break;
                }
                specialists::start_freight(s, site);
            }
        }
        vacant
    })
}
