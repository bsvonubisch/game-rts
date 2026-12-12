//! A staffed depot supplies one locomotive. A connected station near a
//! storehouse receives freight. Yard loads keep their original cargo grade.
use super::*;
#[derive(Default)]
pub struct Railway {
    scan: f32,
    trains: Vec<Train>,
    pub output: Vec<f32>,
}
struct Train {
    source: usize,
    sink: usize,
    path: Vec<(f32, f32)>,
    distance: f32,
    returning: bool,
    loads: Vec<(usize, u8)>,
}
fn ready(b: &Building) -> bool {
    b.active && b.progress >= 1. && b.hp > 0.
}
fn distance(a: &Building, b: &Building) -> f32 {
    (a.x - b.x).hypot(a.z - b.z)
}
fn track_at(s: &Simulation, b: &Building) -> Option<usize> {
    s.buildings
        .iter()
        .enumerate()
        .filter(|(_, r)| r.kind == TRACK && ready(r) && distance(b, r) <= 10.)
        .min_by(|(_, a), (_, c)| distance(b, a).total_cmp(&distance(b, c)))
        .map(|(i, _)| i)
}
fn network(s: &Simulation, source: usize) -> Option<Train> {
    let first = track_at(s, &s.buildings[source])?;
    let mut queue = std::collections::VecDeque::from([first]);
    let mut parent = vec![usize::MAX; s.buildings.len()];
    parent[first] = first;
    let sinks: Vec<_> = s
        .buildings
        .iter()
        .enumerate()
        .filter(|(i, b)| {
            *i != source
                && ready(b)
                && b.kind == DEPOT
                && b.production.staff > 0
                && s.buildings
                    .iter()
                    .any(|d| ready(d) && matches!(d.kind, 1 | WAREHOUSE) && distance(b, d) <= 18.)
        })
        .filter_map(|(i, b)| Some((i, track_at(s, b)?)))
        .collect();
    while let Some(at) = queue.pop_front() {
        if at != first {
            if let Some(&(sink, _)) = sinks.iter().find(|(_, last)| *last == at) {
                let mut path = Vec::new();
                let mut node = at;
                loop {
                    let b = &s.buildings[node];
                    path.push((b.x, b.z));
                    if node == first {
                        break;
                    }
                    node = parent[node];
                }
                path.reverse();
                return Some(Train {
                    source,
                    sink,
                    path,
                    returning: false,
                    distance: 0.,
                    loads: Vec::new(),
                });
            }
        }
        for (i, b) in s.buildings.iter().enumerate() {
            if parent[i] == usize::MAX
                && b.kind == TRACK
                && ready(b)
                && (distance(&s.buildings[at], b) - 4.).abs() < 0.04
            {
                parent[i] = at;
                queue.push_back(i);
            }
        }
    }
    None
}
fn deliver(stock: &mut [f32; STOCK_COUNT], train: &mut Train) {
    for (cargo, lots) in train.loads.drain(..) {
        if cargo == 0 {
            stock[0] += 10. * lots as f32;
            continue;
        }
        for (v, amount) in stock
            .iter_mut()
            .zip(workplaces::MINE_LOADS[cargo - workplaces::MINE_CARGO])
        {
            *v += lots as f32 * amount;
        }
    }
}
fn refresh(s: &mut Simulation) {
    let mut previous = std::mem::take(&mut s.rail.trains);
    for b in &mut s.buildings {
        b.production.station = None;
        b.production.signal = 0;
    }
    for i in 0..s.buildings.len() {
        let b = &s.buildings[i];
        if !ready(b) || b.kind != DEPOT || b.production.staff == 0 {
            continue;
        }
        let Some(mut line) = network(s, i) else {
            continue;
        };
        if let Some(at) = previous
            .iter()
            .position(|t| t.source == i && t.sink == line.sink && t.path == line.path)
        {
            line = previous.swap_remove(at);
        }
        let mut jobs = false;
        for j in 0..s.buildings.len() {
            let yard = &s.buildings[j];
            if ready(yard)
                && matches!(yard.kind, workplaces::LODGE | workplaces::MINE | COAL_MINE)
                && yard.production.station.is_none()
                && distance(&s.buildings[i], yard) <= 16.
                && !specialists::cart_at(s, j)
                && s.stock[COAL] >= 1.
            {
                s.buildings[j].production.station = Some(i);
                jobs = true;
            }
        }
        if jobs || !line.loads.is_empty() {
            s.buildings[line.sink].production.signal = 1;
            s.buildings[i].production.signal = 2;
            s.rail.trains.push(line);
        }
    }
    // The crew completes a paid trip on foot if track or staffing is lost.
    for t in &mut previous {
        deliver(&mut s.stock, t);
    }
}
pub fn advance(s: &mut Simulation, dt: f32) {
    s.rail.output.clear();
    if s.age < 5 {
        return;
    }
    s.rail.scan -= dt;
    if s.rail.scan <= 0. {
        refresh(s);
        s.rail.scan = 0.5;
    }
    for t in &mut s.rail.trains {
        let staff = s.buildings[t.source]
            .production
            .staff
            .min(s.buildings[t.sink].production.staff);
        let end = (t.path.len() - 1) as f32 * 4.;
        if !t.returning && t.loads.is_empty() && s.stock[COAL] >= 1. && staff > 0 {
            let mut room = 8;
            for b in &mut s.buildings {
                if b.active
                    && b.production.station == Some(t.source)
                    && b.production.stored > 0
                    && room > 0
                {
                    let (cargo, n) = b.production.pickup(room);
                    t.loads.push((cargo, n));
                    room -= n;
                }
            }
            if room < 8 {
                s.stock[COAL] -= 1.;
            }
        }
        if t.returning {
            t.distance = (t.distance - dt * staff as f32 * 5.).max(0.);
            if t.distance == 0. {
                t.returning = false;
            }
        } else if !t.loads.is_empty() {
            t.distance = (t.distance + dt * staff as f32 * 5.).min(end);
            if t.distance >= end {
                deliver(&mut s.stock, t);
                t.returning = true;
            }
        }
        let i = ((t.distance / 4.) as usize).min(t.path.len() - 2);
        let (x, z) = t.path[i];
        let (nx, nz) = t.path[i + 1];
        let f = t.distance / 4. - i as f32;
        let rotation = (nx - x).atan2(nz - z)
            + if t.returning {
                std::f32::consts::PI
            } else {
                0.
            };
        s.rail.output.extend_from_slice(&[
            x + (nx - x) * f,
            z + (nz - z) * f,
            rotation,
            t.loads.len() as f32,
        ]);
    }
}
#[no_mangle]
pub extern "C" fn rail_len() -> usize {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.output.len())
}
#[no_mangle]
pub extern "C" fn rail_ptr() -> *const f32 {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.output.as_ptr())
}
