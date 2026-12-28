use super::*;
#[path = "air.rs"]
mod air;
#[path = "defense.rs"]
mod defense;
#[path = "duel.rs"]
mod duel;
#[path = "naval.rs"]
pub(crate) mod naval;
#[path = "factions.rs"]
mod factions;
#[path = "targeting.rs"]
mod targeting;
pub(crate) use defense::Watch;
impl Raider {
    pub(crate) fn airborne(&self) -> bool {
        self.kind == air::RIVAL_DRONE
            || self.human_flight.is_some_and(|r| r[2] > 0.)
            || self
                .flight
                .as_ref()
                .is_some_and(|f| f.pilot.flight.lift > 0.)
    }
}
#[path = "settlement.rs"]
pub(crate) mod settlement;
use settlement::{Task, Town};
const MOTOR: u32 = 9;
pub(crate) fn enemy_structure(kind: u32) -> bool {
    matches!(kind, OUTPOST | settlement::HOUSE..=settlement::AIR_GUARD | settlement::INFIRMARY..=settlement::LAST_SITE)
}

pub struct Raider {
    human_motion: bool,
    human_mine_level: Option<usize>,
    human_flight: Option<[f32; 4]>,
    flight: Option<Box<settlement::aviation::Sortie>>,
    task: Task,
    pub(crate) owner: usize,
    off_turn: f32,
    objective: usize,
    pub kind: u32,
    target_unit: i32,
    target_building: i32,
    pub x: f32,
    pub z: f32,
    pub angle: f32,
    pub hp: f32,
    pub(crate) path: Vec<(f32, f32, bool)>,
    cursor: usize,
    cooldown: f32,
    repath: f32,
    alternate: Option<(bool, usize)>,
    flanking: bool,
    hit: u32,
    attacking: bool,
    raiding_building: bool,
    recover_in: f32,
    hidden: bool,
}
pub struct Battle {
    town: Town,
    others: Vec<factions::Rival>,
    pub(crate) active: usize,
    sides: Vec<u8>,
    hits: [[u32; 4]; 4],
    pub enemies: Vec<Raider>,
    reserved: Vec<(f32, f32)>,
    pub enabled: bool,
    pub timer: f32,
    pub seed: u32,
    pub alert: f32,
    pub x: f32,
    pub z: f32,
    pub lost_store: Option<(f32, f32)>,
    pub worker_lost: bool,
    pub kills: u32,
    pub wave: u32,
    pub units_out: Vec<f32>,
    pub enemies_out: Vec<f32>,
    pub enemy_info: Vec<f32>,
    pub buildings_out: Vec<f32>,
    air: air::Air,
    distress: Vec<(f32, f32)>,
    pub state_out: [f32; 21],
}
impl Battle {
    pub fn new() -> Self {
        Self {
            town: Town::default(),
            others: Vec::new(),
            active: 0,
            sides: Vec::new(),
            hits: [[0; 4]; 4],
            enemies: Vec::new(),
            reserved: Vec::new(),
            enabled: false,
            timer: 120.0,
            seed: 713,
            alert: 0.0,
            x: 0.0,
            z: 0.0,
            lost_store: None,
            worker_lost: false,
            kills: 0,
            wave: 0,
            units_out: Vec::new(),
            enemies_out: Vec::new(),
            enemy_info: Vec::new(),
            buildings_out: Vec::new(),
            air: Default::default(),
            distress: Vec::new(),
            state_out: [0.0; 21],
        }
    }
}
pub fn max_health(kind: u32) -> f32 {
    match kind {
        1 => 60.0,
        2 => 150.0,
        3 => 70.0,
        SPEAR => 120.,
        HEALER => 65.,
        CART => 110.,
        RAM => 240.,
        KNIGHT => 230.,
        TREBUCHET => 150.,
        ENGINEER => 90.,
        RESEARCHER | DRONE => 65.,
        PLANE => 135.,
        HELICOPTER => 165.,
        CANNON => 165.,
        TRACTOR => 155.,
        BUILDER => 165.,
        CARRIAGE => 275.,
        SCOUT => 115.,
        HEAVY => 195.,
        RPG => 85.,
        FLAK_TEAM => 80.,
        _ => 100.0,
    }
}
pub(crate) fn sniper(kind: u32, age: u32) -> bool {
    kind == SPEAR && age >= 6
}
fn infantry(kind: u32) -> bool {
    matches!(kind, 0 | 3 | SPEAR | RPG | FLAK_TEAM)
}
fn eligible_position(kind: u32, age: u32, enemy: &Raider) -> bool {
    if enemy.airborne() {
        return can_hit_air(kind, age);
    }
    !enemy.on_tower() || matches!(kind, 3 | CARRIAGE) || sniper(kind, age)
}
fn spotted(scouts: &[(f32, f32)], x: f32, z: f32) -> bool {
    scouts
        .iter()
        .any(|&(sx, sz)| (sx - x).powi(2) + (sz - z).powi(2) <= 18. * 18.)
}
fn sniper_target(s: &Simulation, u: &Unit, e: &Raider) -> bool {
    if u.garrison.is_some() && !u.garrisoned
        || !u.path.is_empty()
        || e.hp <= 0.
        || e.hidden
        || enemy_structure(e.kind)
        || !matches!(e.kind, 0 | 1 | 3)
    {
        return false;
    }
    let reach = attack_range(u.kind, s.age) + if u.on_tower() { 4. } else { 0. };
    (u.x - e.x).hypot(u.z - e.z) <= reach
        && (u.on_tower() || clear_approach(&s.blocked, (u.x, u.z), e))
}
pub fn attack_range(kind: u32, age: u32) -> f32 {
    if sniper(kind, age) {
        return 26.;
    }
    if kind == FLAK_TEAM {
        return 16.;
    }
    if kind == RPG {
        14.
    } else if kind == HEAVY && age >= 6 {
        15.
    } else if kind == HEAVY {
        26.
    } else if kind == CARRIAGE {
        9.
    } else if kind == CANNON {
        23.
    } else if kind == TREBUCHET {
        21.
    } else if kind == SPEAR && age >= 3 {
        2.35
    } else if kind == 3 {
        if age >= 5 {
            17.
        } else if age >= 4 {
            16.
        } else if age > 0 {
            14.0
        } else {
            12.0
        }
    } else {
        1.65
    }
}
pub fn building_health(kind: u32) -> f32 {
    match kind {
        0 => 240.0,
        4 => 600.0,
        5 => 500.0,
        WALL => 320.,
        GATE => 450.,
        WORKSHOP => 500.,
        KEEP => 1000.,
        SAWMILL => 420.,
        ACADEMY => 550.,
        TRADING_POST | POWDER_MILL | SMELTER => 440.,
        FLAG | GARDEN => 60.,
        STATUE | FOUNTAIN | TORCHBEARER => 150.,
        _ => 400.0,
    }
}
pub fn living(s: &Simulation) -> usize {
    s.units.iter().filter(|u| u.hp > 0.0).count()
}
fn alert(s: &mut Simulation, x: f32, z: f32) {
    s.battle.alert = 2.0;
    s.battle.x = x;
    s.battle.z = z;
}
fn attack_period(kind: u32, age: u32, previous_shots: u32) -> f32 {
    if sniper(kind, age) {
        return 3.2;
    }
    if kind == FLAK_TEAM {
        return 1.8;
    }
    if kind == RPG {
        2.8
    } else if kind == HEAVY && age >= 6 {
        1.8
    } else if matches!(kind, CANNON | HEAVY) {
        3.0
    } else if kind == TREBUCHET {
        3.8
    } else if kind == 3 && age >= 6 {
        // Three hits share the previous volley damage and recovery time.
        if previous_shots % 3 == 2 {
            1.4
        } else {
            0.1
        }
    } else if kind == 3 {
        if age > 0 {
            1.6
        } else {
            1.25
        }
    } else {
        1.0
    }
}

