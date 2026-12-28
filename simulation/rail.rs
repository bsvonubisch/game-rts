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
    pub(crate) tankers: Vec<f32>,
}
struct Train {
    source: usize,
    sink: usize,
    path: Vec<(f32, f32)>,
    distance: f32,
    wait: f32,
    returning: bool,
    loads: Vec<(usize, u8)>,
    sidings: Vec<usize>,
    staged: Vec<usize>,
    next_yard: usize,
    oil: f32,
    oil_fired: bool,
    wells: Vec<usize>,
}
// Keep a single set of routes, dispatch rules and delivery timings for human
// towns and rival crews. A town lends only the state used by its railway.
pub(crate) struct Network<'a> {
    pub rail: &'a mut Railway,
    pub stock: &'a mut [f32; STOCK_COUNT],
    pub buildings: &'a mut [Building],
    pub units: &'a [Unit],
    pub energy: &'a mut energy::Grid,
    pub academy: &'a academy::Academy,
    pub age: u32,
}
fn local(s: &mut Simulation) -> Network<'_> {
    Network {
        rail: &mut s.rail,
        stock: &mut s.stock,
        buildings: &mut s.buildings,
        units: &s.units,
        energy: &mut s.energy,
        academy: &s.academy,
        age: s.age,
    }
}

fn ready(b: &Building) -> bool {
    b.active && b.progress >= 1. && b.hp > 0.
}
fn distance(a: &Building, b: &Building) -> f32 {
    (a.x - b.x).hypot(a.z - b.z)
}
fn track_at(s: &Network, b: &Building) -> Option<usize> {
    s.buildings
        .iter()
        .enumerate()
        .filter(|(_, r)| r.kind == TRACK && ready(r) && distance(b, r) <= 10.)
        .min_by(|(_, a), (_, c)| distance(b, a).total_cmp(&distance(b, c)))
        .map(|(i, _)| i)
}
fn network(s: &Network, source: usize) -> Option<Train> {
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
    let mut destination = None;
    let mut leaves = Vec::new();
    while let Some(at) = queue.pop_front() {
        if at != first && destination.is_none() {
            if let Some(&(sink, _)) = sinks.iter().find(|(_, last)| *last == at) {
                destination = Some((sink, at));
            }
        }
        let mut neighbors = 0;
        for (i, b) in s.buildings.iter().enumerate() {
            if b.kind == TRACK && ready(b) && (distance(&s.buildings[at], b) - 4.).abs() < 0.04 {
                neighbors += 1;
                if parent[i] == usize::MAX {
                    parent[i] = at;
                    queue.push_back(i);
                }
            }
        }
        if neighbors == 1 && at != first {
            leaves.push(at);
        }
    }
    let (sink, last) = destination?;
    // Only dead ends outside the depot-to-depot run are sidings. A
    // disconnected length of rail never qualifies for remote collection.
    leaves.retain(|&i| i != last && !sinks.iter().any(|&(_, end)| i == end));
    let mut path = Vec::new();
    let mut node = last;
    loop {
        let b = &s.buildings[node];
        path.push((b.x, b.z));
        if node == first {
            break;
        }
        node = parent[node];
    }
    path.reverse();
    Some(Train {
        source,
        sink,
        path,
        sidings: leaves,
        staged: Default::default(),
        next_yard: 0,
        oil: 0.,
        oil_fired: false,
        wells: vec![],
        returning: false,
        distance: 0.,
        wait: 0.,
        loads: Vec::new(),
    })
}

fn steam_fueled(age: u32, coal: f32, oil: f32) -> bool {
    age >= 6 || coal >= 1. || oil >= energy::ENGINE_FUEL
}
impl Train {
    fn loaded(&self) -> bool {
        self.oil > 0. || !self.loads.is_empty()
    }
}

