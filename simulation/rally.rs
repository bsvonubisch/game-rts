use super::*;

// The same spiral keeps both the launch pad and shared rally destinations
// clear for queued aircraft. Count inbound orders when reserving a destination.
pub(crate) fn air_slot(s: &Simulation, target: (f32, f32), reserve: bool) -> Option<(f32, f32)> {
    (0..64)
        .map(|i| {
            let a = i as f32 * 2.4;
            let r = (i as f32).sqrt() * 4.;
            (target.0 + r * a.cos(), target.1 + r * a.sin())
        })
        .find(|p| {
            p.0.abs() <= EDGE
                && p.1.abs() <= EDGE
                && !s.units.iter().any(|u| {
                    if !airborne(u.kind) || u.hp <= 0. {
                        return false;
                    }
                    let occupied = if reserve {
                        u.path.last().map_or((u.x, u.z), |v| (v.0, v.1))
                    } else {
                        (u.x, u.z)
                    };
                    (occupied.0 - p.0).hypot(occupied.1 - p.1) < 3.8
                })
        })
}

pub(crate) fn rally_route(
    s: &Simulation,
    from: (f32, f32),
    target: (f32, f32),
    kind: u32,
) -> Option<Vec<(f32, f32, bool)>> {
    if airborne(kind) {
        return air_slot(s, target, true).map(|p| unit_orders::flight(p.0, p.1));
    }
    let target = nearest(&s.blocked, target.0, target.1);
    let mut candidates: Vec<_> = std::iter::once(target)
        .chain((0..CELLS).filter(|i| !s.blocked[*i]).map(center))
        .filter(|p| (p.0 - target.0).hypot(p.1 - target.1) < 8.0)
        .filter(|p| {
            !s.units.iter().any(|u| {
                u.on_ground() && {
                    let goal = u.path.last().map_or((u.x, u.z), |v| (v.0, v.1));
                    (goal.0 - p.0).hypot(goal.1 - p.1) < traffic::spacing(kind, u.kind) + 0.4
                }
            })
        })
        .collect();
    candidates.sort_by(|a, b| {
        (a.0 - target.0)
            .hypot(a.1 - target.1)
            .total_cmp(&(b.0 - target.0).hypot(b.1 - target.1))
    });
    for p in candidates {
        if let Some(path) = route(&s.blocked, from, p) {
            return Some(path);
        }
    }
    None
}
#[no_mangle]
pub extern "C" fn set_rally(building: u32, x: f32, z: f32) -> u32 {
    if !x.is_finite() || !z.is_finite() {
        return 0;
    }
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let Some(b) = s
            .buildings
            .get(building as usize)
            .filter(|b| b.active && producer(b.kind))
        else {
            return 0;
        };
        if x.abs() > EDGE
            || z.abs() > EDGE
            || (b.kind != AIRPORT
                && (!free(&s.blocked, x, z)
                    || route(&s.blocked, building_exit(b.x, b.z, b.rotation), (x, z)).is_none()))
        {
            return 0;
        }
        s.buildings[building as usize].rally = Some((x, z));
        1
    })
}
#[no_mangle]
pub extern "C" fn clear_rally(building: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let Some(b) = s
            .buildings
            .get_mut(building as usize)
            .filter(|b| b.active && producer(b.kind))
        else {
            return 0;
        };
        b.rally = None;
        1
    })
}
#[no_mangle]
pub extern "C" fn rally_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.rally_output.as_ptr())
    })
}
