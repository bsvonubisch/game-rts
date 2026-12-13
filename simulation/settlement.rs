//! The eastern settlement spends resources hauled from the same world as the
//! player. Workers, sites and recruits keep regular enemy IDs throughout.
use super::*;

pub(super) const HOUSE: u32 = 10;
pub(super) const YARD: u32 = 11;
#[path = "rival_army.rs"]
mod army;
#[path = "rival_forts.rs"]
pub(super) mod forts;
#[path = "rival_economy.rs"]
mod production;
#[path = "rival_scenario.rs"]
mod scenario;
pub(super) use army::{approaches, flank, recall};
pub(crate) use production::roster;
pub(super) use production::scout_flight;
use production::*;
const SCHOLAR: u32 = 5;
pub(super) const MILL: u32 = 18;
pub(super) const HALL: u32 = 12;
pub(super) const STABLE: u32 = 13;
const WORKSHOP: u32 = 14;
pub(super) const COLLEGE: u32 = 15;
const METALWORKS: u32 = 16;
pub(super) const PLANT: u32 = 17;
pub(super) const FORESTER: u32 = 23;
pub(super) const SHAFT: u32 = 24;
pub(super) const POWER_SITE: u32 = 25;
pub(super) const SILO_SITE: u32 = 26;
pub(super) const AIR_GUARD: u32 = 27;
const RAW: usize = 6;
#[derive(Default)]
pub(super) struct Town {
    pub(super) home: Option<usize>,
    pub(super) defeated: bool,
    dev_limit: Option<u32>,
    opening_crew: Option<(u32, f32)>,
    dev_deposits: Vec<usize>,
    stock: [f32; STOCK_COUNT],
    processing: [[f32; 3]; 2],
    mine_level: usize,
    academy: academy::Academy,
    pub(super) age: u32,
    research: Option<f32>,
    hiring: Option<f32>,
    teaching: Option<f32>,
    planning: f32,
    fort_delay: f32,
    recruit: Option<ArmyOrder>,
    pub(super) intruders: Vec<usize>,
    pub output: Vec<f32>,
}
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Task {
    Raid,
    Practice,
    Study,
    Marker,
    Forming,
    Returning,
    Sentry(usize),
    Guard(usize),
    ToTower(usize, usize),
    Tower(usize, usize),
    Site(f32),
    Labor(Labor),
}
#[derive(Clone, Copy, PartialEq, Default)]
pub(super) struct Labor {
    goal: Option<JobSite>,
    cargo: usize,
    amount: f32,
    working: bool,
    progress: f32,
}
#[derive(Clone, Copy, PartialEq)]
enum JobSite {
    Construction(usize),
    Resource(usize),
    Work(usize),
    Depot,
}
impl Raider {
    pub(super) fn deployed(&self) -> bool {
        self.hp > 0.
            && (matches!(self.task, Task::Raid | Task::Guard(_) | Task::Practice)
                || (self.on_tower() && self.attacking))
    }
    fn waiting(&self) -> bool {
        self.hp > 0. && self.task == Task::Forming
    }
}

