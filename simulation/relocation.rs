use super::*;

// Moving changes a building's transform, never its identity or activity state.
// Validation removes only the moving footprint and restores navigation exactly.
fn validate(s: &mut Simulation, id: usize, x: f32, z: f32, a: f32) -> i32 {
    let Some(b) = s.buildings.get(id).filter(|b| b.active && !b.clearing) else {
        return -1;
    };
    if !x.is_finite() || !z.is_finite() || !a.is_finite() {
        return -2;
    }
    let kind = b.kind;
    if kind == 3
        && (s
            .units
            .iter()
            .any(|u| u.hp > 0.0 && bridge_inside(u.x, u.z, b.x, b.z, b.rotation, 0.8))
            || s.battle
                .enemies
                .iter()
                .any(|e| e.hp > 0.0 && bridge_inside(e.x, e.z, b.x, b.z, b.rotation, 0.8)))
    {
        return -3;
    }
    if s.battle
        .enemies
        .iter()
        .any(|e| e.hp > 0.0 && inside(e.x, e.z, x, z, a, half(kind) + 1.2))
    {
        return -4;
    }
    let nav = s.blocked;
    s.buildings[id].active = false;
    rebuild_navigation(s);
    let valid = placement_geometry(s, kind, x, z, a);
    s.buildings[id].active = true;
    s.blocked = nav;
    if valid {
        1
    } else {
        -2
    }
}

#[no_mangle]
pub extern "C" fn can_relocate(id: u32, x: f32, z: f32, a: f32) -> i32 {
    SIM.with(|store| {
        store
            .borrow_mut()
            .as_mut()
            .map_or(-1, |s| validate(s, id as usize, x, z, a))
    })
}

#[no_mangle]
pub extern "C" fn relocate_building(id: u32, x: f32, z: f32, a: f32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        let id = id as usize;
        let valid = validate(s, id, x, z, a);
        if valid != 1 {
            return valid;
        }
        let kind = s.buildings[id].kind;
        let mut future = s.blocked;
        let h = clearance(kind);
        if kind != 3 {
            block_site(&mut future, x, z, a, h);
        }
        let mut exits = Vec::new();
        for unit in 0..s.units.len() {
            if kind != 3 && site_contains(&s.units[unit], x, z, a, h) {
                let Some(path) = clearing_path(s, &future, unit, x, z, a, h) else {
                    return -5;
                };
                exits.push((unit, path));
            }
        }
        let b = &mut s.buildings[id];
        b.x = x;
        b.z = z;
        b.rotation = a.rem_euclid(std::f32::consts::TAU);
        b.clearing = !exits.is_empty();
        // A ground destination stays where the player chose it; a default exit
        // automatically follows the new doorway. Queues and paid costs are untouched.
        for r in &mut s.resources {
            if r.remaining <= 0.001 && inside(r.x, r.z, x, z, a, h + r.radius) {
                r.cleared = true;
            }
        }
        for (unit, path) in exits {
            let u = &mut s.units[unit];
            remember_order(u, id);
            u.path = path;
            u.cursor = 0;
            u.job = Job::None;
            u.phase = 1;
        }
        rebuild_navigation(s);
        // Retarget jobs that use the moved building, preserving cargo and saved work.
        for unit in 0..s.units.len() {
            if s.units[unit].hp <= 0.0 || s.units[unit].interrupted.is_some() {
                continue;
            }
            if let Some((tower, slot)) = s.units[unit].garrison {
                if tower == id {
                    if s.units[unit].garrisoned {
                        let (lx, lz) = (
                            if slot % 2 == 0 { -1.2375 } else { 1.2375 },
                            if slot < 2 { -1.2375 } else { 1.2375 },
                        );
                        let u = &mut s.units[unit];
                        u.x = x + lx * a.cos() + lz * a.sin();
                        u.z = z - lx * a.sin() + lz * a.cos();
                        u.angle = lx.atan2(lz) + a;
                    } else if let Some(path) = access_path(s, unit, x, z, h) {
                        s.units[unit].path = path;
                        s.units[unit].cursor = 0;
                    }
                    continue;
                }
            }
            if s.units[unit].phase == 4 {
                return_load(s, unit);
            } else if let Job::Produce(site, slot) = s.units[unit].job {
                if site == id {
                    workplaces::resume(s, unit, site, slot);
                }
            } else if matches!(s.units[unit].job,Job::Build(b)|Job::Repair(b) if b==id) {
                if let Some(path) = access_path(s, unit, x, z, h) {
                    s.units[unit].path = path;
                    s.units[unit].cursor = 0;
                }
            }
        }
        reroute_units(s);
        1
    })
}
