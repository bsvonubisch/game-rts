use super::*;

pub(crate) fn housing_capacity(s: &Simulation) -> usize {
    s.buildings
        .iter()
        .filter(|b| b.active && b.kind == 0 && b.progress >= 1.0)
        .count()
        * 8
}
pub(crate) fn reserved_population(s: &Simulation) -> usize {
    living(s)
        + s.buildings
            .iter()
            .filter(|b| b.active)
            .map(|b| b.queue.len())
            .sum::<usize>()
}

pub struct Recruit {
    pub id: u32,
    pub kind: u32,
    pub paid: [f32; 4],
}
pub(crate) fn recruit_cost(kind: u32, age: u32) -> [f32; 4] {
    let mut cost = if kind == 3 {
        [30.0, 20.0, 0.0, 0.0]
    } else if kind == 2 {
        [40.0, 20.0, 0.0, 0.0]
    } else if kind == 1 {
        [30.0, 0.0, 0.0, 0.0]
    } else {
        [20.0, 10.0, 0.0, 0.0]
    };
    if age > 0 {
        cost[(age.min(2) + 1) as usize] = match kind {
            1 => 5.0,
            2 => 20.0,
            _ => 10.0,
        };
    }
    cost
}
pub fn advance_training(s: &mut Simulation, dt: f32) {
    let capacity = housing_capacity(s);
    for index in 0..s.buildings.len() {
        let b = &s.buildings[index];
        if !b.active {
            continue;
        }
        let Some(recruit) = b.queue.first() else {
            continue;
        };
        let kind = recruit.kind;
        if living(s) >= capacity {
            continue;
        }
        let duration = if kind == 2 { 14.0 } else { 8.0 };
        s.buildings[index].training = (b.training + dt).min(duration);
        if s.buildings[index].training < duration || living(s) >= MAX_UNITS {
            continue;
        }
        traffic::clear_exit(s, index);
        let b = &s.buildings[index];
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
            let rotation = b.rotation;
            let path = b
                .rally
                .and_then(|target| rally::rally_route(s, (x, z), target, kind));
            let mut recruit = make_unit(kind, x, z, rotation);
            if let Some(path) = path {
                recruit.path = path;
                recruit.phase = 1;
                recruit.grace = if kind == 1 { 3.0 } else { 0.0 };
            }
            insert_unit(s, recruit);
            s.buildings[index].queue.remove(0);
            s.buildings[index].training = 0.0;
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
        if kind > 3 {
            return -1;
        }
        let Some(b) = s.buildings.get(building as usize) else {
            return -1;
        };
        if !b.active
            || b.kind
                != (if kind == 1 {
                    1
                } else if kind == 2 {
                    6
                } else {
                    2
                })
            || b.progress < 1.0
        {
            return -2;
        }
        if b.queue.len() >= 5 {
            return -3;
        }
        if living(s) + s.buildings.iter().map(|b| b.queue.len()).sum::<usize>() >= MAX_UNITS {
            return -4;
        }
        let c = recruit_cost(kind, s.age);
        if (0..4).any(|i| s.stock[i] + 0.001 < c[i]) {
            return -5;
        }
        if reserved_population(s) >= housing_capacity(s) {
            return -7;
        }
        for i in 0..4 {
            s.stock[i] = (s.stock[i] - c[i]).max(0.0);
        }
        let id = s.next_recruit_id;
        s.buildings[building as usize]
            .queue
            .push(Recruit { id, kind, paid: c });
        s.next_recruit_id = s.next_recruit_id.wrapping_add(1).max(1);
        1
    })
}
#[no_mangle]
pub extern "C" fn cancel_training(building: u32) -> u32 {
    cancel_queued(building, None)
}
// Match the recruit itself, rather than a slot that may shift when training
// finishes between the displayed snapshot and the player's click.
#[no_mangle]
pub extern "C" fn cancel_recruit(building: u32, recruit: u32) -> u32 {
    cancel_queued(building, Some(recruit))
}
fn cancel_queued(building: u32, id: Option<u32>) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let Some(b) = s.buildings.get_mut(building as usize) else {
            return 0;
        };
        if !b.active {
            return 0;
        }
        let index = match id {
            Some(id) => b.queue.iter().position(|r| r.id == id),
            None => b.queue.len().checked_sub(1),
        };
        let Some(index) = index else {
            return 0;
        };
        let recruit = b.queue.remove(index);
        if index == 0 {
            b.training = 0.0;
        }
        for i in 0..4 {
            s.stock[i] += recruit.paid[i];
        }
        1
    })
}
#[no_mangle]
pub extern "C" fn training_ids_ptr() -> *const u32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.training_ids.as_ptr())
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