fn site(s: &Simulation, kind: u32) -> Option<usize> {
    s.battle
        .enemies
        .iter()
        .position(|e| e.hp > 0. && e.kind == kind && matches!(e.task, Task::Site(_)))
}
// Rival combat IDs differ from construction IDs. Reuse the player's
// placement rules, silhouettes, access distances and age gates.
pub(super) fn building_kind(kind: u32) -> u32 {
    match kind {
        OUTPOST => 1,
        HOUSE => 0,
        YARD => 2,
        HALL => 4,
        STABLE => 6,
        WORKSHOP => crate::roster::WORKSHOP,
        COLLEGE => ACADEMY,
        METALWORKS => SMELTER,
        PLANT => FACTORY,
        POWER_SITE => POWER,
        SILO_SITE => ICBM,
        AIR_GUARD => ANTI_AIR,
        MILL => POWDER_MILL,
        FORESTER => workplaces::LODGE,
        SHAFT => workplaces::MINE,
        forts::MASONRY | forts::CORNER => WALL,
        forts::PASSAGE => GATE,
        forts::LOOKOUT => TOWER,
        _ => unreachable!(),
    }
}
pub(crate) fn footprint(kind: u32) -> f32 {
    let role = building_kind(kind);
    half(role).min(clearance(role))
}
fn foundation(s: &mut Simulation, kind: u32, at: (f32, f32)) -> Option<usize> {
    let p = outpost_site(s, kind, at.0, at.1, true)?;
    clear_trees(s, building_kind(kind), p.0, p.1, 0., 0);
    let id = insert_enemy(s, kind, p, Task::Site(0.));
    rebuild_navigation(s);
    reroute_units(s);
    Some(id)
}
pub(super) fn found(s: &mut Simulation) {
    if s.battle.town.home.is_some() {
        return;
    }
    // Try another clearing if a custom player layout occupies the plain.
    for z in [12., -10., 26., -28.] {
        let Some(id) = foundation(s, OUTPOST, (s.rival_x, z)) else {
            continue;
        };
        s.battle.town.home = Some(id);
        let (x, z) = (s.battle.enemies[id].x, s.battle.enemies[id].z);
        // Mirror the player's free opening roster, including their first house.
        s.battle.enemies[id].task = Task::Site(1.);
        if let Some(house) = foundation(s, HOUSE, (x + 10., z + 2.)) {
            s.battle.enemies[house].task = Task::Site(1.);
        }
        for dx in [0., -2., 2.] {
            let p = nearest(&s.blocked, x + dx, z + 5.4);
            insert_enemy(s, 1, p, Task::Labor(Labor::default()));
        }
        for (i, kind) in [0, 0, 3, 3, 2].into_iter().enumerate() {
            let p = nearest(
                &s.blocked,
                x - 7. - (i / 3) as f32 * 2.,
                z + (i % 3) as f32 * 2.,
            );
            insert_enemy(s, kind, p, Task::Forming);
        }
        break;
    }
}
pub(super) fn lost(s: &mut Simulation, id: usize) {
    if matches!(s.battle.enemies[id].kind, forts::LOOKOUT | OUTPOST) {
        forts::release(s, id);
    }
    let town = &mut s.battle.town;
    let e = &s.battle.enemies[id];
    if !matches!(e.task, Task::Site(_)) {
        return;
    }
    // Let the destruction register before committing supplies to a replacement.
    town.planning = 8.;
    match e.kind {
        OUTPOST => {
            town.defeated = true;
            town.hiring = None;
            town.teaching = None;
            town.research = None;
            town.recruit = None;
            for e in &mut s.battle.enemies {
                if matches!(
                    e.task,
                    Task::Labor(_)
                        | Task::Forming
                        | Task::Returning
                        | Task::Sentry(_)
                        | Task::Guard(_)
                ) {
                    if matches!(e.task, Task::Guard(_) | Task::Sentry(_)) {
                        e.task = Task::Forming;
                    }
                    e.attacking = false;
                    e.path.clear();
                    e.cursor = 0;
                }
            }
        }
        HALL => town.research = None,
        SHAFT => town.mine_level = 0,
        COLLEGE => town.teaching = None,
        METALWORKS => town.processing[0] = [0.; 3],
        MILL => town.processing[1] = [0.; 3],
        kind if town.recruit.is_some_and(|r| r.source == kind) => town.recruit = None,
        _ => {}
    }
}
fn completed(s: &Simulation, kind: u32) -> bool {
    site(s, kind).is_some_and(|id| s.battle.enemies[id].task == Task::Site(1.))
}
fn destination(s: &Simulation, home: usize, goal: JobSite) -> Option<(f32, f32, f32)> {
    match goal {
        JobSite::Resource(i) => {
            let r = &s.resources[i];
            (r.remaining > 0.001).then_some((r.x, r.z, r.radius + 1.6))
        }
        JobSite::Construction(i) => {
            let b = &s.battle.enemies[i];
            (b.hp > 0. && matches!(b.task,Task::Site(p) if p<1.)).then_some((
                b.x,
                b.z,
                footprint(b.kind) + 1.55,
            ))
        }
        JobSite::Work(i) => {
            let b = &s.battle.enemies[i];
            (b.hp > 0. && b.task == Task::Site(1.) && jobs(&s.battle.town, b.kind) > 0).then_some((
                b.x,
                b.z,
                footprint(b.kind) + 1.4,
            ))
        }
        JobSite::Depot => {
            let b = &s.battle.enemies[home];
            Some((b.x, b.z + 4.9, 1.65))
        }
    }
}
// Route to a reachable edge rather than a blocked resource center. The same
// grid used by the army also keeps these trips out of player walls and gates.
fn travel(s: &mut Simulation, grid: &Navigation, id: usize, home: usize, goal: JobSite) -> bool {
    let Some((x, z, reach)) = destination(s, home, goal) else {
        return false;
    };
    let e = &mut s.battle.enemies[id];
    e.path.clear();
    e.cursor = 0;
    if (e.x - x).hypot(e.z - z) <= reach {
        return true;
    }
    let path = raid_route(grid, (e.x, e.z), (x, z), |i| {
        let c = center(i);
        let p = (x.clamp(c.0 - 0.8, c.0 + 0.8), z.clamp(c.1 - 0.8, c.1 + 0.8));
        ((p.0 - x).hypot(p.1 - z) < reach - 0.1 && clear_segment(grid, c, p)).then_some(p)
    });
    if let Some(p) = path {
        e.path = p;
        true
    } else {
        false
    }
}
fn choose_job(s: &mut Simulation, grid: &Navigation, id: usize, home: usize) -> Option<JobSite> {
    if let Some(i) = s
        .battle
        .enemies
        .iter()
        .position(|e| e.hp > 0. && matches!(e.task,Task::Site(v) if v<1.))
    {
        let goal = JobSite::Construction(i);
        let staffed = s
            .battle
            .enemies
            .iter()
            .any(|e| e.hp > 0. && matches!(e.task,Task::Labor(w) if w.goal==Some(goal)));
        if !staffed && travel(s, grid, id, home, goal) {
            return Some(goal);
        }
    }
    for kind in [METALWORKS, MILL, PLANT, FORESTER, SHAFT] {
        let need = jobs(&s.battle.town, kind);
        if need == 0 {
            continue;
        }
        let Some(i) = site(s, kind).filter(|_| completed(s, kind)) else {
            continue;
        };
        let goal = JobSite::Work(i);
        let assigned = s
            .battle
            .enemies
            .iter()
            .filter(|e| e.hp > 0. && matches!(e.task,Task::Labor(w) if w.goal==Some(goal)))
            .count();
        if assigned < need && travel(s, grid, id, home, goal) {
            return Some(goal);
        }
    }
    let base = &s.battle.enemies[home];
    let needs = supplies_needed(s);
    let age = s.battle.town.age;
    // Favor the largest relative shortage, but use reachable alternatives
    // when a resource is exhausted, cut off or on the other bank.
    let mut candidates: Vec<_> = s
        .resources
        .iter()
        .enumerate()
        .filter_map(|(i, r)| {
            if !resource_unlocked(r.kind, age)
                // After securing the home field, expand into neutral land
                // for scarce minerals. Leave the opposite bank to the player.
                || r.x < if r.kind != 0 && age >= 2 { (base.x - 68.).max(20.) } else { base.x - 34. }
                || r.remaining <= 0.001
                || needs[r.kind] < 0.00001
            {
                return None;
            }
            let mut d = (r.x - base.x).hypot(r.z - base.z);
            // Mine stone on the entrance approach before laying the west wall.
            if r.kind == 1
                && age >= 1
                && (r.x - (base.x - 20.)).abs() < 4.
                && (r.z - base.z).abs() < 12.
            {
                d *= 0.25;
            }
            Some((-needs[r.kind], d, i))
        })
        .collect();
    candidates.sort_by(|a, b| a.0.total_cmp(&b.0).then_with(|| a.1.total_cmp(&b.1)));
    for (_, _, i) in candidates {
        let goal = JobSite::Resource(i);
        if travel(s, grid, id, home, goal) {
            return Some(goal);
        }
    }
    if s.battle.town.dev_limit == Some(age) && age >= 2 {
        for j in 0..s.battle.town.dev_deposits.len() {
            let i = s.battle.town.dev_deposits[j];
            let goal = JobSite::Resource(i);
            if resource_unlocked(s.resources[i].kind, age) && travel(s, grid, id, home, goal) {
                return Some(goal);
            }
        }
    }
    None
}

