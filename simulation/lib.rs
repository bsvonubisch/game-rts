use std::cell::RefCell;
mod energy;
mod fortifications;
mod layout;
mod navigation;
mod rail;
mod freight;
use navigation::*;
mod ages;
use ages::*;
mod economy;
use economy::*;
mod training;
use training::*;
mod airfield;
mod combat;
mod roster;
use roster::*;
mod academy;
mod rally;
mod recovery;
mod relocation;
mod repairs;
mod specialists;
mod towers;
mod traffic;
mod transport;
mod unit_orders;
mod vision;
mod work_sites;
mod workers;
mod workplaces;
use combat::*;
const GRID: usize = 176;
const HALF_MAP: f32 = GRID as f32;
const EDGE: f32 = HALF_MAP - 1.;
const BUILD_LIMIT: f32 = HALF_MAP - 2.;
const CELLS: usize = GRID * GRID;
const MAX_UNITS: usize = 512;
const MAX_BUILDINGS: usize = 256;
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
    hidden: bool,
    move_order: Option<unit_orders::MoveOrder>,
    cooldown: f32,
    grace: f32,
    repath: f32,
    fighting: bool,
    target: i32,
    // The target being approached can differ from the last shot's victim.
    pursuit: Option<(usize, f32)>,
    last_enemy: i32,
    flight: airfield::Flight,
    shot: u32,
    garrison: Option<(usize, usize)>,
    // Locked in a tower or seated in a vehicle. Only one host can reserve a unit.
    garrisoned: bool,
    carrier: Option<usize>,
    unload: bool,
    suppress_auto_repair: bool,
    repair_post: Option<(f32, f32)>,
    after_construction: Option<Job>,
    route_cursor: usize,
    route_distance: f32,
    route_wait: f32,
    assignment: Option<usize>,
    wait_load: f32,
}
#[derive(Clone, Copy)]
struct Approach {
    via: (f32, f32),
    exit: (f32, f32),
}

