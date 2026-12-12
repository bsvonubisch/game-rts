//! The eastern settlement spends resources hauled from the same world as the
//! player. Workers, sites and recruits keep regular enemy IDs throughout.
use super::*;

pub(super) const HOUSE: u32 = 10;
pub(super) const YARD: u32 = 11;
#[path = "rival_economy.rs"]
mod production;
pub(crate) use production::roster;
use production::*;
const SCHOLAR: u32 = 5;
pub(super) const MILL: u32 = 18;
pub(super) const HALL: u32 = 12;
pub(super) const STABLE: u32 = 13;
const WORKSHOP: u32 = 14;
pub(super) const COLLEGE: u32 = 15;
const METALWORKS: u32 = 16;
pub(super) const PLANT: u32 = 17;
const RAW: usize = 6;
#[derive(Default)]
pub(super) struct Town {
    pub(super) home: Option<usize>,
    defeated: bool,
    stock: [f32; STOCK_COUNT],
    processing: [[f32; 3]; 2],
    academy: academy::Academy,
    pub(super) age: u32,
    research: Option<f32>,
    hiring: Option<f32>,
    teaching: Option<f32>,
    planning: f32,
    recruit: Option<(u32, f32)>,
    pub output: Vec<f32>,
}
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Task {
    Raid,
    Practice,
    Study,
    Marker,
    Forming,
    Guard,
    Site(f32),
    Labor(Labor),
}
#[derive(Clone, Copy, PartialEq, Default)]
pub(super) struct Labor {
    goal: Option<JobSite>,
    cargo: usize,
    amount: f32,
    working: bool,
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
        self.hp > 0. && matches!(self.task, Task::Raid | Task::Guard | Task::Practice)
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
        MILL => POWDER_MILL,
        _ => unreachable!(),
    }
}
pub(crate) fn footprint(kind: u32) -> f32 {
    half(building_kind(kind))
}
fn foundation(s: &mut Simulation, kind: u32, at: (f32, f32)) -> Option<usize> {
    let p = outpost_site(s, kind, at.0, at.1)?;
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
        let Some(id) = foundation(s, OUTPOST, (HALF_MAP - 18., z)) else {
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
                if matches!(e.task, Task::Labor(_) | Task::Forming | Task::Guard) {
                    if e.task == Task::Guard {
                        e.task = Task::Forming;
                    }
                    e.attacking = false;
                    e.path.clear();
                    e.cursor = 0;
                }
            }
        }
        HALL => town.research = None,
        COLLEGE => town.teaching = None,
        METALWORKS => town.processing[0] = [0.; 3],
        MILL => town.processing[1] = [0.; 3],
        kind if town.recruit.is_some_and(|(k, _)| recruit_site(k) == kind) => town.recruit = None,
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
    for kind in [METALWORKS, MILL, PLANT] {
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
                || r.x < 32.
                || r.remaining <= 0.001
                || needs[r.kind] < 0.00001
            {
                return None;
            }
            let d = (r.x - base.x).hypot(r.z - base.z);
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
                move_raider(e, grid, dt, s.battle.town.age);
                if e.path.is_empty() {
                    e.repath = 0.2;
                }
            }
        } else {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - e.x).atan2(z - e.z);
            match goal {
                JobSite::Work(_) => w.working = true,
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
                        s.battle.town.stock[raw_stock(w.cargo)] += delivered(w.amount);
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

fn formation(age: u32, wave: u32) -> (usize, usize, f32) {
    let (interval, limit) = match age {
        0 => (75., 3),
        1 => (55., 4),
        _ => (35., 6),
    };
    let size = match (age, wave) {
        (_, 0) => 1,
        (0, 1 | 2) => 2,
        (0, _) => 3,
        (_, w) => (w + 2).min(6) as usize,
    };
    (size, limit, interval)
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
fn recruit_site(kind: u32) -> u32 {
    match kind {
        MOTOR => PLANT,
        SCHOLAR => COLLEGE,
        1 => OUTPOST,
        2 => STABLE,
        RAM => WORKSHOP,
        _ => YARD,
    }
}
// End hostilities immediately, including guards already in combat.
// Developer-spawned practice targets are independent of settlement orders.
pub(super) fn recall(s: &mut Simulation) {
    let Some(home) = s.battle.town.home else {
        return;
    };
    let (x, z) = (s.battle.enemies[home].x, s.battle.enemies[home].z);
    let grid = hostile_grid(s);
    for (i, e) in s.battle.enemies.iter_mut().enumerate() {
        if e.hp <= 0. || !matches!(e.task, Task::Raid | Task::Guard) {
            continue;
        }
        e.task = Task::Forming;
        e.attacking = false;
        e.raiding_building = false;
        e.target_unit = -1;
        e.target_building = -1;
        e.alternate = None;
        e.repath = 0.;
        e.cursor = 0;
        e.path = route(&grid, (e.x, e.z), (x - 7., z + (i % 4) as f32 * 2.)).unwrap_or_default();
    }
    if !s.battle.enemies.iter().any(|e| e.deployed()) {
        s.battle.alert = 0.;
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
    // Recruits intercept intruders locally, then re-form at the yard. A
    // scouting party must not trigger an early raid on the player's base.
    let base = &s.battle.enemies[home];
    let center = (base.x, base.z);
    let mut room = 6usize.saturating_sub(s.battle.enemies.iter().filter(|e| e.deployed()).count());
    for guard in &mut s.battle.enemies {
        if guard.hp <= 0. || guard.kind == RAM || !matches!(guard.task, Task::Forming | Task::Guard)
        {
            continue;
        }
        let threat = s.battle.enabled
            && s.units.iter().any(|u| {
                sees_unit(guard.kind, s.battle.town.age, (guard.x, guard.z), u)
                    && (u.x - center.0).hypot(u.z - center.1) < 20.
            });
        if guard.waiting() && room > 0 && threat {
            room -= 1;
            guard.task = Task::Guard;
            guard.path.clear();
            guard.cursor = 0;
            guard.repath = 0.;
        } else if guard.task == Task::Guard && !threat {
            room += 1;
            guard.task = Task::Forming;
            guard.attacking = false;
            guard.alternate = None;
            guard.path =
                route(grid, (guard.x, guard.z), (center.0 - 12., center.1)).unwrap_or_default();
            guard.cursor = 0;
        }
    }
    let defending = s
        .battle
        .enemies
        .iter()
        .any(|e| e.hp > 0. && e.task == Task::Guard);
    // Home reserves defend the settlement without enlarging early raids.
    let pressure = s.age.min(s.battle.town.age);
    let (size, limit, interval) = formation(pressure, s.battle.wave);
    let active = s.battle.enemies.iter().filter(|e| e.deployed()).count();
    let ready = s.battle.enemies.iter().filter(|e| e.waiting()).count();
    let target = size.min(limit.saturating_sub(active));
    let reserve = 6 + s.battle.town.age.min(3) as usize;
    if ready < reserve || s.battle.town.recruit.is_some() || vehicle_ready(s) {
        production::train(s, grid, dt, ready);
    }
    if defending || !s.battle.enabled || (pressure == 0 && active > 0) || target == 0 {
        return;
    }
    s.battle.timer -= dt;
    if s.battle.timer > 0. || ready == 0 || (ready < target && s.battle.timer > -20.) {
        return;
    }
    // Ease into mixed waves. A rider or an advanced vehicle leading the
    // opening party would outrun the foot troops and the player's warning.
    for slot in 0..target {
        let preferred = if pressure == 0 && s.battle.town.age > 0 {
            // Keep upgraded ranged troops in reserve against a Stone Age town.
            0
        } else if pressure > 0 && slot == 0 && s.battle.wave > 0 {
            MOTOR
        } else {
            wave_kind(pressure, slot)
        };
        let Some(e) = s
            .battle
            .enemies
            .iter_mut()
            .filter(|e| e.waiting())
            .min_by_key(|e| (e.kind != preferred, e.kind != 0))
        else {
            break;
        };
        e.task = Task::Raid;
        e.path.clear();
        e.cursor = 0;
        e.repath = 0.;
    }
    s.battle.wave += 1;
    s.battle.timer = interval + next_random(&mut s.battle) * 20.;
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
    let ready = b.enemies.iter().filter(|e| e.waiting()).count();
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
        town.recruit.map_or(-1., |r| r.0 as f32),
        b.wave as f32,
    ]);
    for e in &b.enemies {
        let row = match e.task {
            Task::Study => [21., 0., 0., 1.],
            Task::Marker => [15., 0., 0., 1.],
            Task::Labor(_) | Task::Forming if town.defeated => [0., 0., 0., 1.],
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
                    academy::STEAM => 18.,
                    academy::ARMOR => 19.,
                    _ => 23.,
                };
                [
                    phase,
                    0.,
                    0.,
                    academy::project_progress(&town.academy, tech),
                ]
            }
            Task::Site(_) if e.kind == OUTPOST && town.hiring.is_some() => {
                [12., 0., 0., town.hiring.unwrap()]
            }
            Task::Site(_) if town.recruit.is_some_and(|(k, _)| e.kind == recruit_site(k)) => {
                [12., 0., 0., town.recruit.unwrap().1]
            }
            Task::Forming => [14., 0., 0., 1.],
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