fn armored(role: u32) -> bool {
    matches!(
        role,
        RAM | TREBUCHET | CANNON | CARRIAGE | HEAVY | SCOUT | TRACTOR | BUILDER | CART
    )
}
fn rpg_bonus(e: &Raider, age: u32) -> bool {
    enemy_structure(e.kind) || armored(settlement::roster(e.kind, age))
}
fn can_hit_air(kind: u32, age: u32) -> bool {
    kind == FLAK_TEAM || age >= 5 && matches!(kind, 3 | CARRIAGE)
}

// Both seats and every rival use the same per-hit table. Siege engines
// have a separate targeting rule. A structure never aliases a unit ID.
const SITE: u32 = u32::MAX;
fn attack_damage(kind: u32, age: u32, target: u32, academy: &academy::Academy) -> f32 {
    let site = target == SITE;
    let mounted = matches!(target, 2 | KNIGHT);
    let vehicle = armored(target);
    let gun = if age >= 6 {
        12.
    } else if age >= 5 {
        36.
    } else if age >= 4 {
        30.
    } else if age > 0 {
        22.
    } else {
        14.
    };
    let impact: f32 = match kind {
        1 => 4.,
        0 if target == 3 => 18.,
        2 | KNIGHT if target == SPEAR && age < 6 => {
            if kind == 2 {
                10.
            } else {
                16.
            }
        }
        2 | KNIGHT if target == 3 => {
            if kind == 2 {
                26.
            } else {
                36.
            }
        }
        2 => 18.,
        KNIGHT => 27.,
        RAM => 70.,
        TREBUCHET => 110.,
        CANNON => 145.,
        HEAVY if age >= 6 => {
            if site || vehicle {
                78.
            } else {
                42.
            }
        }
        HEAVY => 205.,
        SCOUT => {
            if site || vehicle {
                6.
            } else {
                13.
            }
        }
        CARRIAGE => {
            if site || vehicle {
                14.
            } else if airborne(target) {
                12.
            } else {
                37.
            }
        }
        FLAK_TEAM => {
            if airborne(target) {
                44.
            } else if site || vehicle {
                3.
            } else {
                8.
            }
        }
        RPG => {
            if site || vehicle {
                105.
            } else {
                16.
            }
        }
        3 if site => gun * 0.35,
        3 if airborne(target) => gun * 0.5,
        3 if vehicle || (age < 4 && mounted) => gun * 0.55,
        3 if target == SPEAR && age < 5 => gun * 1.35,
        3 => gun,
        SPEAR if age >= 6 => {
            if infantry(target) || target == 1 {
                72.
            } else {
                0.
            }
        }
        SPEAR if age >= 5 => {
            if mounted || target == SCOUT {
                51.
            } else {
                22.
            }
        }
        SPEAR if mounted => {
            if age >= 3 {
                48.
            } else {
                34.
            }
        }
        SPEAR if age >= 3 => 16.,
        SPEAR => 11.,
        _ => 12.,
    };
    let multiplier = match kind {
        SPEAR if age < 5 && mounted && academy.knows(academy::BRACING) => 1.25,
        RAM | TREBUCHET if site && academy.knows(academy::BREACH) => 1.2,
        3 if age == 3 && mounted && academy.knows(academy::BODKIN) => 1.5,
        3 if age >= 4 && (mounted || target == SCOUT) && academy.knows(academy::VOLLEY) => 1.25,
        CANNON | HEAVY if site && academy.knows(academy::SHELLS) => 1.15,
        _ => 1.,
    };
    (impact * multiplier).round()
}

fn enemy_hp(kind: u32, task: Task, age: u32) -> f32 {
    if kind == air::RIVAL_DRONE {
        return max_health(DRONE);
    }
    if task == Task::Practice {
        // Fixed targets for developer scenarios, independent of the rival's army.
        return match kind {
            2 => 135.,
            RAM => 190.,
            _ => 110.,
        };
    }
    if enemy_structure(kind) {
        if task == Task::Marker {
            420.
        } else {
            building_health(settlement::building_kind(kind))
        }
    } else {
        max_health(settlement::roster(kind, age))
    }
}
// Only real settlement buildings belong inside the rival's planned walls.
// A practice outpost belongs near the requested location on the battlefield.
fn outpost_site(
    s: &Simulation,
    kind: u32,
    x: f32,
    z: f32,
    within_town: bool,
) -> Option<(f32, f32)> {
    let role = settlement::building_kind(kind);
    let h = footprint_size(role);
    let origin = ((x / 2.).round() * 2., (z / 2.).round() * 2.);
    // Prefer open land. A full town can clear timber inside its walls just like a player.
    // In the outer district, clear trees on the reserved plot before
    // displacing a workplace into the path of a later building.
    let district =
        within_town && !s.battle.town.custom_perimeter && z < s.battle.town.origin.1 - 62.;
    let reserved =
        district || within_town && s.battle.town.expanded && z > s.battle.town.origin.1 + 34.;
    for clear in [false, true] {
        if reserved && !clear {
            continue;
        }
        for r in 0i32..=if district { 10 } else { 22 } {
            for dx in -r..=r {
                for dz in -r..=r {
                    if dx.abs().max(dz.abs()) != r {
                        continue;
                    }
                    let (x, z) = (origin.0 + 2. * dx as f32, origin.1 + 2. * dz as f32);
                    if district
                        && ((s.battle.town.origin.1 - 62. - z) / 40.).floor()
                            != ((s.battle.town.origin.1 - 62. - origin.1) / 40.).floor()
                    {
                        continue;
                    }
                    if (!within_town || settlement::forts::clear_of_line(s, x, z, h))
                        && site_geometry(s, role, x, z, 0.)
                        && (clear
                            || !s.resources.iter().any(|r| {
                                r.kind == 0
                                    && r.remaining > 0.001
                                    && inside(r.x, r.z, x, z, 0., ground_size(role).padded(1.45))
                            }))
                        && !s.units.iter().any(|u| site_contains(u, x, z, 0., h))
                        && !s.battle.enemies.iter().any(|e| {
                            e.present()
                                && inside(
                                    e.x,
                                    e.z,
                                    x,
                                    z,
                                    0.,
                                    if enemy_structure(e.kind) {
                                        let other = settlement::plot_size(e.kind);
                                        SiteSize {
                                            w: h.w + other.w + 0.1,
                                            h: h.h + other.h + 0.1,
                                        }
                                    } else {
                                        h.padded(0.5)
                                    },
                                )
                        })
                    {
                        return Some((x, z));
                    }
                }
            }
        }
    }
    None
}