fn labor(s: &mut Simulation, grid: &Navigation, id: usize, home: usize, mut w: Labor, dt: f32) {
    let e = &mut s.battle.enemies[id];
    e.repath = (e.repath - dt).max(0.);
    if e.repath > 0. {
        return;
    }
    w.working = false;
    if w.goal
        .is_some_and(|job| destination(s, home, job).is_none())
    {
        w.goal = None;
        w.progress = 0.;
        s.battle.enemies[id].path.clear();
    }
    if w.goal.is_none() {
        w.goal = if w.amount > 0. {
            Some(JobSite::Depot)
        } else {
            choose_job(s, grid, id, home)
        };
    }
    if let Some(goal) = w.goal {
        let (x, z, reach) = destination(s, home, goal).unwrap();
        let e = &mut s.battle.enemies[id];
        if (e.x - x).hypot(e.z - z) > reach {
            if e.path.is_empty() && !travel(s, grid, id, home, goal) {
                w.goal = None;
            } else {
                let e = &mut s.battle.enemies[id];
                move_raider(
                    e,
                    grid,
                    dt * s.battle.town.academy.movement(1),
                    s.battle.town.age,
                );
                if e.path.is_empty() {
                    e.repath = 0.2;
                }
            }
        } else {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - e.x).atan2(z - e.z);
            match goal {
                JobSite::Work(i) => {
                    w.working = true;
                    let kind = s.battle.enemies[i].kind;
                    if matches!(kind, FORESTER | SHAFT) {
                        let town = &s.battle.town;
                        w.progress +=
                            dt * workplaces::batch_rate(&town.academy, building_kind(kind), 0);
                        if w.progress >= 1. {
                            // Preserve the grade even if the mine is upgraded in transit.
                            w.cargo = if kind == FORESTER {
                                0
                            } else {
                                RAW + town.mine_level
                            };
                            w.progress = 0.;
                            w.amount = WORKER_LOAD;
                            w.goal = None;
                        }
                    }
                }
                JobSite::Construction(i) => {
                    let seconds = construction_time(building_kind(s.battle.enemies[i].kind));
                    if let Task::Site(ref mut progress) = s.battle.enemies[i].task {
                        *progress = (*progress + dt / seconds).min(1.);
                        w.working = true;
                        if *progress >= 1. {
                            w.goal = None;
                        }
                    }
                }
                JobSite::Resource(i) => {
                    let r = &mut s.resources[i];
                    let take = (harvest_rate(&s.battle.town.academy, r.kind) * dt)
                        .min(WORKER_LOAD - w.amount)
                        .min(r.remaining);
                    r.remaining -= take;
                    w.amount += take;
                    w.cargo = r.kind;
                    w.working = true;
                    if r.remaining <= 0.001 {
                        r.remaining = 0.;
                        r.cleared = r.kind == 0;
                        rebuild_navigation(s);
                        reroute_units(s);
                    }
                    if w.amount >= WORKER_LOAD - 0.001 || s.resources[i].remaining == 0. {
                        w.goal = None
                    }
                }
                JobSite::Depot => {
                    if s.battle.enemies[home].task == Task::Site(1.) {
                        let stock = &mut s.battle.town.stock;
                        if w.cargo >= RAW {
                            for (v, n) in
                                stock.iter_mut().zip(workplaces::MINE_LOADS[w.cargo - RAW])
                            {
                                *v += n;
                            }
                        } else {
                            stock[raw_stock(w.cargo)] += delivered(w.amount);
                        }
                        w.amount = 0.;
                        w.goal = None;
                    }
                }
            }
        }
    }
    let e = &mut s.battle.enemies[id];
    if w.goal.is_none() {
        e.repath = if w.working { 0.35 } else { 1. };
        w.working = false;
    }
    e.task = Task::Labor(w);
}

