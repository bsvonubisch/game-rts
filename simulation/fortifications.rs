use super::*;

// A gesture is one purchase. The worker submits the pieces synchronously;
// no unit, resource or building is changed until the full plan is checked.
#[derive(Clone, Copy)]
struct Piece {
    kind: u32,
    x: f32,
    z: f32,
    angle: f32,
    replace: i32,
}
thread_local! {
    static PLAN:RefCell<Option<Vec<Piece>>> = const { RefCell::new(None) };
}
#[no_mangle]
pub extern "C" fn start_line() {
    PLAN.with(|p| *p.borrow_mut() = Some(Vec::new()));
}
#[no_mangle]
pub extern "C" fn line_piece(kind: u32, x: f32, z: f32, angle: f32, replace: i32) {
    PLAN.with(|p| {
        let mut plan = p.borrow_mut();
        if let Some(pieces) = plan.as_mut() {
            if pieces.len() >= MAX_BUILDINGS {
                *plan = None;
            } else {
                pieces.push(Piece {
                    kind,
                    x,
                    z,
                    angle,
                    replace,
                });
            }
        }
    })
}
#[no_mangle]
pub extern "C" fn build_line(worker: u32) -> i32 {
    let Some(plan) = PLAN.with(|p| p.borrow_mut().take()) else {
        return -6;
    };
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        let id = worker as usize;
        if !s
            .units
            .get(id)
            .is_some_and(|u| matches!(u.kind, 1 | BUILDER) && u.hp > 0.)
        {
            return -2;
        }
        if plan.is_empty() {
            return -4;
        }
        let old = s.blocked;
        let mut staged = Vec::new();
        match place(s, id, &plan, &mut staged) {
            Ok(first) => first as i32,
            Err(error) => {
                for (i, saved) in staged.into_iter().rev() {
                    if let Some(site) = saved {
                        s.buildings[i] = site;
                    } else {
                        s.buildings.pop();
                    }
                }
                s.blocked = old;
                error
            }
        }
    })
}

// Only temporarily reserve the affected slots. The original slot and damage
// ratio survive an upgrade. A rejected line restores every reservation.
fn place(
    s: &mut Simulation,
    id: usize,
    plan: &[Piece],
    staged: &mut Vec<(usize, Option<Building>)>,
) -> Result<usize, i32> {
    let old = s.blocked;
    let mut total = [0., 0.];
    for &Piece {
        kind,
        x,
        z,
        angle,
        replace,
    } in plan
    {
        if (kind != TRACK && !defensive_line(kind))
            || (kind == TRACK && (replace >= 0 || plan[0].kind != TRACK))
            || (kind != TRACK && plan[0].kind == TRACK)
            || !unlocked(s, kind)
        {
            return Err(-1);
        }
        let mut health = 1.;
        let mut price = cost(kind);
        let index = if replace >= 0 {
            let i = replace as usize;
            if staged.iter().any(|(slot, _)| *slot == i) {
                return Err(-4);
            }
            let Some(b) = s.buildings.get_mut(i) else {
                return Err(-4);
            };
            if !b.active
                || !matches!(b.kind, WALL | GATE)
                || kind == b.kind
                || (x - b.x).hypot(z - b.z) > 0.01
                || ((angle - b.rotation) * 2.).sin().abs() > 0.001
            {
                return Err(-4);
            }
            health = b.hp / building_health(b.kind);
            for (p, credit) in price.iter_mut().zip(cost(b.kind)) {
                *p = (*p - credit).max(0.);
            }
            b.active = false;
            rebuild_navigation(s);
            i
        } else {
            s.buildings
                .iter()
                .position(|b| !b.active)
                .unwrap_or(s.buildings.len())
        };
        if index >= MAX_BUILDINGS {
            return Err(-6);
        }
        if !placement(s, kind, x, z, angle, 0) {
            if replace >= 0 {
                s.buildings[index].active = true;
            }
            return Err(-4);
        }
        let site = Building {
            span: 0,
            kind,
            x,
            z,
            rotation: angle.rem_euclid(std::f32::consts::TAU),
            progress: 0.,
            hp: health * building_health(kind),
            production: Default::default(),
            rally: None,
            queue: Vec::new(),
            training: 0.,
            active: true,
            starting: false,
            clearing: false,
        };
        if replace >= 0 {
            s.buildings[index].active = true;
        }
        let saved = if index == s.buildings.len() {
            s.buildings.push(site);
            None
        } else {
            Some(std::mem::replace(&mut s.buildings[index], site))
        };
        staged.push((index, saved));
        if kind != TRACK {
            block_site(&mut s.blocked, x, z, angle, clearance(kind));
        }
        for i in 0..2 {
            total[i] += price[i];
            if total[i] > s.stock[i] + 0.001 {
                return Err(-3);
            }
        }
    }
    let future = s.blocked;
    s.blocked = old;
    let mut exits = Vec::new();
    for unit in 0..s.units.len() {
        let mut sites = Vec::new();
        for &(i, _) in staged.iter() {
            let b = &s.buildings[i];
            if b.kind != TRACK
                && site_contains(&s.units[unit], b.x, b.z, b.rotation, clearance(b.kind))
            {
                sites.push(i);
                s.buildings[i].clearing = true;
            }
        }
        if let Some(&first) = sites.first() {
            let b = &s.buildings[first];
            let path = clearing_path(s, &future, unit, b.x, b.z, b.rotation, clearance(b.kind))
                .ok_or(-8)?;
            exits.push((unit, sites, path));
        }
    }
    s.blocked = future;
    let first = staged[0].0;
    let b = &s.buildings[first];
    let path = exits
        .iter()
        .find(|e| e.0 == id)
        .map(|e| e.2.clone())
        .or_else(|| work_sites::building(s, id, b.x, b.z, b.rotation, half(b.kind), false))
        .ok_or(-5)?;
    // No failure paths beyond here. Restore traffic once for the complete line.
    let previous = match s.units[id].job {
        job @ (Job::Gather(_) | Job::Produce(_, _)) => Some(job),
        _ => s.units[id].after_construction,
    };
    for i in 0..2 {
        s.stock[i] = (s.stock[i] - total[i]).max(0.);
    }
    for &(i, _) in staged.iter() {
        clear_site(s, i);
    }
    rebuild_navigation(s);
    for (unit, sites, route) in exits {
        let u = &mut s.units[unit];
        for site in sites {
            remember_order(u, site);
        }
        u.path = route;
        u.cursor = 0;
        u.job = Job::None;
        u.phase = 1;
    }
    reroute_units(s);
    let u = &mut s.units[id];
    u.interrupted = None;
    u.move_order = None;
    u.fighting = false;
    u.target = -1;
    u.grace = 3.;
    u.suppress_auto_repair = false;
    u.after_construction = previous;
    u.path = path;
    u.cursor = 0;
    u.job = Job::Build(first);
    u.phase = 5;
    Ok(first)
}