fn spawn_raider(s: &mut Simulation, kind: u32, x: f32, z: f32) -> i32 {
    let p = if kind == OUTPOST {
        let Some(p) = outpost_site(s, kind, x, z, false) else {
            return -1;
        };
        clear_trees(s, settlement::building_kind(kind), p.0, p.1, 0., 0);
        p
    } else {
        nearest(&s.blocked, x, z)
    };
    let id = insert_enemy(
        s,
        kind,
        p,
        if kind == OUTPOST {
            Task::Marker
        } else {
            Task::Practice
        },
    );
    if kind == OUTPOST {
        rebuild_navigation(s);
        reroute_units(s);
    }
    id as i32
}
fn new_enemy(s: &Simulation, kind: u32, p: (f32, f32), task: Task) -> Raider {
    Raider {
        human_motion: false,
        human_mine_level: None,
        human_flight: None,
        flight: None,
        owner: s.battle.active,
        off_turn: 0.,
        objective: 0,
        task,
        kind,
        target_unit: -1,
        target_building: -1,
        x: p.0,
        z: p.1,
        angle: 0.0,
        hp: enemy_hp(kind, task, s.battle.town.age),
        path: Vec::new(),
        cursor: 0,
        cooldown: 0.0,
        repath: 0.0,
        alternate: None,
        flanking: false,
        hit: 0,
        attacking: false,
        raiding_building: false,
        recover_in: 0.,
        hidden: kind == 0 && task != Task::Practice && s.battle.town.age >= 6,
    }
}
fn insert_enemy(s: &mut Simulation, kind: u32, p: (f32, f32), task: Task) -> usize {
    let enemy = new_enemy(s, kind, p, task);
    let index = if let Some(i) = s.battle.enemies.iter().enumerate().position(|(id, e)| {
        e.owner == s.battle.active && e.hp <= 0.0 && Some(id) != s.battle.town.home
    }) {
        // A new recruit may reuse a dead raider's slot on the same tick.
        // Never transfer the player's pursuit order to an unrelated unit.
        for u in &mut s.units {
            if u.target == i as i32 {
                if airborne(u.kind) {
                    air::cancel_flight(u);
                }
                u.target = -1;
            }
            if u.pursuit.is_some_and(|(enemy, _)| enemy == i) {
                u.pursuit = None;
            }
            if u.last_enemy == i as i32 {
                u.last_enemy = -1;
            }
        }
        s.battle.enemies[i] = enemy;
        i
    } else {
        s.battle.enemies.push(enemy);
        s.battle.enemies.len() - 1
    };
    index
}
fn next_random(b: &mut Battle) -> f32 {
    b.seed = b.seed.wrapping_mul(1664525).wrapping_add(1013904223);
    b.seed as f32 / u32::MAX as f32
}
fn wave_kind(age: u32, i: usize) -> u32 {
    match i {
        2 | 8 if age >= 1 => 2,
        4 if age >= 2 => RAM,
        _ if i % 2 == 1 => 3,
        _ => 0,
    }
}
// Instant waves are exclusive to the developer controls.
fn spawn_wave(s: &mut Simulation, size: usize) -> u32 {
    let x = s.rival_start.0 - 46. + next_random(&mut s.battle) * 7.0;
    let fronts = if s.fronts.is_empty() {
        vec![]
    } else {
        settlement::approaches(s)
    };
    let z = -24.0 + next_random(&mut s.battle) * 56.0;
    let mut count = 0;
    for i in 0..size {
        let kind = wave_kind(s.age, i);
        let id = spawn_raider(s, kind, x + (i % 4) as f32 * 2.0, z + (i / 4) as f32 * 2.4);
        if id >= 0 {
            if let Some(&front) = fronts.get(if size >= 4 && fronts.len() > 1 {
                i % 2
            } else {
                0
            }) {
                settlement::flank(&mut s.battle.enemies[id as usize], &s.blocked, front);
            }
            count += 1;
        }
    }

    if count > 0 {
        s.battle.wave += 1;
    }
    count
}
#[no_mangle]
pub extern "C" fn spawn_raid() -> u32 {
    SIM.with(|store| {
        store
            .borrow_mut()
            .as_mut()
            .map_or(0, |s| spawn_wave(s, s.battle.wave as usize + 2))
    })
}
#[no_mangle]
pub extern "C" fn raid_wave() -> u32 {
    SIM.with(|store| store.borrow().as_ref().map_or(0, |s| s.battle.wave))
}
#[derive(Clone, Copy)]
struct RaidTarget {
    id: usize,
    unit: bool,
    position: (f32, f32),
    range: f32,
    needs_clear_path: bool,
}

impl RaidTarget {
    fn distance_squared(self, p: (f32, f32)) -> f32 {
        (self.position.0 - p.0).powi(2) + (self.position.1 - p.1).powi(2)
    }

    fn can_hit(self, grid: &Navigation, p: (f32, f32)) -> bool {
        self.distance_squared(p) <= self.range * self.range
            && (!self.needs_clear_path || clear_segment(grid, p, self.position))
    }

    fn approach(self, grid: &Navigation, at: usize, reserved: &[(f32, f32)]) -> Option<(f32, f32)> {
        // A 2m cell can straddle attack range. Aim just inside its nearest
        // edge, so even a narrow strip beside a square foundation is usable.
        let (x, z) = center(at);
        let point = (
            self.position.0.clamp(x - 0.96, x + 0.96),
            self.position.1.clamp(z - 0.96, z + 0.96),
        );
        if self.distance_squared(point) > self.range * self.range {
            return None;
        }
        [point, (x, z), (x, point.1), (point.0, z)]
            .into_iter()
            .find(|&p| {
                self.can_hit(grid, p)
                    && clear_segment(grid, (x, z), p)
                    && reserved
                        .iter()
                        .all(|q| (p.0 - q.0).powi(2) + (p.1 - q.1).powi(2) > 1.30 * 1.30)
            })
    }
}