fn open_exit(s: &Simulation, grid: &Navigation, id: usize) -> Option<(f32, f32)> {
    let b = &s.battle.enemies[id];
    let (x, z) = (b.x, b.z);
    [(x, z + 5.), (x - 5., z), (x, z - 5.), (x + 5., z)]
        .into_iter()
        .find(|&(px, pz)| {
            free(grid, px, pz)
                && s.battle
                    .enemies
                    .iter()
                    .all(|e| e.hp <= 0. || (e.x - px).hypot(e.z - pz) > 1.3)
                && !s
                    .units
                    .iter()
                    .any(|u| u.hp > 0. && (u.x - px).hypot(u.z - pz) < 1.3)
        })
}
// Remember the paid site so advancing an age never relocates an unfinished order.
#[derive(Clone, Copy)]
struct ArmyOrder {
    kind: u32,
    source: u32,
    progress: f32,
}
impl ArmyOrder {
    fn new(kind: u32, age: u32) -> Self {
        Self {
            kind,
            source: recruit_site(kind, age),
            progress: 0.,
        }
    }
}
fn recruit_site(kind: u32, age: u32) -> u32 {
    match kind {
        MOTOR => PLANT,
        SCHOLAR => COLLEGE,
        1 => OUTPOST,
        2 => STABLE,
        RAM if age >= 6 => PLANT,
        RAM => WORKSHOP,
        _ => YARD,
    }
}
// Place foundations before combat copies the navigation grid for this tick.
pub(super) fn plan(s: &mut Simulation, dt: f32) {
    if s.battle.town.defeated {
        return;
    }
    let Some(home) = s.battle.town.home else {
        return;
    };
    let town = &mut s.battle.town;
    if town.dev_limit.is_none() {
        if let Some((limit, time)) = town.opening_crew {
            town.opening_crew = (time > dt).then_some((limit, time - dt));
        }
    }
    s.battle.town.fort_delay -= dt;
    s.battle.town.planning -= dt;
    if s.battle.town.planning <= 0. {
        s.battle.town.planning = 1.;
        develop(s, home);
    }
}

