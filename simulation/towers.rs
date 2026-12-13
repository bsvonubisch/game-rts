use super::*;

fn usable(s: &Simulation, building: usize) -> bool {
    s.buildings
        .get(building)
        .is_some_and(|b| b.active && matches!(b.kind, 5 | KEEP) && b.progress >= 1.0 && b.hp > 0.0)
}
pub fn slots(s: &Simulation, building: usize) -> [i32; 4] {
    let mut result = [-1; 4];
    for (id, u) in s.units.iter().enumerate() {
        if u.hp > 0.0 {
            if let Some((tower, slot)) = u.garrison {
                if tower == building {
                    result[slot] = id as i32;
                }
            }
        }
    }
    result
}
pub fn release_unit(s: &mut Simulation, id: usize) -> bool {
    let Some((building, _)) = s.units[id].garrison else {
        return false;
    };
    if s.units[id].garrisoned {
        traffic::clear_exit(s, building);
        let b = &s.buildings[building];
        let exit = building_exit(b.x, b.z, b.rotation);
        let point = (0..CELLS)
            .filter(|i| !s.blocked[*i])
            .map(center)
            .filter(|p| {
                !s.units.iter().enumerate().any(|(other, u)| {
                    other != id && u.hp > 0.0 && !u.garrisoned && (u.x - p.0).hypot(u.z - p.1) < 1.3
                })
            })
            .min_by(|a, b| {
                (a.0 - exit.0)
                    .hypot(a.1 - exit.1)
                    .total_cmp(&(b.0 - exit.0).hypot(b.1 - exit.1))
            });
        let Some(p) = point else {
            return false;
        };
        s.units[id].x = p.0;
        s.units[id].z = p.1;
    }
    let u = &mut s.units[id];
    u.garrison = None;
    u.garrisoned = false;
    u.path.clear();
    u.cursor = 0;
    u.interrupted = None;
    u.move_order = None;
    u.job = Job::None;
    u.phase = 0;
    u.fighting = false;
    u.target = -1;
    u.grace = 3.0;
    true
}
// Survivors retain their identity, health and housing when leaving a tower.
pub fn release_invalid(s: &mut Simulation) {
    for id in 0..s.units.len() {
        if let Some((building, _)) = s.units[id].garrison {
            if s.units[id].hp <= 0.0 {
                s.units[id].garrison = None;
                s.units[id].garrisoned = false;
            } else if !usable(s, building) {
                release_unit(s, id);
            }
        }
    }
}
pub fn platform(kind: u32, slot: usize) -> (f32, f32) {
    let d = if kind == KEEP { 2.65 } else { 1.2375 };
    (
        if slot % 2 == 0 { -d } else { d },
        if slot < 2 { -d } else { d },
    )
}
pub fn advance_garrisons(s: &mut Simulation) {
    release_invalid(s);
    for id in 0..s.units.len() {
        let u = &s.units[id];
        let Some((building, slot)) = u.garrison else {
            continue;
        };
        if u.garrisoned || u.fighting || !u.path.is_empty() || u.hp <= 0.0 {
            continue;
        }
        let b = &s.buildings[building];
        if (u.x - b.x).hypot(u.z - b.z) > half(b.kind) + 5.1 {
            if let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) {
                s.units[id].path = path;
                s.units[id].cursor = 0;
            } else {
                s.units[id].garrison = None;
            }
            continue;
        }
        let (x, z) = platform(b.kind, slot);
        let u = &mut s.units[id];
        u.x = b.x + x * b.rotation.cos() + z * b.rotation.sin();
        u.z = b.z - x * b.rotation.sin() + z * b.rotation.cos();
        u.angle = x.atan2(z) + b.rotation;
        u.garrisoned = true;
        u.interrupted = None;
        u.move_order = None;
        u.phase = 10;
        u.grace = 0.0;
    }
}
#[no_mangle]
pub extern "C" fn garrison_unit(id: u32, building: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        let (id, building) = (id as usize, building as usize);
        if !usable(s, building) {
            return -1;
        }
        let Some(u) = s.units.get(id) else {
            return -2;
        };
        let eligible = u.kind == 3 || (s.age >= 6 && matches!(u.kind, SPEAR | RPG));
        if u.hp <= 0.0 || !eligible || u.garrisoned {
            return -2;
        }
        if u.garrison.is_some_and(|(b, _)| b == building) {
            return 1;
        }
        let Some(slot) = slots(s, building).iter().position(|u| *u < 0) else {
            return -3;
        };
        let b = &s.buildings[building];
        let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) else {
            return -4;
        };
        let u = &mut s.units[id];
        u.carrier = None;
        u.garrison = Some((building, slot));
        u.path = path;
        u.cursor = 0;
        u.interrupted = None;
        u.move_order = Some(unit_orders::MoveOrder::default());
        u.job = Job::None;
        u.fighting = false;
        u.target = -1;
        u.grace = 3.0;
        u.phase = 1;
        1
    })
}
#[no_mangle]
pub extern "C" fn ungarrison(building: u32, unit: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let mut released = 0;
        for id in 0..s.units.len() {
            if (unit == u32::MAX || unit as usize == id)
                && s.units[id].hp > 0.0
                && s.units[id]
                    .garrison
                    .is_some_and(|(b, _)| b == building as usize)
            {
                released += release_unit(s, id) as u32;
            }
        }
        released
    })
}
pub fn snapshot(s: &mut Simulation) {
    s.garrison_output.clear();
    for u in &s.units {
        s.garrison_output.extend_from_slice(&[
            u.garrison.map_or(-1.0, |(b, _)| b as f32),
            u.on_tower() as u8 as f32,
        ]);
    }
    s.tower_output.clear();
    for building in 0..s.buildings.len() {
        for id in slots(s, building) {
            s.tower_output.extend_from_slice(&[
                id as f32,
                if id >= 0 {
                    s.units[id as usize].garrisoned as u8 as f32
                } else {
                    0.0
                },
            ]);
        }
    }
}
#[no_mangle]
pub extern "C" fn towers_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.tower_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn garrison_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.garrison_output.as_ptr())
    })
}