fn sees_unit(kind: u32, age: u32, from: (f32, f32), u: &Unit) -> bool {
    let marksman = sniper(settlement::roster(kind, age), age);
    if marksman && !infantry(u.kind) && u.kind != 1 {
        return false;
    }
    let role = settlement::roster(kind, age);
    let ranged = matches!(role, 3 | CARRIAGE | RPG | FLAK_TEAM | HEAVY) || marksman;
    u.hp > 0.
        && !u.hidden
        && !u.aboard()
        && (kind != RAM || age >= 6)
        && (!u.elevated() || ranged)
        && (u.x - from.0).hypot(u.z - from.1)
            < if ranged {
                attack_range(settlement::roster(kind, age), age) + if marksman { 0. } else { 2. }
            } else {
                9.
            }
}

fn raid_target(
    e: &mut Raider,
    age: u32,
    grid: &Navigation,
    units: &[Unit],
    buildings: &[Building],
    intruders: &[usize],
    others: &factions::Contacts,
    reserved: &[(f32, f32)],
) -> Option<RaidTarget> {
    let from = (e.x, e.z);
    let role = settlement::roster(e.kind, age);
    let reach = attack_range(role, age);
    let permitted = |target: u32, flying: bool| {
        (!flying || can_hit_air(role, age))
            && (!sniper(role, age) || infantry(target) || target == 1)
            && !siege(role, age)
    };
    if e.on_tower() {
        let range = reach + 4.;
        return units
            .iter()
            .enumerate()
            .filter(|(_, u)| {
                !u.aboard() && !u.hidden && u.hp > 0. && permitted(u.kind, airborne(u.kind))
            })
            .map(|(i, u)| (i, (u.x, u.z)))
            .chain(
                others
                    .units
                    .iter()
                    .enumerate()
                    .filter(|(_, u)| permitted(u.role, airborne(u.role)))
                    .map(|(i, u)| (i + units.len(), u.position)),
            )
            .filter_map(|(id, position)| {
                let target = RaidTarget {
                    id,
                    position,
                    range,
                    unit: true,
                    needs_clear_path: false,
                };
                (target.distance_squared(from) < range * range).then_some(target)
            })
            .min_by(|a, b| {
                a.distance_squared(from)
                    .total_cmp(&b.distance_squared(from))
            });
    }
    let marksman = sniper(settlement::roster(e.kind, age), age) && e.task != Task::Practice;
    let nearby = units.iter().enumerate().filter_map(|(id, u)| {
        if u.aboard() || u.hidden || !permitted(u.kind, airborne(u.kind)) {
            return None;
        }
        let detected = if matches!(e.task, Task::Guard(_) | Task::Relief) {
            u.hp > 0.
                && (!u.elevated()
                    || can_hit_air(role, age)
                    || (marksman && u.on_tower())
                    || e.kind == 3)
                && intruders.binary_search(&id).is_ok()
        } else {
            sees_unit(e.kind, age, from, u)
        };
        detected.then_some(RaidTarget {
            id,
            unit: true,
            position: (u.x, u.z),
            range: if e.task == Task::Practice {
                if e.kind == 3 {
                    12.
                } else {
                    1.5
                }
            } else {
                reach
            },
            needs_clear_path: !u.elevated(),
        })
    });
    let nearby = nearby.chain(others.units.iter().enumerate().filter_map(|(i, u)| {
        if !permitted(u.role, airborne(u.role))
            || u.tower && !marksman && !matches!(e.kind, 3 | MOTOR | RAM)
        {
            return None;
        }
        let id = units.len() + i;
        let t = RaidTarget {
            id,
            unit: true,
            position: u.position,
            range: reach,
            needs_clear_path: !u.tower && !airborne(u.role),
        };
        let detected = if matches!(e.task, Task::Guard(_) | Task::Relief) {
            intruders.binary_search(&id).is_ok()
        } else {
            t.distance_squared(from) < (reach + 2.).max(9.).powi(2)
        };
        detected.then_some(t)
    }));
    let objective = e.objective;
    let sites = buildings.iter().enumerate().filter_map(|(id, b)| {
        if objective != 0 {
            return None;
        }
        let position = if b.kind == AIRPORT {
            let size = footprint_size(b.kind);
            let d = size.w - size.h;
            let (sn, cs) = b.rotation.sin_cos();
            let offset = ((from.0 - b.x) * cs - (from.1 - b.z) * sn).clamp(-d, d);
            (b.x + cs * offset, b.z - sn * offset)
        } else {
            (b.x, b.z)
        };
        (!matches!(e.task, Task::Guard(_) | Task::Relief) && b.active && b.kind != 3).then_some(
            RaidTarget {
                id,
                unit: false,
                position,
                range: if e.task == Task::Practice && e.kind == 3 {
                    12.
                } else if e.task == Task::Practice && e.kind == 0 {
                    half(b.kind) + 1.2
                } else {
                    reach + half(b.kind) - 0.2
                },
                needs_clear_path: false,
            },
        )
    });
    let sites = sites.chain(others.sites.iter().enumerate().filter_map(|(i, b)| {
        (b.side == objective && !matches!(e.task, Task::Guard(_) | Task::Relief)).then_some(
            RaidTarget {
                id: buildings.len() + i,
                unit: false,
                position: b.position,
                range: reach + half(b.role) - 0.2,
                needs_clear_path: false,
            },
        )
    }));
    let nearest = |a: &RaidTarget, b: &RaidTarget| {
        a.distance_squared(from)
            .total_cmp(&b.distance_squared(from))
    };
    if marksman {
        return nearby.filter(|t| t.can_hit(grid, from)).min_by(|a, b| {
            let foot = |id: usize| {
                infantry(if id < units.len() {
                    units[id].kind
                } else {
                    others.units[id - units.len()].role
                })
            };
            foot(b.id).cmp(&foot(a.id)).then_with(|| nearest(a, b))
        });
    }
    if role == FLAK_TEAM {
        if let Some(plane) = nearby
            .clone()
            .filter(|t| {
                t.distance_squared(from) <= reach * reach
                    && airborne(if t.id < units.len() {
                        units[t.id].kind
                    } else {
                        others.units[t.id - units.len()].role
                    })
            })
            .min_by(nearest)
        {
            return Some(plane);
        }
    }
    let preferred = nearby
        .clone()
        .min_by(nearest)
        .or_else(|| sites.clone().min_by(nearest))?;
    if preferred.can_hit(grid, from) {
        e.alternate = None;
        return Some(preferred);
    }
    if e.repath > 0.0 {
        if let Some(key) = e.alternate {
            return nearby.chain(sites).find(|t| (t.unit, t.id) == key);
        }
        return Some(preferred);
    }
    e.repath = 0.7;
    e.alternate = None;
    e.cursor = 0;
    if let Some(path) = raid_route(grid, from, preferred.position, |at| {
        preferred.approach(grid, at, reserved)
    })
    .or_else(|| {
        if reserved.is_empty() {
            return None;
        }
        // A narrow passage may have just one attack position. Keep following
        // the group if every alternative is occupied.
        raid_route(grid, from, preferred.position, |at| {
            preferred.approach(grid, at, &[])
        })
    }) {
        e.path = path;
        return Some(preferred);
    }

    // One extra search covers all alternatives, even if a bridge has been
    // removed or the closest worker is sealed off by buildings.
    e.path.clear();
    let alternatives: Vec<_> = nearby
        .chain(sites)
        .filter(|t| t.unit != preferred.unit || t.id != preferred.id)
        .collect();
    let mut point = from;
    if !alternatives.iter().any(|t| t.can_hit(grid, from)) {
        let next = alternatives.iter().copied().min_by(nearest)?;
        e.path = raid_route(grid, from, next.position, |at| {
            alternatives.iter().find_map(|t| t.approach(grid, at, &[]))
        })?;
        let end = e.path.last()?;
        point = (end.0, end.1);
    }
    let target = alternatives.into_iter().find(|t| t.can_hit(grid, point))?;
    e.alternate = Some((target.unit, target.id));
    Some(target)
}