struct Simulation {
    duel: bool,
    shared_bridges: Vec<(usize, usize)>,
    hits: Vec<(usize, f32)>,
    rival_start: (f32, f32),
    fronts: Vec<Approach>,
    navy: naval::Navy,
    rail: rail::Railway,
    freight: freight::Service,
    energy: energy::Grid,
    vision: vision::Vision,
    terrain: [bool; CELLS],
    water: Vec<bool>,
    blocked: Navigation,
    terrain_bridges: Vec<BridgePassage>,
    fords: Vec<(f32, f32)>,
    units: Vec<Unit>,
    output: Vec<f32>,
    resources: Vec<Resource>,
    buildings: Vec<Building>,
    stock: [f32; STOCK_COUNT],
    battle: Battle,
    age: u32,
    hall_completed: bool,
    research_hall: Option<usize>,
    research_time: f32,
    academy: academy::Academy,
    details: Vec<f32>,
    resource_output: Vec<f32>,
    growth_output: Vec<f32>,
    workplaces: Vec<f32>,
    building_output: Vec<f32>,
    rotation_output: Vec<f32>,
    building_flags: Vec<u8>,
    training_output: Vec<f32>,
    training_ids: Vec<u32>,
    next_recruit_id: u32,
    rally_output: Vec<f32>,
    tended: [bool; MAX_UNITS],
    healing_output: Vec<u8>,
    route_output: Vec<f32>,
    tower_output: Vec<f32>,
    garrison_output: Vec<f32>,
    transport_output: Vec<i32>,
    repair_scan: f32,
}
thread_local! { static SIM: RefCell<Option<Box<Simulation>>> = const { RefCell::new(None) }; }
#[no_mangle]
pub extern "C" fn init() {
    SIM.with(|store| {
        *store.borrow_mut() = Some(Box::new(Simulation {
            duel: false,
            shared_bridges: Vec::new(),
            hits: Vec::new(),
            // Legacy seed-zero valley. New island matches set both start positions.
            rival_start: (116., 12.),
            fronts: Vec::new(),
            navy:Default::default(),
            rail: Default::default(),
            freight: Default::default(),
            energy: Default::default(),
            vision: Default::default(),
            terrain: [false; CELLS],
            water: vec![false; CELLS],
            blocked: Navigation::new([false; CELLS]),
            terrain_bridges: Vec::new(),
            fords: Vec::new(),
            units: Vec::new(),
            output: Vec::with_capacity(MAX_UNITS * 4),
            resources: Vec::new(),
            buildings: Vec::new(),
            stock: [0.0; STOCK_COUNT],
            battle: Battle::new(),
            age: 0,
            hall_completed: false,
            research_hall: None,
            research_time: 0.0,
            academy: Default::default(),
            details: Vec::new(),
            resource_output: Vec::new(),
            growth_output: Vec::new(),
            workplaces: Vec::new(),
            building_output: Vec::new(),
            rotation_output: Vec::new(),
            building_flags: Vec::new(),
            training_output: Vec::new(),
            training_ids: Vec::new(),
            next_recruit_id: 1,
            rally_output: Vec::new(),
            tended: [false; MAX_UNITS],
            healing_output: Vec::new(),
            route_output: Vec::new(),
            tower_output: Vec::new(),
            garrison_output: Vec::new(),
            transport_output: Vec::new(),
            repair_scan: 0.0,
        }))
    });
}
#[no_mangle]
pub extern "C" fn set_blocked(x: u32, z: u32, value: u32) {
    if x < GRID as u32 && z < GRID as u32 {
        SIM.with(|store| {
            if let Some(s) = store.borrow_mut().as_mut() {
                s.blocked.tree_only[z as usize * GRID + x as usize] = false;
                s.blocked[z as usize * GRID + x as usize] = value != 0;
                s.terrain[z as usize * GRID + x as usize] = value != 0;
                s.water[z as usize * GRID + x as usize] = value == 1;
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
        hidden: false,
        move_order: None,
        cooldown: 0.0,
        grace: 0.0,
        repath: 0.0,
        fighting: false,
        target: -1,
        pursuit: None,
        last_enemy: -1,
        flight: airfield::Flight {
            lift: 1.,
            ..Default::default()
        },
        shot: 0,
        garrison: None,
        garrisoned: false,
        carrier: None,
        unload: false,
        suppress_auto_repair: false,
        repair_post: None,
        after_construction: None,
        route_cursor: usize::MAX,
        route_distance: f32::MAX,
        route_wait: 0.0,
        assignment: None,
        wait_load: 0.0,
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
    if kind > LAST_UNIT || !x.is_finite() || !z.is_finite() {
        return -1;
    }
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return -1;
        };
        if airfield::full(s, kind) {
            return -8;
        }
        let p = if airborne(kind) {
            if s.age < 6 {
                return -1;
            }
            (x.clamp(-EDGE, EDGE), z.clamp(-EDGE, EDGE))
        } else {
            nearest(&s.blocked, x, z)
        };
        insert_unit(s, make_unit(contemporary(kind, s.age), p.0, p.1, 0.0))
    })
}
#[no_mangle]
pub extern "C" fn move_unit(id: u32, x: f32, z: f32, flags: u32) -> u32 {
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
        // Never queue a withdrawal behind a pursuit path. Once ordered, keep
        // withdrawing through route changes and additional player waypoints.
        let append = flags & unit_orders::APPEND != 0 && !u.fighting;
        let from = if append {
            u.path.last().map(|p| (p.0, p.1)).unwrap_or((u.x, u.z))
        } else {
            (u.x, u.z)
        };
        let path = if airborne(u.kind) {
            Some(unit_orders::flight(x, z))
        } else {
            route(&s.blocked, from, (x, z))
        };
        if let Some(p) = path {
            let withdrawing = !matches!(
                u.kind,
                1 | HEALER | CART | TRACTOR | BUILDER | ENGINEER | DRONE | PLANE | HELICOPTER
            ) && (u.fighting
                || u.target >= 0
                || u.withdrawing()
                || flags & unit_orders::WITHDRAW != 0);
            u.garrison = None;
            u.carrier = None;
            u.unload = false;
            u.assignment = None;
            u.repair_post = None;
            u.suppress_auto_repair = false;
            u.interrupted = None;
            u.after_construction = None;
            u.fighting = false;
            u.target = -1;
            if airborne(u.kind) {
                u.flight.returning = false;
                u.last_enemy = -1;
            }
            u.grace = if u.kind == 1 { 3.0 } else { 0.0 };
            u.job = Job::None;
            u.phase = 1;
            u.move_order = Some(unit_orders::MoveOrder {
                facing: None,
                withdrawing,
            });
            if append {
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
            u.carrier = None;
            u.unload = false;
            u.assignment = None;
            u.repair_post = None;
            u.suppress_auto_repair = true;
            u.interrupted = None;
            u.after_construction = None;
            u.fighting = false;
            u.target = -1;
            if airfield::limited(u.kind) {
                u.flight.returning = false;
                u.flight.idle = 6.;
            }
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
        traffic::recover_routes(s, dt);
        let avoidance = traffic::avoidance(s, dt);
        let hauler_speed = if s
            .buildings
            .iter()
            .any(|b| b.active && b.kind == WAREHOUSE && b.progress >= 1. && b.hp > 0.)
        {
            1.3
        } else {
            1.
        };
        // A move issued immediately after loading waits for reserved seats.
        let mut waiting = [false; MAX_UNITS];
        for u in &s.units {
            if let Some(car) = u.carrier {
                if !u.garrisoned {
                    waiting[car] = true;
                }
            }
        }
        let escorts: Vec<_> = if s.age >= 6 {
            s.units
                .iter()
                .filter(|u| u.kind == CARRIAGE && u.hp > 0. && u.cursor < u.path.len())
                .map(|u| (u.x, u.z))
                .collect()
        } else {
            Vec::new()
        };
        for (id, u) in s.units.iter_mut().enumerate() {
            if u.hp <= 0.0 || u.garrisoned || waiting[id] {
                continue;
            }
            if airfield::limited(u.kind) && (u.flight.lift < 1. || u.flight.motion.occupies()) {
                continue;
            }
            let (ax, az) = avoidance[id];
            if valid_step(&s.blocked, (u.x, u.z), (u.x + ax, u.z + az)) {
                u.x += ax;
                u.z += az;
            }
            let mut travel = (dt
                * march_speed(u.kind, s.age, u.x, u.z, &escorts)
                * s.academy.movement(u.kind)
                * (if hauler(u.kind) { hauler_speed } else { 1. })
                - ax.hypot(az))
            .max(0.0);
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
                if airborne(u.kind) || valid_step(&s.blocked, (u.x, u.z), (nx, nz)) {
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
            traffic::separate_units(s);
            advance_research(s, dt);
            repairs::auto_repair(s, dt);
            energy::advance(s, dt);
            advance_economy(s, dt);
            rail::advance(s, dt);
            freight::advance(s, dt);
            advance_training(s, dt);
            academy::update(s, dt);
            towers::advance_garrisons(s);
            transport::advance(s);
            naval::advance(s, dt);
            advance_combat(s, dt);
            airfield::advance(s, dt);
            specialists::advance(s, dt);
            traffic::face_travel(s, dt);
        }
        if !s.duel || dt == 0. {
            refresh(s, dt);
        }
    });
}
fn refresh(s: &mut Simulation, dt: f32) {
    s.vision.update(&s.units, &s.buildings, s.age);
    naval::snapshot(s);
    s.output.clear();
    for u in &mut s.units {
        if u.hp <= 0.0 || !matches!(u.job, Job::None) {
            u.move_order = None;
        } else if dt > 0.0 && u.path.is_empty() && !u.fighting && u.interrupted.is_none() {
            if let Some(order) = u.move_order.take() {
                if order.withdrawing {
                    // Give a short regrouping window before nearby fights can
                    // pull the unit back. An explicit attack overrides it.
                    u.grace = 2.0;
                }
                if let Some(angle) = order.facing {
                    u.angle = angle;
                }
            }
        }
        s.output.extend_from_slice(&[
            u.x,
            u.z,
            u.angle,
            if u.path.is_empty() && !u.flight.motion.moving() {
                0.0
            } else {
                1.0
            },
        ]);
    }
    snapshot_economy(s);
    workplaces::snapshot(s);
    if !s.duel || dt == 0. {
        snapshot_combat(s);
    }
    towers::snapshot(s);
    transport::snapshot(s);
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
