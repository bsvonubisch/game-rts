use super::*;

pub(crate) fn rally_route(
    s: &Simulation,
    from: (f32, f32),
    target: (f32, f32),
    kind: u32,
) -> Option<Vec<(f32, f32, bool)>> {
    let target = nearest(&s.blocked, target.0, target.1);
    let mut candidates: Vec<_> = std::iter::once(target)
        .chain((0..CELLS).filter(|i| !s.blocked[*i]).map(center))
        .filter(|p| (p.0 - target.0).hypot(p.1 - target.1) < 8.0)
        .filter(|p| {
            !s.units.iter().any(|u| {
                u.hp > 0.0 && {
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
            .filter(|b| b.active && (b.kind == 1 || b.kind == 2 || b.kind == 6))
        else {
            return 0;
        };
        if !free(&s.blocked, x, z)
            || route(&s.blocked, building_exit(b.x, b.z, b.rotation), (x, z)).is_none()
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
            .filter(|b| b.active && (b.kind == 1 || b.kind == 2 || b.kind == 6))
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