fn move_raider(e: &mut Raider, grid: &Navigation, dt: f32, age: u32) {
    march_raider(e, grid, dt, age, &[]);
}

fn march_raider(e: &mut Raider, grid: &Navigation, dt: f32, age: u32, escorts: &[(f32, f32)]) {
    let mut travel = dt
        * if e.task == Task::Practice {
            match e.kind {
                2 => 6.2,
                RAM => 2.7,
                _ => 3.4,
            }
        } else {
            march_speed(settlement::roster(e.kind, age), age, e.x, e.z, escorts)
        };
    while travel > 0.0 && e.cursor < e.path.len() {
        let p = e.path[e.cursor];
        let dx = p.0 - e.x;
        let dz = p.1 - e.z;
        let d = dx.hypot(dz);
        // Do not stop just outside attack range by skipping the final few cm.
        if d < 0.001 {
            e.cursor += 1;
            continue;
        }
        let amount = travel.min(d);
        let x = e.x + dx / d * amount;
        let z = e.z + dz / d * amount;
        if !valid_step(grid, (e.x, e.z), (x, z)) {
            e.path.clear();
            e.cursor = 0;
            break;
        }
        e.x = x;
        e.z = z;
        e.angle = dx.atan2(dz);
        travel -= amount;
        if amount >= d {
            e.cursor += 1;
        }
    }
    if e.cursor >= e.path.len() {
        e.path.clear();
        e.cursor = 0;
    }
}
fn hurt_enemy(s: &mut Simulation, id: usize, amount: f32) -> bool {
    if s.duel {
        s.hits.push((id, amount));
    }
    let e = &mut s.battle.enemies[id];
    e.hp = (e.hp - amount).max(0.);
    e.recover_in = 8.;
    if e.hp > 0. {
        return false;
    }
    s.battle.kills += 1;
    if s.duel {
        return enemy_structure(e.kind);
    }
    if e.kind == MOTOR || e.kind == settlement::aviation::TRANSPORT {
        settlement::release_passengers(s, id);
        return false;
    }
    if !enemy_structure(e.kind) {
        return false;
    }
    let defense = settlement::forts::is_defense(e.kind);
    let owner = e.owner;
    let active = s.battle.active;
    factions::activate(s, owner);
    if !defense {
        s.battle.timer = s.battle.timer.max(35.)
    }
    settlement::lost(s, id);
    factions::activate(s, active);
    true
}
fn hurt_building(s: &mut Simulation, target: usize, amount: f32) -> bool {
    let b = &mut s.buildings[target];
    b.hp = (b.hp - amount).max(0.);
    if b.progress >= 1.
        && amount > 0.
        && !matches!(
            b.kind,
            3 | FLAG | GARDEN | STATUE | FOUNTAIN | TORCHBEARER | TRACK
        )
    {
        defense::signal(&mut s.battle, b.x, b.z);
    }
    if b.hp > 0. {
        return false;
    }
    if b.kind == 1 && b.progress >= 1. {
        s.battle.lost_store = Some((b.x, b.z));
    }
    b.active = false;
    s.freight.remove(target, &mut s.stock);
    b.queue.clear();
    b.training = 0.;
    workplaces::release(s, target);
    if s.research_hall == Some(target) {
        s.research_hall = None;
        s.research_time = 0.;
    }
    true
}
fn damage_unit(s: &mut Simulation, id: usize, amount: f32) {
    let (x, z) = (s.units[id].x, s.units[id].z);
    if s.units[id].kind == 1
        && s.buildings
            .iter()
            .any(|b| b.active && b.progress >= 1. && (b.x - x).hypot(b.z - z) < 16.)
    {
        defense::signal(&mut s.battle, x, z);
    }
    lose_health(s, id, amount);
    alert(s, x, z);
}
// Expending a friendly unit shouldn't raise the under-attack alarm.
fn lose_health(s: &mut Simulation, id: usize, amount: f32) {
    let u = &mut s.units[id];
    u.hp = (u.hp - amount).max(0.0);
    u.recover_in = 8.0;
    if u.hp <= 0.0 {
        if u.kind == 1 {
            s.battle.worker_lost = true;
        }
        u.path.clear();
        u.cursor = 0;
        u.job = Job::None;
        u.phase = 0;
        u.interrupted = None;
        u.fighting = false;
        u.target = -1;
        u.garrison = None;
        u.garrisoned = false;
        u.carrier = None;
        u.unload = false;
        u.assignment = None;
        for follower in &mut s.units {
            if follower.kind == HEALER && follower.assignment == Some(id) {
                follower.assignment = None;
            }
        }
        if transport_vehicle(s.units[id].kind) {
            transport::evacuate(s, id);
        }
        let u = &mut s.units[id];
        u.x = 1000.0;
        u.z = 1000.0;
    }
}
// A clear line to the outer face of an outpost is enough. Its center is solid.
fn clear_approach(grid: &Navigation, from: (f32, f32), enemy: &Raider) -> bool {
    if enemy.on_tower() {
        return true;
    }
    let (mut x, mut z) = (enemy.x, enemy.z);
    if enemy_structure(enemy.kind) {
        let (dx, dz) = (from.0 - x, from.1 - z);
        let edge = settlement::footprint(enemy.kind) + 0.01;
        let scale = edge / dx.abs().max(dz.abs()).max(edge);
        x += dx * scale;
        z += dz * scale;
    }
    clear_segment(grid, from, (x, z))
}
fn hostile_grid(s: &Simulation) -> Navigation {
    let mut hostile = s.blocked;
    settlement::forts::open_gates(s, &mut hostile);
    for b in &s.buildings {
        if b.active && b.kind == GATE && b.progress >= 1.0 {
            block_site(&mut hostile, b.x, b.z, b.rotation, clearance(GATE));
        }
    }

    hostile
}

