use std::cell::RefCell;
use std::cmp::Reverse;
use std::collections::BinaryHeap;
mod navigation;
use navigation::*;
mod ages;
use ages::*;
mod economy;
use economy::*;
mod training;
use training::*;
mod combat;
mod rally;
mod repairs;
mod towers;
mod traffic;
mod unit_orders;
mod work_sites;
mod workers;
use combat::*;
const GRID: usize = 56;
const CELLS: usize = GRID * GRID;
const MAX_UNITS: usize = 512;
struct Unit {
    x: f32,
    z: f32,
    angle: f32,
    path: Vec<(f32, f32, bool)>,
    cursor: usize,
    kind: u32,
    job: Job,
    phase: u32,
    carry: f32,
    cargo: usize,
    interrupted: Option<InterruptedOrder>,
    hp: f32,
    recover_in: f32,
    move_order: Option<unit_orders::MoveOrder>,
    cooldown: f32,
    grace: f32,
    repath: f32,
    fighting: bool,
    target: i32,
    last_enemy: i32,
    shot: u32,
    garrison: Option<(usize, usize)>,
    garrisoned: bool,
    suppress_auto_repair: bool,
    after_construction: Option<usize>,
}
struct Simulation {
    terrain: [bool; CELLS],
    blocked: Navigation,
    terrain_bridges: Vec<BridgePassage>,
    units: Vec<Unit>,
    output: Vec<f32>,
    resources: Vec<Resource>,
    buildings: Vec<Building>,
    stock: [f32; 4],
    battle: Battle,
    age: u32,
    research_hall: Option<usize>,
    research_time: f32,
    details: Vec<f32>,
    resource_output: Vec<f32>,
    growth_output: Vec<f32>,
    building_output: Vec<f32>,
    rotation_output: Vec<f32>,
    building_flags: Vec<u8>,
    training_output: Vec<f32>,
    training_ids: Vec<u32>,
    next_recruit_id: u32,
    rally_output: Vec<f32>,
    healing_output: Vec<u8>,
    route_output: Vec<f32>,
    tower_output: Vec<f32>,
    garrison_output: Vec<f32>,
    repair_scan: f32,
}
thread_local! { static SIM: RefCell<Option<Simulation>> = const { RefCell::new(None) }; }
fn cell(x: f32, z: f32) -> usize {
    let gx = ((x + 56.0) / 2.0).floor().clamp(0.0, 55.0) as usize;
    let gz = ((z + 56.0) / 2.0).floor().clamp(0.0, 55.0) as usize;
    gz * GRID + gx
}
fn center(i: usize) -> (f32, f32) {
    (
        (i % GRID) as f32 * 2.0 - 55.0,
        (i / GRID) as f32 * 2.0 - 55.0,
    )
}
fn free(grid: &Navigation, x: f32, z: f32) -> bool {
    x > -55.0 && x < 55.0 && z > -55.0 && z < 55.0 && !grid[cell(x, z)] && grid.off_rails(x, z)
}
fn nearest(grid: &Navigation, x: f32, z: f32) -> (f32, f32) {
    let x = x.clamp(-53.0, 53.0);
    let z = z.clamp(-53.0, 53.0);
    if free(grid, x, z) {
        return (x, z);
    }
    let mut best = (0.0, 0.0);
    let mut dist = f32::MAX;
    for i in 0..CELLS {
        if !grid[i] && grid.off_rails(center(i).0, center(i).1) {
            let p = center(i);
            let d = (p.0 - x).powi(2) + (p.1 - z).powi(2);
            if d < dist {
                dist = d;
                best = p;
            }
        }
    }
    best
}
fn heuristic(a: usize, b: usize) -> u32 {
    let dx = (a % GRID).abs_diff(b % GRID) as u32;
    let dz = (a / GRID).abs_diff(b / GRID) as u32;
    // At most a 15% road discount: prefer a road only for a modest detour.
    85 * dx.max(dz) + 34 * dx.min(dz)
}
fn clear_segment(grid: &Navigation, from: (f32, f32), to: (f32, f32)) -> bool {
    if !grid.rails_clear(from, to) {
        return false;
    }
    let dx = to.0 - from.0;
    let dz = to.1 - from.1;
    let steps = ((dx * dx + dz * dz).sqrt() / 0.2).ceil() as usize;
    for i in 1..=steps {
        let t = i as f32 / steps as f32;
        if !free(grid, from.0 + dx * t, from.1 + dz * t) {
            return false;
        }
    }
    true
}
fn route(grid: &Navigation, from: (f32, f32), to: (f32, f32)) -> Option<Vec<(f32, f32, bool)>> {
    let goal = nearest(grid, to.0, to.1);
    let start = anchor(grid, from);
    let end = anchor(grid, goal);
    if start == end && clear_segment(grid, from, goal) {
        return Some(vec![(goal.0, goal.1, true)]);
    }
    let mut costs = [u32::MAX; CELLS];
    let mut parents = [usize::MAX; CELLS];
    let mut open = BinaryHeap::new();
    costs[start] = 0;
    open.push(Reverse((heuristic(start, end), start)));
    while let Some(Reverse((score, at))) = open.pop() {
        if score > costs[at] + heuristic(at, end) {
            continue;
        }
        if at == end {
            let mut path = vec![(goal.0, goal.1, true)];
            let mut p = end;
            while p != start {
                let c = center(p);
                path.push((c.0, c.1, false));
                p = parents[p];
            }
            path.reverse();
            if let Some(first) = path.first() {
                if !clear_segment(grid, from, (first.0, first.1)) {
                    let p = center(start);
                    path.insert(0, (p.0, p.1, false));
                }
            }
            return Some(path);
        }
        let ax = (at % GRID) as i32;
        let az = (at / GRID) as i32;
        for dz in -1i32..=1 {
            for dx in -1i32..=1 {
                if dx == 0 && dz == 0 {
                    continue;
                }
                let nx = ax + dx;
                let nz = az + dz;
                if nx < 0 || nz < 0 || nx >= GRID as i32 || nz >= GRID as i32 {
                    continue;
                }
                let next = nz as usize * GRID + nx as usize;
                if grid[next]
                    || !grid.off_rails(center(next).0, center(next).1)
                    || !grid.rails_clear(
                        if at == start && start == cell(from.0, from.1) {
                            from
                        } else {
                            center(at)
                        },
                        center(next),
                    )
                {
                    continue;
                }
                if dx != 0
                    && dz != 0
                    && (grid[az as usize * GRID + nx as usize]
                        || grid[nz as usize * GRID + ax as usize])
                {
                    continue;
                }
                let base = if dx != 0 && dz != 0 { 140 } else { 100 };
                let preference = (grid.roads[at] as u32 + grid.roads[next] as u32) / 2;
                let g = costs[at] + base - base * 15 * preference / (100 * 255);
                if g < costs[next] {
                    costs[next] = g;
                    parents[next] = at;
                    open.push(Reverse((g + heuristic(next, end), next)));
                }
            }
        }
    }
    None
}
#[no_mangle]
pub extern "C" fn init() {
    SIM.with(|store| {
        *store.borrow_mut() = Some(Simulation {
            terrain: [false; CELLS],
            blocked: Navigation::new([false; CELLS]),
            terrain_bridges: Vec::new(),
            units: Vec::new(),
            output: Vec::with_capacity(MAX_UNITS * 4),
            resources: Vec::new(),
            buildings: Vec::new(),
            stock: [0.0; 4],
            battle: Battle::new(),
            age: 0,
            research_hall: None,
            research_time: 0.0,
            details: Vec::new(),
            resource_output: Vec::new(),
            growth_output: Vec::new(),
            building_output: Vec::new(),
            rotation_output: Vec::new(),
            building_flags: Vec::new(),
            training_output: Vec::new(),
            training_ids: Vec::new(),
            next_recruit_id: 1,
            rally_output: Vec::new(),
            healing_output: Vec::new(),
            route_output: Vec::new(),
            tower_output: Vec::new(),
            garrison_output: Vec::new(),
            repair_scan: 0.0,
        })
    });
}
#[no_mangle]
pub extern "C" fn set_blocked(x: u32, z: u32, value: u32) {
    if x < GRID as u32 && z < GRID as u32 {
        SIM.with(|store| {
            if let Some(s) = store.borrow_mut().as_mut() {
                s.blocked[z as usize * GRID + x as usize] = value != 0;
                s.terrain[z as usize * GRID + x as usize] = value != 0;
            }
        });
    }
}
fn make_unit(kind: u32, x: f32, z: f32, angle: f32) -> Unit {
    Unit {
        x,
        z,
        angle,
        path: Vec::new(),
        cursor: 0,
        kind,
        job: Job::None,
        phase: 0,
        carry: 0.0,
        cargo: 0,
        interrupted: None,
        hp: max_health(kind),
        recover_in: 0.0,
        move_order: None,
        cooldown: 0.0,
        grace: 0.0,
        repath: 0.0,
        fighting: false,
        target: -1,
        last_enemy: -1,
        shot: 0,
        garrison: None,
        garrisoned: false,
        suppress_auto_repair: false,
        after_construction: None,
    }
}
fn insert_unit(s: &mut Simulation, u: Unit) -> i32 {
    if let Some(i) = s.units.iter().position(|u| u.hp <= 0.0) {
        s.units[i] = u;
        return i as i32;
    }
    if s.units.len() >= MAX_UNITS {
        return -1;
    }
    s.units.push(u);
    (s.units.len() - 1) as i32
}
#[no_mangle]
pub extern "C" fn spawn(x: f32, z: f32) -> i32 {
    spawn_kind(0, x, z)
}
#[no_mangle]
pub extern "C" fn spawn_kind(kind: u32, x: f32, z: f32) -> i32 {
    if kind > 3 || !x.is_finite() || !z.is_finite() {
        return -1;
    }
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return -1;
        };
        let p = nearest(&s.blocked, x, z);
        insert_unit(s, make_unit(kind, p.0, p.1, 0.0))
    })
}
#[no_mangle]
pub extern "C" fn move_unit(id: u32, x: f32, z: f32, append: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        if !x.is_finite() || !z.is_finite() {
            return 0;
        }
        let Some(u) = s.units.get_mut(id as usize) else {
            return 0;
        };
        if u.hp <= 0.0 || u.garrisoned {
            return 0;
        }
        let from = if append != 0 {
            u.path.last().map(|p| (p.0, p.1)).unwrap_or((u.x, u.z))
        } else {
            (u.x, u.z)
        };
        if let Some(p) = route(&s.blocked, from, (x, z)) {
            u.garrison = None;
            u.suppress_auto_repair = false;
            u.interrupted = None;
            u.after_construction = None;
            u.fighting = false;
            u.target = -1;
            u.grace = 3.0;
            u.job = Job::None;
            u.phase = 1;
            u.move_order = Some(unit_orders::MoveOrder { facing: None });
            if append != 0 {
                u.path.extend(p);
            } else {
                u.path = p;
                u.cursor = 0;
            }
            1
        } else {
            0
        }
    })
}
#[no_mangle]
pub extern "C" fn stop_unit(id: u32) {
    SIM.with(|store| {
        if let Some(u) = store
            .borrow_mut()
            .as_mut()
            .and_then(|s| s.units.get_mut(id as usize))
        {
            if u.garrisoned {
                return;
            }
            u.garrison = None;
            u.suppress_auto_repair = true;
            u.interrupted = None;
            u.after_construction = None;
            u.fighting = false;
            u.target = -1;
            u.grace = 3.0;
            u.path.clear();
            u.cursor = 0;
            u.job = Job::None;
            u.phase = 0;
            u.move_order = None;
        }
    });
}
#[no_mangle]
pub extern "C" fn step(dt: f32) {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return;
        };
        let dt = if dt.is_finite() {
            dt.clamp(0.0, 0.1)
        } else {
            0.0
        };
        let avoidance = traffic::avoidance(s, dt);
        for (id, u) in s.units.iter_mut().enumerate() {
            if u.hp <= 0.0 || u.garrisoned {
                continue;
            }
            let (ax, az) = avoidance[id];
            if valid_step(&s.blocked, (u.x, u.z), (u.x + ax, u.z + az)) {
                u.x += ax;
                u.z += az;
            }
            let mut travel = (dt * if u.kind == 2 { 8.0 } else { 5.2 } - ax.hypot(az)).max(0.0);
            while travel > 0.0 && u.cursor < u.path.len() {
                let p = u.path[u.cursor];
                let dx = p.0 - u.x;
                let dz = p.1 - u.z;
                let d = (dx * dx + dz * dz).sqrt();
                let can_skip = !p.2
                    && u.path.get(u.cursor + 1).is_some_and(|next| {
                        clear_segment(&s.blocked, (u.x, u.z), (next.0, next.1))
                    });
                let tolerance = if can_skip { 0.82 } else { 0.06 };
                if d < tolerance {
                    u.cursor += 1;
                    continue;
                }
                u.angle = dx.atan2(dz);
                let m = travel.min(d);
                let nx = u.x + dx / d * m;
                let nz = u.z + dz / d * m;
                if valid_step(&s.blocked, (u.x, u.z), (nx, nz)) {
                    u.x = nx;
                    u.z = nz;
                } else {
                    break;
                }
                travel -= m;
                if m >= d {
                    u.cursor += 1;
                }
            }
            if u.cursor >= u.path.len() {
                u.path.clear();
                u.cursor = 0;
            }
        }
        if dt > 0.0 {
            for i in 0..s.units.len() {
                for j in i + 1..s.units.len() {
                    let (a, b) = s.units.split_at_mut(j);
                    let u = &mut a[i];
                    let v = &mut b[0];
                    if u.hp <= 0.0 || v.hp <= 0.0 || u.garrisoned || v.garrisoned {
                        continue;
                    }
                    let mut dx = u.x - v.x;
                    let dz = u.z - v.z;
                    let mut d = (dx * dx + dz * dz).sqrt();
                    let separation = traffic::spacing(u.kind, v.kind);
                    if d < separation {
                        if d < 0.001 {
                            dx = 0.01;
                            d = 0.01;
                        }
                        let push = (separation - d) * 0.45;
                        let px = dx / d * push;
                        let pz = dz / d * push;
                        if valid_step(&s.blocked, (u.x, u.z), (u.x + px, u.z + pz)) {
                            u.x += px;
                            u.z += pz;
                        }
                        if valid_step(&s.blocked, (v.x, v.z), (v.x - px, v.z - pz)) {
                            v.x -= px;
                            v.z -= pz;
                        }
                    }
                }
            }
        }
        if dt > 0.0 {
            advance_research(s, dt);
            repairs::auto_repair(s, dt);
            advance_economy(s, dt);
            advance_training(s, dt);
            towers::advance_garrisons(s);
            advance_combat(s, dt);
        }
        s.output.clear();
        for u in &mut s.units {
            if u.hp <= 0.0 || !matches!(u.job, Job::None) {
                u.move_order = None;
            } else if dt > 0.0 && u.path.is_empty() && !u.fighting && u.interrupted.is_none() {
                if let Some(order) = u.move_order.take() {
                    if let Some(angle) = order.facing {
                        u.angle = angle;
                    }
                }
            }
            s.output.extend_from_slice(&[
                u.x,
                u.z,
                u.angle,
                if u.path.is_empty() { 0.0 } else { 1.0 },
            ]);
        }
        snapshot_economy(s);
        snapshot_combat(s);
        towers::snapshot(s);
    });
}
// The worker copies this snapshot before making another mutating WASM call.
#[no_mangle]
pub extern "C" fn state_ptr() -> *const f32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn unit_count() -> u32 {
    SIM.with(|store| store.borrow().as_ref().map_or(0, |s| s.units.len() as u32))
}