// A cart keeps ownership until it reaches the handoff point. If the branch
// closes or the platform fills up while driving, continue to normal storage.
pub(super) fn handoff(s: &mut Simulation, id: usize) -> bool {
    let u = &s.units[id];
    if s.rail.trains.is_empty()
        || u.assignment.is_none()
        || !steam_fueled(s.age, s.stock[COAL], s.energy.oil)
    {
        return false;
    }
    let count = (u.carry / 10.).round() as usize;
    if count == 0 {
        return false;
    }
    let distance_to = |(x, z): (f32, f32)| (x - u.x).hypot(z - u.z);
    let direct = s
        .buildings
        .iter()
        .filter(|b| ready(b) && matches!(b.kind, 1 | WAREHOUSE))
        .map(|b| distance_to(building_exit(b.x, b.z, b.rotation)))
        .fold(f32::INFINITY, f32::min);
    let mut best = None;
    let mut limit = (direct * 0.75).min(42.);
    for (index, t) in s.rail.trains.iter().enumerate() {
        if t.staged.len() + count > PLATFORM
            || !ready(&s.buildings[t.source])
            || !ready(&s.buildings[t.sink])
        {
            continue;
        }
        for stop in std::iter::once(t.source).chain(t.sidings.iter().copied()) {
            let b = &s.buildings[stop];
            if !ready(b) {
                continue;
            }
            let point = if stop == t.source {
                building_exit(b.x, b.z, b.rotation)
            } else {
                (b.x, b.z)
            };
            let d = distance_to(point);
            if d < limit {
                best = Some((index, point));
                limit = d;
            }
        }
    }
    let Some((index, point)) = best else {
        return false;
    };
    if limit <= 2.6 {
        let t = &mut s.rail.trains[index];
        for _ in 0..count {
            t.staged.push(u.cargo);
        }
        s.units[id].carry = 0.;
        s.units[id].phase = 11;
        return true;
    }
    let Some(path) = route(&s.blocked, (u.x, u.z), point) else {
        return false;
    };
    if path
        .last()
        .is_none_or(|p| (p.0 - point.0).hypot(p.1 - point.1) > 2.6)
    {
        return false;
    }
    // A close point across a wall or river can still be a long drive.
    let mut at = (u.x, u.z);
    let mut length = 0.;
    for &(x, z, _) in &path {
        length += (x - at.0).hypot(z - at.1);
        at = (x, z);
    }
    if length >= direct {
        return false;
    }
    let u = &mut s.units[id];
    u.phase = 4;
    u.path = path;
    u.cursor = 0;
    true
}

fn deliver(
    stock: &mut [f32; STOCK_COUNT],
    buildings: &mut [Building],
    train: &mut Train,
    grid: &mut energy::Grid,
) {
    grid.unload(std::mem::take(&mut train.oil));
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
    find_lines(&mut local(s));
}
fn find_lines(s: &mut Network) {
    let fueled = steam_fueled(s.age, s.stock[COAL], s.energy.oil);
    let mut previous = std::mem::take(&mut s.rail.trains);
    for b in s.buildings.iter_mut() {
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
            let sidings = line.sidings;
            line = previous.swap_remove(at);
            line.sidings = sidings;
        }
        for &id in &line.sidings {
            s.buildings[id].production.signal = 18;
        }
        line.wells.clear();
        let mut jobs = false;
        let mut tractors = false;
        for j in 0..s.buildings.len() {
            let yard = &s.buildings[j];
            if ready(yard)
                && matches!(
                    yard.kind,
                    workplaces::LODGE | workplaces::MINE | COAL_MINE | WELL
                )
                && yard.production.station.is_none()
            {
                let d = distance(&s.buildings[i], yard);
                let spur = line
                    .sidings
                    .iter()
                    .map(|&id| distance(&s.buildings[id], yard))
                    .fold(f32::INFINITY, f32::min);
                if yard.kind == WELL {
                    if (d <= 28. || spur <= 14.)
                        && fueled
                        && yard.hp >= building_health(WELL) * energy::LEAK_THRESHOLD
                    {
                        line.wells.push(j);
                        s.buildings[j].production.station = Some(i);
                        jobs = true;
                    }
                    continue;
                }
                if specialists::assigned_cart(s.units, j) {
                    tractors |= d.min(spur) <= 48.;
                    continue;
                }
                if (d > 28. && spur > 14.) || !fueled {
                    continue;
                }
                s.buildings[j].production.station = Some(i);
                jobs = true;
            }
        }
        if jobs
            || (fueled && (tractors || !line.staged.is_empty()))
            || line.loaded()
            || line.returning
        {
            if s.buildings[line.sink].production.signal != 2 {
                s.buildings[line.sink].production.signal = 1;
            }
            s.buildings[i].production.signal = 2;
            s.rail.trains.push(line);
        } else if s.buildings[i].production.signal != 1 {
            s.buildings[i].production.signal = if !fueled { 8 } else { 16 };
        }
    }
    // The crew completes a paid trip on foot if track or staffing is lost.
    for mut t in previous {
        t.loads.extend(t.staged.drain(..).map(|cargo| (cargo, 1)));
        if !t.loaded() {
            continue;
        }
        let remaining = ((t.path.len() - 1) as f32 * 4. - t.distance).max(0.);
        s.rail.transfers.push((t, 2. + remaining / 3.));
    }
}
// Size a full train for several busy yards. Small shippers still depart
// on the six-second timer. Long electric routes benefit from grid power.
fn train_capacity(s: &Network) -> u8 {
    if s.age < 6 {
        32
    } else if s.academy.knows(academy::CONTAINERS) {
        48
    } else {
        40
    }
}
const WAIT: f32 = 6.;
// At most half a steam train. Direct producers always have space too.
const PLATFORM: usize = 16;
impl Railway {
    // Use real platform slots. Once staged, the train owns these ten-unit
    // loads, including the existing rail disruption and recovery behavior.
    pub(crate) fn stage_timber(
        &mut self,
        sites: &[Building],
        port: (f32, f32),
        amount: f32,
    ) -> f32 {
        let mut remaining = (amount / 10.).floor() as usize;
        let mut staged = 0;
        for train in &mut self.trains {
            let Some(b) = sites
                .get(train.source)
                .filter(|b| ready(b) && b.production.staff > 0)
            else {
                continue;
            };
            if (b.x - port.0).hypot(b.z - port.1) > 52. {
                continue;
            }
            let count = remaining.min(PLATFORM.saturating_sub(train.staged.len()).min(4));
            train.staged.extend(std::iter::repeat_n(0, count));
            remaining -= count;
            staged += count;
            if remaining == 0 {
                break;
            }
        }
        staged as f32 * 10.
    }
}