// Compare positions so a change of heading alone preserves concealment.
// A nearby opposing scout car reveals a stationary sniper to its whole side.
pub fn advance_combat(s: &mut Simulation, dt: f32) {
    if s.age >= 6 {
        let scouts: Vec<_> = s
            .battle
            .enemies
            .iter()
            .filter(|e| e.hp > 0. && e.kind == 2 && s.battle.realm(e.owner).age >= 6)
            .map(|e| (e.x, e.z))
            .collect();
        for (i, u) in s.units.iter_mut().enumerate() {
            if u.kind == SPEAR {
                u.hidden = u.aboard()
                    || (!spotted(&scouts, u.x, u.z)
                        && (u.garrisoned
                            || s.output
                                .get(i * 4..i * 4 + 2)
                                .is_none_or(|p| p[0] == u.x && p[1] == u.z)));
            }
        }
    }
    air::advance(s, dt);
    defense::assign(s);
    s.battle.alert = (s.battle.alert - dt).max(0.0);

    // Help actual nearby fights, rather than relaying pursuit across the whole map.
    let engagements: Vec<_> = s
        .units
        .iter()
        .filter_map(|u| {
            if u.hp <= 0.0 || !u.fighting || u.last_enemy < 0 {
                return None;
            }
            let enemy = u.last_enemy as usize;
            let e = s.battle.enemies.get(enemy)?;
            (e.hp > 0.0
                && (e.x - u.x).hypot(e.z - u.z)
                    <= attack_range(u.kind, s.age) + if u.on_tower() { 4.1 } else { 0.1 }
                && (u.on_tower() || clear_approach(&s.blocked, (u.x, u.z), e)))
            .then_some((enemy, u.x, u.z))
        })
        .collect();
    for id in 0..s.units.len() {
        if s.units[id].hp <= 0.0 {
            continue;
        }
        s.units[id].cooldown = (s.units[id].cooldown - dt).max(0.0);
        s.units[id].recover_in = (s.units[id].recover_in - dt).max(0.0);
        s.units[id].grace = (s.units[id].grace - dt).max(0.0);
        s.units[id].repath = (s.units[id].repath - dt).max(0.0);
        if s.units[id].at_sea() || s.units[id].grace > 0.0 || (s.units[id].carrier.is_some() && !s.units[id].garrisoned) {
            continue;
        }
        let u = &s.units[id];
        if matches!(
            u.kind,
            HEALER | CART | TRACTOR | BUILDER | ENGINEER | RESEARCHER | DRONE | PLANE | HELICOPTER
        ) || u
            .carrier
            .is_some_and(|host| s.units[host].kind == HELICOPTER)
        {
            if u.recover_in <= 0. {
                s.units[id].hp = (u.hp + dt * s.academy.recovery() as f32).min(max_health(u.kind));
            }
            continue;
        }
        let pursuit = u.pursuit.filter(|&(_, time)| u.fighting && time > dt);
        let target = targeting::pick(s, id, pursuit, &engagements);
        let Some(enemy) = target else {
            if s.units[id].fighting {
                let u = &mut s.units[id];
                if defense::hold(u, &s.blocked, dt) {
                    if u.recover_in <= 0. {
                        u.hp = (u.hp + dt * s.academy.recovery() as f32).min(max_health(u.kind));
                    }
                    continue;
                }
                u.fighting = false;
                u.pursuit = None;
                u.target = -1;
                u.path.clear();
                u.cursor = 0;
                if u.interrupted.is_some() && !u.garrisoned {
                    resume_order(s, id);
                }
            }
            let u = &mut s.units[id];
            if u.garrisoned {
                u.phase = 10;
            }
            if u.recover_in <= 0.0 {
                u.hp = (u.hp + dt * s.academy.recovery() as f32).min(max_health(u.kind));
            }
            continue;
        };
        s.units[id].recover_in = 8.0;
        // Warn at engagement, before the first hit (or a ranged volley ends it).
        if (s.units[id].x - s.battle.enemies[enemy].x)
            .hypot(s.units[id].z - s.battle.enemies[enemy].z)
            <= 18.0
        {
            alert(s, s.units[id].x, s.units[id].z);
        }
        if !s.units[id].fighting {
            let u = &mut s.units[id];
            if !u.garrisoned && !sniper(u.kind, s.age) {
                remember_combat_order(u);
            }
            u.job = Job::None;
            u.path.clear();
            u.cursor = 0;
            u.fighting = true;
        }
        let e = &s.battle.enemies[enemy];
        let (ex, ez) = (e.x, e.z);
        let u = &mut s.units[id];
        defense::contact(u);
        if !u.garrisoned && u.kind != 1 && !sniper(u.kind, s.age) {
            let time = match pursuit {
                Some((old, left)) if old == enemy => left - dt,
                _ => {
                    // A stale path to a different target must never be followed.
                    u.path.clear();
                    u.cursor = 0;
                    u.repath = 0.;
                    3.5
                }
            };
            u.pursuit = Some((enemy, time));
        }
        let dx = ex - u.x;
        let dz = ez - u.z;
        let distance = dx.hypot(dz);
        let range = targeting::reach(u, s.age, e);
        u.phase = 7;
        if distance <= range && (u.on_tower() || clear_approach(&s.blocked, (u.x, u.z), e)) {
            if let Some((_, time)) = &mut u.pursuit {
                *time = 3.5;
            }
            u.angle = dx.atan2(dz);
            u.path.clear();
            u.cursor = 0;
            if u.cooldown <= 0.0 {
                u.cooldown = attack_period(u.kind, s.age, u.shot);
                u.shot = u.shot.wrapping_add(1);
                u.last_enemy = enemy as i32;
                let target = if enemy_structure(e.kind) {
                    SITE
                } else {
                    settlement::roster(e.kind, s.battle.realm(e.owner).age)
                };
                let damage = attack_damage(u.kind, s.age, target, &s.academy);
                if hurt_enemy(s, enemy, damage) {
                    rebuild_navigation(s);
                    reroute_units(s);
                }
            }
        } else if !u.garrisoned && !sniper(u.kind, s.age) && u.repath <= 0.0 {
            u.repath = 0.5;
            let path = if enemy_structure(e.kind) {
                // A new neighboring house can block the nearest side. Look for an
                // actual reachable point within range of any clear outer face.
                raid_route(&s.blocked, (u.x, u.z), (ex, ez), |i| {
                    let c = center(i);
                    let edge = (
                        ex.clamp(c.0 - 0.8, c.0 + 0.8),
                        ez.clamp(c.1 - 0.8, c.1 + 0.8),
                    );
                    [c, edge].into_iter().find(|&p| {
                        (p.0 - ex).hypot(p.1 - ez) < range - 0.05
                            && clear_segment(&s.blocked, c, p)
                            && clear_approach(&s.blocked, p, e)
                    })
                })
            } else {
                let d = distance.max(0.01);
                let back = if clear_approach(&s.blocked, (u.x, u.z), e) {
                    range * 0.8
                } else {
                    0.
                };
                route(
                    &s.blocked,
                    (u.x, u.z),
                    (ex - dx / d * back, ez - dz / d * back),
                )
            };
            if let Some(path) = path {
                u.path = path;
                u.cursor = 0;
            }
        }
    }
    if s.duel {
        return;
    }
    // Friendly traffic passes completed gates. Raiders must use another
    // opening or break through. Copy the grid once per active raid.
    if s.battle.others.is_empty()
        && s.battle.town.home.is_none()
        && !s.battle.enemies.iter().any(|e| e.deployed())
    {
        return;
    }
    for team in 0..=s.battle.others.len() {
        factions::activate(s, team);
        advance_rival(s, dt);
    }
    factions::activate(s, 0);
}