// A cooldown is a minimum respite. The timer never creates soldiers or
// supplies. The same actors who walked out of the yard leave on the raid.
pub(super) fn advance(s: &mut Simulation, grid: &Navigation, dt: f32) {
    if s.battle.town.defeated {
        return;
    }
    let Some(home) = s.battle.town.home else {
        return;
    };
    for i in 0..s.battle.enemies.len() {
        let e = &mut s.battle.enemies[i];
        if e.hp <= 0. {
            continue;
        }
        if !matches!(e.task, Task::Marker | Task::Practice | Task::Site(_)) {
            e.recover_in = (e.recover_in - dt).max(0.);
            if e.recover_in <= 0. && !e.attacking {
                e.hp = (e.hp + dt).min(max_health(roster(e.kind, s.battle.town.age)));
            }
        }
        match e.task {
            Task::Labor(w) => labor(s, grid, i, home, w, dt),
            Task::Forming => move_raider(&mut s.battle.enemies[i], grid, dt, s.battle.town.age),
            _ => {}
        }
    }
    grow(s, grid, dt);
    army::advance(s, grid, home, dt);
}

// Header: status, timber, stone, workers, mustering, recruit type, wave.
// Per enemy: activity, load size, cargo kind, site or training progress.
pub(super) fn snapshot(b: &mut Battle) {
    let town = &mut b.town;
    let workers = b
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && e.kind == 1)
        .count();
    let ready = b
        .enemies
        .iter()
        .filter(|e| e.waiting() || (e.hp > 0. && matches!(e.task, Task::Sentry(_))))
        .count();
    let status = if town.defeated {
        -1.
    } else if town.home.is_none() {
        0.
    } else if b.enabled {
        1.
    } else {
        2.
    };
    let study =
        project(town).filter(|_| b.enemies.iter().any(|e| e.hp > 0. && e.task == Task::Study));
    let processing = [METALWORKS, MILL].map(|kind| jobs(town, kind) > 0);
    let output = &mut town.output;
    output.clear();
    output.extend_from_slice(&[
        status,
        town.stock[0],
        town.stock[1],
        workers as f32,
        ready as f32,
        town.recruit.map_or(-1., |r| r.kind as f32),
        b.wave as f32,
    ]);
    for (id, e) in b.enemies.iter().enumerate() {
        let row = match e.task {
            _ if e.hp <= 0. => [0.; 4],
            Task::Study => [21., 0., 0., 1.],
            Task::Marker => [15., 0., 0., 1.],
            Task::Labor(_) | Task::Forming | Task::Returning if town.defeated => [0., 0., 0., 1.],
            Task::Labor(w) => {
                let phase = match w.goal {
                    Some(JobSite::Construction(_)) if w.working => 6.,
                    Some(JobSite::Work(_)) if w.working => 22.,
                    Some(JobSite::Resource(_)) if w.working => 3.,
                    _ if w.amount > 0. => 4.,
                    Some(_) => 2.,
                    _ => 0.,
                };
                [phase, w.amount, w.cargo as f32, 0.]
            }
            Task::Site(progress) if progress < 1. => [6., 0., 0., progress],
            Task::Site(_) if matches!(e.kind, FORESTER | SHAFT) => {
                let mut active = 0;
                let mut progress: f32 = 0.;
                for a in b.enemies.iter().filter(|a| a.hp > 0.) {
                    if let Task::Labor(w) = a.task {
                        if w.goal == Some(JobSite::Work(id)) && w.working {
                            active += 1;
                            progress = progress.max(w.progress);
                        }
                    }
                }
                [
                    27.,
                    active as f32,
                    if e.kind == SHAFT {
                        (town.mine_level + 1) as f32
                    } else {
                        0.
                    },
                    progress,
                ]
            }
            Task::Site(_) if e.kind == HALL && town.research.is_some() => {
                [16., 0., 0., town.research.unwrap()]
            }
            Task::Site(_)
                if e.kind == METALWORKS && processing[0] && town.processing[0][0] > 0. =>
            {
                [17., town.stock[METAL], 0., town.processing[0][0]]
            }
            Task::Site(_) if e.kind == MILL && processing[1] && town.processing[1][0] > 0. => {
                [20., town.stock[POWDER], 0., town.processing[1][0]]
            }
            Task::Site(_) if e.kind == COLLEGE && town.teaching.is_some() => {
                [12., 0., 0., town.teaching.unwrap()]
            }
            Task::Site(_) if e.kind == COLLEGE && study.is_some() => {
                let tech = study.unwrap();
                let phase = match tech {
                    academy::FORESTRY => 24.,
                    academy::TRAILS => 25.,
                    academy::PROSPECTING => 26.,
                    academy::STEAM => 18.,
                    academy::ARMOR => 19.,
                    _ => 23.,
                };
                [
                    phase,
                    // Use the idle cargo slot for the exact project, including IDs above 31.
                    tech.trailing_zeros() as f32,
                    0.,
                    academy::project_progress(&town.academy, tech),
                ]
            }
            Task::Site(_) if e.kind == OUTPOST && town.hiring.is_some() => {
                [12., 0., 0., town.hiring.unwrap()]
            }
            Task::Site(_) if town.recruit.is_some_and(|r| e.kind == r.source) => {
                [12., 0., 0., town.recruit.unwrap().progress]
            }
            Task::Forming => [14., 0., 0., 1.],
            Task::Returning => [14., 0., 2., 1.],
            // Soldiers use the otherwise empty cargo-kind field to mark home duty.
            Task::Sentry(_) => [14., 0., 1., 1.],
            Task::ToTower(id, _) => [14., 0., 3., id as f32],
            Task::Tower(id, _) => [14., 0., 4., id as f32],
            Task::Guard(_) => [0., 0., 1., 1.],
            _ => [0., 0., 0., 1.],
        };
        output.extend_from_slice(&row);
    }
    // Trailing age preserves all existing per-ID offsets.
    output.push(town.age as f32);
}
#[no_mangle]
pub extern "C" fn enemy_town_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.town.output.as_ptr())
    })
}