// Both vehicles sample the same line, including through bends.
fn pose(path: &[(f32, f32)], distance: f32) -> [f32; 3] {
    let i = ((distance / 4.) as usize).min(path.len() - 2);
    let (x, z) = path[i];
    let (nx, nz) = path[i + 1];
    let f = distance / 4. - i as f32;
    [x + (nx - x) * f, z + (nz - z) * f, (nx - x).atan2(nz - z)]
}

fn dispatch(
    t: &mut Train,
    buildings: &mut [Building],
    coal: &mut f32,
    grid: &mut energy::Grid,
    steam: bool,
    capacity: u8,
    dt: f32,
) -> u8 {
    let oil_fired = steam && grid.oil_first(energy::ENGINE_FUEL, *coal >= 1.);
    let fuel = if steam && !oil_fired { 1. } else { 0. };
    if *coal < fuel {
        t.wait = 0.;
        return 0;
    }
    let waiting = buildings
        .iter()
        .filter(|b| ready(b) && b.production.station == Some(t.source))
        .map(|b| b.production.stored)
        .fold(t.staged.len() as u8, u8::saturating_add);
    let available: f32 = t
        .wells
        .iter()
        .map(|&id| buildings[id].production.oil_tank)
        .sum();
    let space = (energy::STORAGE_LIMIT - grid.oil - grid.in_transit).clamp(0., 48.);
    let oil = available.min(space);
    if waiting == 0 && oil < 3. {
        t.wait = 0.;
        return 0;
    }
    t.wait += dt;
    if waiting < capacity && t.wait < WAIT {
        return waiting;
    }
    let mut room = capacity;
    for &id in &t.wells {
        let well = &mut buildings[id];
        if !ready(well)
            || well.kind != WELL
            || well.hp < building_health(WELL) * energy::LEAK_THRESHOLD
        {
            continue;
        }
        let load = well.production.oil_tank.min((oil - t.oil).max(0.));
        t.oil += load;
        well.production.oil_tank -= load;
    }
    if waiting == 0 && t.oil == 0. {
        return 0;
    }
    grid.in_transit += t.oil;
    t.oil_fired = oil_fired;
    if oil_fired {
        grid.fuel(energy::ENGINE_FUEL);
    }
    // Leave space for the yards when trucks are busy. Empty each producer
    // in rotating order, so a full train never favors the oldest mine.
    room -= t.staged.len() as u8;
    t.loads.extend(t.staged.drain(..).map(|cargo| (cargo, 1)));
    let start = t.next_yard;
    for offset in 0..buildings.len() {
        let id = (start + offset) % buildings.len();
        let b = &mut buildings[id];
        if !ready(b) || b.production.station != Some(t.source) || b.production.stored == 0 {
            continue;
        }
        while room > 0 && b.production.stored > 0 {
            let cargo = b.production.pickup(room);
            room -= cargo.1;
            t.loads.push(cargo);
        }
        t.next_yard = (id + 1) % buildings.len();
        if room == 0 {
            break;
        }
    }
    t.wait = 0.;
    *coal -= fuel;
    0
}