fn advance_rival(s: &mut Simulation, dt: f32) {
    let contacts = factions::Contacts::collect(&s.battle);
    s.battle.own_roster(true);
    settlement::plan(s, dt);
    let hostile = hostile_grid(s);
    settlement::advance(s, &hostile, dt, &contacts);
    naval::rival(s,&hostile,dt);
    s.battle.own_roster(false);
    let mut destroyed = settlement::aviation::advance(s, &hostile, dt);
    let mut reserved = std::mem::take(&mut s.battle.reserved);
    reserved.clear();
    let escorts: Vec<_> = if s.battle.town.age >= 6 {
        s.battle
            .enemies
            .iter()
            .filter(|e| {
                e.owner == s.battle.active
                    && e.kind == MOTOR
                    && e.deployed()
                    && e.cursor < e.path.len()
            })
            .map(|e| (e.x, e.z))
            .collect()
    } else {
        Vec::new()
    };
    let warning = if s
        .buildings
        .iter()
        .any(|b| b.active && b.kind == TELEGRAPH && b.progress >= 1. && b.hp > 0.)
    {
        24.
    } else {
        0.
    };
    for id in 0..s.battle.enemies.len() {
        let enemy = &s.battle.enemies[id];
        if enemy.owner != s.battle.active
            || enemy.airborne()
            || !enemy.deployed() && !(s.battle.enabled && enemy.hp > 0. && enemy.on_tower())
        {
            continue;
        }
        let side = enemy.objective;
        if side > 0 && s.battle.realm(side - 1).defeated {
            s.battle.enemies[id].objective = factions::opponent(s);
            s.battle.enemies[id].repath = 0.;
        }
        let e = &mut s.battle.enemies[id];
        e.cooldown = (e.cooldown - dt).max(0.0);
        e.repath = (e.repath - dt).max(0.0);
        e.attacking = false;
        e.raiding_building = false;
        let (ex, ez) = (e.x, e.z);
        let role = settlement::roster(e.kind, s.battle.town.age);
        // Follow the ordered approach until contact. A newly blocked path
        // or a nearby defender returns the group to normal target selection.
        if e.flanking {
            if !e.path.is_empty()
                && !s
                    .units
                    .iter()
                    .any(|u| sees_unit(e.kind, s.battle.town.age, (ex, ez), u))
            {
                if e.repath <= 0. {
                    march_raider(e, &hostile, dt, s.battle.town.age, &escorts);
                }
                continue;
            }
            e.flanking = false;
            e.repath = 0.;
        }
        let Some(goal) = raid_target(
            e,
            s.battle.town.age,
            &hostile,
            &s.units,
            &s.buildings,
            &s.battle.town.intruders,
            &contacts,
            &reserved,
        ) else {
            // A sniper can finish an order without finding a valid target.
            // Regroup at home rather than occupy an expedition slot forever.
            if e.task == Task::Raid && sniper(role, s.battle.town.age) && e.path.is_empty() {
                e.assign(Task::Returning);
                continue;
            }
            // Complete the rival's existing march, without pursuing another unit.
            if sniper(role, s.battle.town.age) && !e.path.is_empty() {
                march_raider(e, &hostile, dt, s.battle.town.age, &escorts);
                continue;
            }
            e.path.clear();
            e.cursor = 0;
            continue;
        };
        let (x, z) = goal.position;
        let target = goal.id;
        let other = contacts.get(goal, s);
        if other.is_none()
            && goal.distance_squared((ex, ez)) <= (goal.range + 4.0 + warning).powi(2)
        {
            alert(s, x, z);
        }
        let e = &mut s.battle.enemies[id];
        if goal.can_hit(&hostile, (ex, ez)) {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - ex).atan2(z - ez);
            e.attacking = true;
            e.raiding_building = !goal.unit;
            if e.cooldown <= 0.0 {
                e.cooldown = if e.task == Task::Practice && role == 0 {
                    1.2
                } else {
                    attack_period(role, s.battle.town.age, e.hit)
                };
                e.recover_in = 8.;
                e.hit = e.hit.wrapping_add(1);
                e.target_unit = if goal.unit { target as i32 } else { -1 };
                e.target_building = if goal.unit { -1 } else { target as i32 };
                if let Some(victim) = other {
                    let amount = attack_damage(
                        role,
                        s.battle.town.age,
                        if goal.unit { victim.role } else { SITE },
                        &s.battle.town.academy,
                    );
                    e.target_unit = -2 - victim.id as i32;
                    e.target_building = -1;
                    if s.battle.enemies[victim.id].hp > 0. {
                        s.battle.hits[s.battle.active + 1][victim.side] += 1;
                        let kills = s.battle.kills;
                        destroyed |= hurt_enemy(s, victim.id, amount);
                        s.battle.kills = kills;
                    }
                } else if goal.unit {
                    s.battle.hits[s.battle.active + 1][0] += 1;
                    let damage = if e.task == Task::Practice && role == 0 {
                        9.
                    } else {
                        attack_damage(
                            role,
                            s.battle.town.age,
                            s.units[target].kind,
                            &s.battle.town.academy,
                        )
                    };
                    damage_unit(s, target, damage);
                } else {
                    s.battle.hits[s.battle.active + 1][0] += 1;
                    let factor = if s.academy.knows(academy::FORTS)
                        && matches!(s.buildings[target].kind, TOWER | KEEP | WALL | GATE)
                    {
                        0.75
                    } else {
                        1.
                    };
                    let damage = factor
                        * attack_damage(role, s.battle.town.age, SITE, &s.battle.town.academy);
                    alert(s, x, z);
                    destroyed |= hurt_building(s, target, damage);
                }
            }
        } else {
            march_raider(e, &hostile, dt, s.battle.town.age, &escorts);
        }
        let e = &s.battle.enemies[id];
        reserved.push(e.path.last().map_or((e.x, e.z), |p| (p.0, p.1)));
    }
    s.battle.reserved = reserved;
    // Let the alert decay even if the last raider fell in the first volley.
    // Explicit recall still clears the alert immediately.
    traffic::separate_raiders(s, &hostile, true);
    if destroyed {
        rebuild_navigation(s);
        towers::release_invalid(s);
        reroute_units(s);
    }
}
pub fn snapshot_combat(s: &mut Simulation) {
    s.battle.units_out.clear();
    s.healing_output.clear();
    for (id, u) in s.units.iter().enumerate() {
        // Keep one byte per unit. A healer also works during a fresh move order.
        let rate = if u.hp > 0. && u.hp < max_health(u.kind) && u.recover_in <= 0. && !u.fighting {
            (u.grace <= 0.) as u8 * s.academy.recovery() + (s.tended[id] as u8) * s.academy.care()
        } else {
            0
        };
        s.healing_output.push(rate);
        s.battle.units_out.extend_from_slice(&[
            u.hp,
            max_health(u.kind),
            u.last_enemy as f32,
            u.shot as f32,
        ]);
    }
    settlement::snapshot(&mut s.battle);
    s.battle.sides = factions::sides(&s.battle);
    if !s.duel && s.battle.sides.iter().any(|&v| v >> 2 >= 6) {
        let scouts: Vec<_> = s
            .units
            .iter()
            .filter(|u| s.age >= 6 && u.kind == SCOUT && u.on_ground())
            .map(|u| (u.x, u.z))
            .collect();
        for (i, e) in s.battle.enemies.iter_mut().enumerate() {
            if s.battle.sides[i] >> 2 >= 6
                && e.kind == 0
                && e.task != Task::Practice
                && !matches!(e.task, Task::Passenger(_))
                && !e.on_tower()
            {
                e.hidden = !spotted(&scouts, e.x, e.z)
                    && s.battle
                        .enemies_out
                        .get(i * 8..i * 8 + 2)
                        .is_none_or(|p| p[0] == e.x && p[1] == e.z);
            }
        }
    }
    s.battle.enemies_out.clear();
    s.battle.enemy_info.clear();
    for e in &s.battle.enemies {
        s.battle.enemy_info.extend_from_slice(&[
            e.kind as f32,
            e.target_unit as f32,
            e.target_building as f32,
        ]);
        s.battle.enemies_out.extend_from_slice(&[
            e.x,
            e.z,
            e.angle,
            if e.hidden && e.hp > 0. { -1. } else { e.hp },
            enemy_hp(e.kind, e.task, s.battle.realm(e.owner).age),
            if !e.human_motion
                && e.path.is_empty()
                && !e.flight.as_ref().is_some_and(|f| f.moving())
            {
                0.0
            } else {
                1.0
            },
            e.hit as f32,
            if e.attacking { 1.0 } else { 0.0 },
        ]);
    }
    s.battle.buildings_out.clear();
    for b in &s.buildings {
        s.battle
            .buildings_out
            .extend_from_slice(&[b.hp, building_health(b.kind)]);
    }
    s.battle.state_out[..5].copy_from_slice(&[
        s.battle.alert,
        s.battle.x,
        s.battle.z,
        if s.battle.enabled { 1.0 } else { 0.0 },
        s.battle.kills as f32,
    ]);
    s.battle.air.write(&mut s.battle.state_out[5..]);
}
#[no_mangle]
pub extern "C" fn enable_raids(value: u32) {
    SIM.with(|s| {
        if let Some(s) = s.borrow_mut().as_mut() {
            s.battle.enabled = value != 0;
            for i in 0..=s.battle.others.len() {
                factions::activate(s, i);
                settlement::found(s);
            }
            factions::activate(s, 0);
            if !s.battle.enabled {
                settlement::recall(s);
            }
        }
    });
}
#[no_mangle]
pub extern "C" fn spawn_enemy(x: f32, z: f32) -> i32 {
    spawn_enemy_kind(0, x, z)
}
#[no_mangle]
pub extern "C" fn spawn_enemy_kind(kind: u32, x: f32, z: f32) -> i32 {
    if ![0, 2, 3, RAM, OUTPOST, DRONE].contains(&kind) || !x.is_finite() || !z.is_finite() {
        return -1;
    }
    SIM.with(|s| {
        s.borrow_mut().as_mut().map_or(-1, |s| {
            let required = if kind == OUTPOST { 2 } else { unit_age(kind) };
            if s.age < required {
                -1
            } else if kind == DRONE {
                insert_enemy(s, air::RIVAL_DRONE, (x, z), Task::Practice) as i32
            } else {
                spawn_raider(s, kind, x, z)
            }
        })
    })
}
#[no_mangle]
pub extern "C" fn enemy_info_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.enemy_info.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn enemy_count() -> u32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(0, |s| s.battle.enemies.len() as u32)
    })
}
#[no_mangle]
pub extern "C" fn unit_combat_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.units_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn enemies_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.enemies_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn building_health_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.buildings_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn battle_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.state_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn attack_enemy(id: u32, enemy: u32) -> u32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        if !s
            .battle
            .enemies
            .get(enemy as usize)
            .is_some_and(|e| !e.hidden && e.hp > 0.0 && s.vision.visible(e.x, e.z))
        {
            return 0;
        }
        if s.units.get(id as usize).is_some_and(|u| {
            sniper(u.kind, s.age) && !sniper_target(s, u, &s.battle.enemies[enemy as usize])
        }) {
            return 0;
        }
        let Some(u) = s.units.get_mut(id as usize).filter(|u| {
            u.hp > 0.0
                && !matches!(
                    u.kind,
                    1 | HEALER | CART | TRACTOR | BUILDER | ENGINEER | RESEARCHER | HELICOPTER
                )
                && eligible_position(u.kind, s.age, &s.battle.enemies[enemy as usize])
                && (!siege(u.kind, s.age) || enemy_structure(s.battle.enemies[enemy as usize].kind))
        }) else {
            return 0;
        };
        if airborne(u.kind) {
            if u.kind == PLANE {
                if u.cooldown > 0. {
                    return 0;
                }
                u.flight.returning = false;
            }
            u.move_order = None;
            u.path.clear();
            u.cursor = 0;
            u.phase = 7;
            u.last_enemy = enemy as i32;
        }
        u.target = enemy as i32;
        if let Some(order) = &mut u.move_order {
            order.withdrawing = false;
        }
        if !u.garrisoned {
            u.garrison = None;
            u.carrier = None;
            u.unload = false;
        }
        u.grace = 0.0;
        1
    })
}
