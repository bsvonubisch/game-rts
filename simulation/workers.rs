use super::*;

// Match the gatherer's local search radius; explicit commands can still reach farther.
pub(crate) const FOLLOW_UP_RADIUS: f32 = 20.0;
pub(crate) fn continue_construction(s: &mut Simulation, id: usize, finished: usize) -> bool {
    let rail = s.buildings[finished].kind == TRACK;
    let wall = defensive_line(s.buildings[finished].kind);
    // A borrowed builder keeps their reservation. Other builders can take
    // a free station here before looking for another nearby construction site.
    if s.units[id].after_construction.is_none() && workplaces::assign(s, id as u32, finished) >= 0 {
        return true;
    }
    if !rail && !wall && resume_gathering(s, id) {
        return true;
    }
    let b = &s.buildings[finished];
    let (x, z) = (b.x, b.z);
    let u = &s.units[id];
    let mut candidates: Vec<_> = s
        .buildings
        .iter()
        .enumerate()
        .filter(|(i, b)| {
            *i != finished
                && (!rail || b.kind == TRACK)
                && (!wall || defensive_line(b.kind))
                && b.active
                && b.progress < 1.0
                && (b.x - x).hypot(b.z - z) <= FOLLOW_UP_RADIUS
        })
        .map(|(i, b)| {
            (
                (u.x - b.x).hypot(u.z - b.z),
                i,
                b.x,
                b.z,
                half(b.kind) + 0.6,
            )
        })
        .collect();
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, index, x, z, radius) in candidates {
        if let Some(path) = access_path(s, id, x, z, radius) {
            let u = &mut s.units[id];
            u.job = Job::Build(index);
            u.phase = 5;
            u.path = path;
            u.cursor = 0;
            return true;
        }
    }
    if wall && resume_gathering(s, id) {
        return true;
    }
    s.units[id].job = Job::None;
    s.units[id].phase = 0;
    false
}

// 0 construction, 1 wood, 2 stone, 3 bronze, 4 repair, 5 iron, 6 sulfur. Validate before replacing an order.
#[no_mangle]
pub extern "C" fn work_nearest(id: u32, task: u32) -> i32 {
    let target = SIM.with(|store| {
        let b = store.borrow();
        let s = b.as_ref().ok_or(-1)?;
        let u = s
            .units
            .get(id as usize)
            .filter(|u| u.kind == 1 && u.hp > 0.0)
            .ok_or(-1)?;
        if task > 7 {
            return Err(-1);
        }
        if (task == 3 && s.age == 0)
            || (task == 5 && s.age < 2)
            || (task == 6 && s.age < 4)
            || (task == 7 && s.age < 5)
        {
            return Err(-3);
        }
        let mut candidates: Vec<(f32, usize, f32, f32, f32)> = if task == 0 || task == 4 {
            s.buildings
                .iter()
                .enumerate()
                .filter(|(_, b)| {
                    if task == 4 {
                        repairs::repairable(b)
                    } else {
                        b.active && b.progress < 1.0
                    }
                })
                .map(|(i, b)| {
                    (
                        (u.x - b.x).hypot(u.z - b.z),
                        i,
                        b.x,
                        b.z,
                        half(b.kind) + 0.6,
                    )
                })
                .collect()
        } else {
            s.resources
                .iter()
                .enumerate()
                .filter(|(_, r)| {
                    r.kind == (if task >= 5 { task - 2 } else { task - 1 }) as usize
                        && r.remaining > 0.001
                        && s.vision.known(r.x, r.z)
                })
                .map(|(i, r)| ((u.x - r.x).hypot(u.z - r.z), i, r.x, r.z, r.radius))
                .collect()
        };
        candidates.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (_, index, x, z, radius) in candidates {
            if access_path(s, id as usize, x, z, radius).is_some() {
                return Ok(index);
            }
        }
        Err(-2)
    });
    match target {
        Ok(index) => {
            if task == 0 {
                assign_build(id, index as u32) as i32
            } else if task == 4 {
                repairs::assign_repair(id, index as u32) as i32
            } else {
                gather(id, index as u32) as i32
            }
        }
        Err(code) => code,
    }
}
