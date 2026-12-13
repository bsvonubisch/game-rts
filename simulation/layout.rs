//! Populate a fresh developer layout without advancing production or training.
//! A round per building prevents a single large workplace consuming all housing.
use super::*;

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
                    _ if workplaces::available(b)
                        && (b.kind != CLINIC || s.academy.knows(academy::MEDICINE))
                        && round < workplaces::crew_slots(b).len() =>
                    {
                        1
                    }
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
        vacant
    })
}