pub fn advance(s: &mut Simulation, dt: f32) {
    operate(&mut local(s), dt);
}
pub(crate) fn operate(s: &mut Network, dt: f32) {
    s.rail.output.clear();
    s.rail.tankers.clear();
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
            deliver(s.stock, s.buildings, t, s.energy);
            false
        });
    }
    s.rail.scan -= dt;
    if s.rail.scan <= 0. {
        find_lines(s);
        s.rail.scan = 0.5;
    }
    // Per site: status, load count, seconds to dispatch, total delivered.
    s.rail.report.clear();
    for b in s.buildings.iter() {
        let p = &b.production;
        s.rail.report.extend_from_slice(&[
            if b.kind == WELL && p.station.is_some() {
                19.
            } else if p.station.is_some() {
                14.
            } else {
                p.signal as f32
            },
            if b.kind == WELL { p.oil_tank } else { 0. },
            if b.kind == WELL {
                p.station.map_or(-1., |i| i as f32)
            } else {
                0.
            },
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
    s.energy.in_transit = s
        .rail
        .transfers
        .iter()
        .map(|(t, _)| t.oil)
        .chain(s.rail.trains.iter().map(|t| t.oil))
        .fold(0., |total, oil| total + oil);
    let capacity = train_capacity(s);
    let speed_per_crew = if s.age >= 6 {
        (5. + 4. * s.energy.traction()) * if s.energy.express() { 1.2 } else { 1. }
    } else {
        7.
    };
    for t in &mut s.rail.trains {
        let staff = s.buildings[t.source]
            .production
            .staff
            .min(s.buildings[t.sink].production.staff);
        let end = (t.path.len() - 1) as f32 * 4.;
        let waiting = if !t.returning && !t.loaded() && staff > 0 {
            dispatch(
                t,
                s.buildings,
                &mut s.stock[COAL],
                s.energy,
                s.age < 6,
                capacity,
                dt,
            )
        } else {
            0
        };
        let speed = staff as f32
            * if s.age == 5 && t.oil_fired {
                9.5
            } else {
                speed_per_crew
            };
        if t.returning {
            t.distance = (t.distance - dt * speed).max(0.);
            if t.distance == 0. {
                t.returning = false;
            }
        } else if t.loaded() {
            t.distance = (t.distance + dt * speed).min(end);
            if t.distance >= end {
                s.energy.in_transit = (s.energy.in_transit - t.oil).max(0.);
                deliver(s.stock, s.buildings, t, s.energy);
                t.returning = true;
            }
        }
        let count: u8 = t.loads.iter().map(|l| l.1).sum();
        let state = if t.returning {
            12.
        } else if t.loaded() {
            11.
        } else if waiting > 0 || t.wait > 0. {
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
        // A connected well adds a third car. Short tracks share a
        // wagon with the standard freight instead of clipping the depot.
        let tanker = (!t.wells.is_empty() || t.oil > 0.) && end >= 8.;
        let length = if tanker { 7. } else { 3.5 };
        let back = t.distance / end * (end - length);
        let (front, rear) = if t.returning {
            (back, back + 3.5)
        } else {
            (back + length, back + length - 3.5)
        };
        let tank = pose(&t.path, if t.returning { back + length } else { back });
        s.rail.tankers.extend_from_slice(&[
            t.source as f32,
            t.oil,
            t.oil_fired as u8 as f32,
            tanker as u8 as f32,
            tank[0],
            tank[1],
            tank[2],
        ]);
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
pub extern "C" fn rail_tankers_ptr() -> *const f32 {
    SIM.with(|s| s.borrow().as_ref().unwrap().rail.tankers.as_ptr())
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
