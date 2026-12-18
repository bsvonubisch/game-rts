//! A staffed depot supplies one locomotive. A connected station near a
//! storehouse receives freight. Yard loads keep their original cargo grade.
use super::*;
#[derive(Default)]
pub struct Railway {
    scan: f32,
    trains: Vec<Train>,
    transfers: Vec<(Train, f32)>,
    pub output: Vec<f32>,
    report: Vec<f32>,
}
struct Train {
    source: usize,
    sink: usize,
    path: Vec<(f32, f32)>,
    distance: f32,
    wait: f32,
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
                    wait: 0.,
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
fn deliver(stock: &mut [f32; STOCK_COUNT], buildings: &mut [Building], train: &mut Train) {
    for (cargo, lots) in train.loads.drain(..) {
        for i in [train.source, train.sink] {
            if buildings[i].kind == DEPOT && ready(&buildings[i]) {
                buildings[i].production.delivered += lots as u32;
            }
        }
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
pub(super) fn refresh(s: &mut Simulation) {
    let mut previous = std::mem::take(&mut s.rail.trains);
    for b in &mut s.buildings {
        b.production.station = None;
        b.production.signal = 0;
    }
    for i in 0..s.buildings.len() {
        let b = &s.buildings[i];
        if !ready(b) || b.kind != DEPOT {
            continue;
        }
        if b.production.staff == 0 {
            s.buildings[i].production.signal = 3;
            continue;
        }
        let Some(mut line) = network(s, i) else {
            let others = || {
                s.buildings.iter().enumerate().filter(|(j, d)| {
                    *j != i && d.kind == DEPOT && ready(d) && d.production.staff > 0
                })
            };
            let issue = if track_at(s, b).is_none() {
                4
            } else if others().next().is_none() {
                5
            } else if !others().any(|(_, d)| {
                s.buildings
                    .iter()
                    .any(|a| ready(a) && matches!(a.kind, 1 | WAREHOUSE) && distance(a, d) <= 18.)
            }) {
                6
            } else {
                7
            };
            if s.buildings[i].production.signal != 1 {
                s.buildings[i].production.signal = issue;
            }
            continue;
        };
        if let Some(at) = previous
            .iter()
            .position(|t| t.source == i && t.sink == line.sink && t.path == line.path)
        {
            line = previous.swap_remove(at);
        }
        let mut jobs = false;
        let mut tractors = false;
        for j in 0..s.buildings.len() {
            let yard = &s.buildings[j];
            if ready(yard)
                && matches!(yard.kind, workplaces::LODGE | workplaces::MINE | COAL_MINE)
                && yard.production.station.is_none()
                && distance(&s.buildings[i], yard) <= 28.
            {
                if specialists::cart_at(s, j) {
                    tractors = true;
                    continue;
                }
                if s.stock[COAL] < 1. {
                    continue;
                }
                s.buildings[j].production.station = Some(i);
                jobs = true;
            }
        }
        if jobs || !line.loads.is_empty() || line.returning {
            if s.buildings[line.sink].production.signal != 2 {
                s.buildings[line.sink].production.signal = 1;
            }
            s.buildings[i].production.signal = 2;
            s.rail.trains.push(line);
        } else if s.buildings[i].production.signal != 1 {
            s.buildings[i].production.signal = if s.stock[COAL] < 1. {
                8
            } else if tractors {
                15
            } else {
                16
            };
        }
    }
    // The crew completes a paid trip on foot if track or staffing is lost.
    for t in previous {
        if t.loads.is_empty() {
            continue;
        }
        let remaining = ((t.path.len() - 1) as f32 * 4. - t.distance).max(0.);
        s.rail.transfers.push((t, 2. + remaining / 3.));
    }
}
const CAPACITY: u8 = 8;
const WAIT: f32 = 6.;

// Both vehicles sample the same line, including through bends.
fn pose(path: &[(f32, f32)], distance: f32) -> [f32; 3] {
    let i = ((distance / 4.) as usize).min(path.len() - 2);
    let (x, z) = path[i];
    let (nx, nz) = path[i + 1];
    let f = distance / 4. - i as f32;
    [x + (nx - x) * f, z + (nz - z) * f, (nx - x).atan2(nz - z)]
}

fn dispatch(t: &mut Train, buildings: &mut [Building], coal: &mut f32, dt: f32) -> u8 {
    if *coal < 1. {
        t.wait = 0.;
        return 0;
    }
    let waiting = buildings
        .iter()
        .filter(|b| ready(b) && b.production.station == Some(t.source))
        .map(|b| b.production.stored)
        .fold(0u8, u8::saturating_add);
    if waiting == 0 {
        t.wait = 0.;
        return 0;
    }
    t.wait += dt;
    if waiting < CAPACITY && t.wait < WAIT {
        return waiting;
    }
    let mut room = CAPACITY;
    for b in buildings {
        if !ready(b) || b.production.station != Some(t.source) {
            continue;
        }
        while room > 0 && b.production.stored > 0 {
            let cargo = b.production.pickup(room);
            room -= cargo.1;
            t.loads.push(cargo);
        }
        if room == 0 {
            break;
        }
    }
    t.wait = 0.;
    *coal -= 1.;
    0
}

pub fn advance(s: &mut Simulation, dt: f32) {
    s.rail.output.clear();
    if s.age < 5 {
        return;
    }
    // Do not credit cargo on disconnection. The crew finishes the haul
    // once, at walking speed, and waits if all storage was destroyed.
    if !s.rail.transfers.is_empty()
        && s.buildings
            .iter()
            .any(|b| ready(b) && matches!(b.kind, 1 | WAREHOUSE))
    {
        s.rail.transfers.retain_mut(|(t, delay)| {
            *delay -= dt;
            if *delay > 0. {
                return true;
            }
            deliver(&mut s.stock, &mut s.buildings, t);
            false
        });
    }
    s.rail.scan -= dt;
    if s.rail.scan <= 0. {
        refresh(s);
        s.rail.scan = 0.5;
    }
    // Per site: status, load count, seconds to dispatch, total delivered.
    s.rail.report.clear();
    for b in &s.buildings {
        let p = &b.production;
        s.rail.report.extend_from_slice(&[
            if p.station.is_some() {
                14.
            } else {
                p.signal as f32
            },
            0.,
            0.,
            p.delivered as f32,
        ]);
    }
    for (t, remaining) in &s.rail.transfers {
        let at = t.source * 4;
        if s.buildings[t.source].kind == DEPOT {
            let count: u8 = t.loads.iter().map(|l| l.1).sum();
            s.rail.report[at..at + 3].copy_from_slice(&[17., count as f32, remaining.ceil()]);
        }
    }
    for t in &mut s.rail.trains {
        let staff = s.buildings[t.source]
            .production
            .staff
            .min(s.buildings[t.sink].production.staff);
        let end = (t.path.len() - 1) as f32 * 4.;
        let waiting = if !t.returning && t.loads.is_empty() && staff > 0 {
            dispatch(t, &mut s.buildings, &mut s.stock[COAL], dt)
        } else {
            0
        };
        let speed = staff as f32 * 5.;
        if t.returning {
            t.distance = (t.distance - dt * speed).max(0.);
            if t.distance == 0. {
                t.returning = false;
            }
        } else if !t.loads.is_empty() {
            t.distance = (t.distance + dt * speed).min(end);
            if t.distance >= end {
                deliver(&mut s.stock, &mut s.buildings, t);
                t.returning = true;
            }
        }
        let count: u8 = t.loads.iter().map(|l| l.1).sum();
        let state = if t.returning {
            12.
        } else if count > 0 {
            11.
        } else if waiting > 0 {
            10.
        } else {
            9.
        };
        let i = t.source * 4;
        s.rail.report[i..i + 3].copy_from_slice(&[
            state,
            (count + waiting) as f32,
            (WAIT - t.wait).ceil(),
        ]);
        let j = t.sink * 4;
        if s.buildings[t.sink].production.signal == 1 {
            s.rail.report[j] = 13.;
            s.rail.report[j + 1] += count as f32;
        }
        // Keep both vehicles inside even a two-tile line.
        let back = t.distance / end * (end - 3.5);
        // Switch ends at each depot so the locomotive always pulls the wagon.
        let (front, rear) = if t.returning {
            (back, back + 3.5)
        } else {
            (back + 3.5, back)
        };
        let mut engine = pose(&t.path, front);
        if t.returning {
            engine[2] += std::f32::consts::PI;
        }
        s.rail.output.extend_from_slice(&engine);
        s.rail.output.push(count as f32);
        s.rail.output.extend_from_slice(&pose(&t.path, rear));
    }
}
#[no_mangle]
pub extern "C" fn rail_report_len() -> usize {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.report.len())
}
#[no_mangle]
pub extern "C" fn rail_report_ptr() -> *const f32 {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.report.as_ptr())
}
#[no_mangle]
pub extern "C" fn rail_len() -> usize {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.output.len())
}
#[no_mangle]
pub extern "C" fn rail_ptr() -> *const f32 {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.output.as_ptr())
}
