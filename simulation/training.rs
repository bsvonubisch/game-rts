use super::*;

pub(crate) fn recruit_cost(kind: u32) -> [f32; 2] {
    if kind == 2 {
        [40.0, 20.0]
    } else if kind == 1 {
        [30.0, 0.0]
    } else {
        [20.0, 10.0]
    }
}
pub fn advance_training(s: &mut Simulation, dt: f32) {
    for b in &mut s.buildings {
        if !b.active {
            continue;
        }
        let Some(&kind) = b.queue.first() else {
            continue;
        };
        let duration = if kind == 2 { 14.0 } else { 8.0 };
        b.training = (b.training + dt).min(duration);
        if b.training < duration || s.units.len() >= MAX_UNITS {
            continue;
        }
        // Only use the marked area in front of this building. A blocked exit waits.
        let exit = building_exit(b.x, b.z, b.rotation);
        let spawn = std::iter::once(exit)
            .chain(
                (0..CELLS)
                    .filter(|&i| {
                        let p = center(i);
                        free(&s.blocked, p.0, p.1)
                    })
                    .map(center),
            )
            .filter(|p| {
                let forward = (p.0 - b.x) * b.rotation.sin() + (p.1 - b.z) * b.rotation.cos();
                free(&s.blocked, p.0, p.1)
                    && forward >= 6.0
                    && (p.0 - exit.0).hypot(p.1 - exit.1) <= 2.5
                    && clear_segment(&s.blocked, exit, *p)
                    && free(&s.blocked, exit.0, exit.1)
                    && !s.units.iter().any(|u| (u.x - p.0).hypot(u.z - p.1) < 1.8)
            })
            .min_by(|a, bp| {
                (a.0 - exit.0)
                    .hypot(a.1 - exit.1)
                    .total_cmp(&(bp.0 - exit.0).hypot(bp.1 - exit.1))
            });
        if let Some((x, z)) = spawn {
            s.units.push(Unit {
                x,
                z,
                angle: b.rotation,
                path: Vec::new(),
                cursor: 0,
                kind,
                job: Job::None,
                phase: 0,
                carry: 0.0,
                cargo: 0,
                interrupted: None,
            });
            b.queue.remove(0);
            b.training = 0.0;
        }
    }
}
#[no_mangle]
pub extern "C" fn train(building: u32, kind: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        if kind > 2 {
            return -1;
        }
        let Some(b) = s.buildings.get(building as usize) else {
            return -1;
        };
        if !b.active || b.kind != (if kind == 1 { 1 } else { 2 }) || b.progress < 1.0 {
            return -2;
        }
        if b.queue.len() >= 5 {
            return -3;
        }
        if s.units.len() + s.buildings.iter().map(|b| b.queue.len()).sum::<usize>() >= MAX_UNITS {
            return -4;
        }
        let c = recruit_cost(kind);
        if s.stock[0] + 0.001 < c[0] || s.stock[1] + 0.001 < c[1] {
            return -5;
        }
        s.stock[0] = (s.stock[0] - c[0]).max(0.0);
        s.stock[1] = (s.stock[1] - c[1]).max(0.0);
        s.buildings[building as usize].queue.push(kind);
        1
    })
}
#[no_mangle]
pub extern "C" fn cancel_training(building: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let Some(b) = s.buildings.get_mut(building as usize) else {
            return 0;
        };
        let Some(kind) = b.queue.pop() else {
            return 0;
        };
        if b.queue.is_empty() {
            b.training = 0.0;
        }
        let c = recruit_cost(kind);
        s.stock[0] += c[0];
        s.stock[1] += c[1];
        1
    })
}
#[no_mangle]
pub extern "C" fn training_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.training_output.as_ptr())
    })
}
