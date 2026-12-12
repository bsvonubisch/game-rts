//! The eastern settlement spends resources hauled from the same world as the
//! player. Workers, sites and recruits keep regular enemy IDs throughout.
use super::*;

pub(super) const HOUSE: u32 = 10;
pub(super) const YARD: u32 = 11;
const LOAD: f32 = 16.;
pub(super) const HALL: u32 = 12;
pub(super) const STABLE: u32 = 13;
const WORKSHOP: u32 = 14;
pub(super) const COLLEGE: u32 = 15;
const METALWORKS: u32 = 16;
pub(super) const PLANT: u32 = 17;
const RAW: usize = 6;
// The rival has at most eight gatherers. Use the same materials, unlock
// order and research times with a budget scaled for that smaller workforce.
fn advancement(age: u32) -> [f32; RAW] {
    let cost = age_cost(age);
    std::array::from_fn(|i| if i < 4 { (cost[i] / 8.).ceil() } else { 0. })
}
const WORKER_COST: [f32; 2] = [16., 4.];
const HOUSE_COST: [f32; 2] = [16., 6.];
const YARD_COST: [f32; 2] = [24., 14.];

#[derive(Default)]
pub(super) struct Town {
    home: Option<usize>,
    defeated: bool,
    stock: [f32; RAW],
    metal: f32,
    smelting: f32,
    study: f32,
    pub(super) age: u32,
    age_time: f32,
    research: Option<f32>,
    hiring: Option<f32>,
    planning: f32,
    recruit: Option<(u32, f32)>,
    pub output: Vec<f32>,
}
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Task {
    Raid,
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
    Depot,
}
impl Raider {
    pub(super) fn deployed(&self) -> bool {
        self.hp > 0. && matches!(self.task, Task::Raid | Task::Guard)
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
fn can_pay<const N: usize>(s: &Simulation, cost: [f32; N]) -> bool {
    (0..N).all(|i| s.battle.town.stock[i] + 0.001 >= cost[i])
}
fn pay<const N: usize>(s: &mut Simulation, cost: [f32; N]) {
    for (v, c) in s.battle.town.stock.iter_mut().zip(cost) {
        *v = (*v - c).max(0.);
    }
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
        for dx in [0., -2., 2.] {
            let p = nearest(&s.blocked, x + dx, z + 5.4);
            insert_enemy(s, 1, p, Task::Labor(Labor::default()));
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
        YARD => town.recruit = None,
        _ => {}
    }
}
fn completed(s: &Simulation, kind: u32) -> bool {
    site(s, kind).is_some_and(|id| s.battle.enemies[id].task == Task::Site(1.))
}
fn workforce(s: &Simulation) -> usize {
    s.battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && e.kind == 1)
        .count()
}

// Only the timing of the next ambition responds to the player. A town
// still needs its previous age's infrastructure, goods and time to advance.
fn develop(s: &mut Simulation, home: usize) {
    if s.battle.enemies[home].task != Task::Site(1.) {
        return;
    }
    let (x, z) = (s.battle.enemies[home].x, s.battle.enemies[home].z);
    let town = &s.battle.town;
    let age = town.age;
    let expand = age > 0 || town.age_time >= 55. || s.age > 0 && town.age_time >= 30.;
    for (kind, cost, p) in [
        (HOUSE, HOUSE_COST, (x + 10., z + 2.)),
        (YARD, YARD_COST, (x - 12., z)),
        (HALL, [32., 16.], (x, z - 12.)),
        (STABLE, [32., 12.], (x - 12., z - 12.)),
        (COLLEGE, [48., 24.], (x + 10., z + 12.)),
        (WORKSHOP, [40., 20.], (x + 10., z - 12.)),
        (METALWORKS, [45., 35.], (x, z + 14.)),
        (PLANT, [60., 45.], (x - 12., z + 14.)),
    ] {
        if (kind == HALL && !expand)
            || (kind == PLANT && town.study < steam_time())
            || age < building_age(building_kind(kind))
        {
            break;
        }
        if let Some(id) = site(s, kind) {
            if s.battle.enemies[id].task != Task::Site(1.) {
                return;
            }
        } else {
            if can_pay(s, cost) && foundation(s, kind, p).is_some() {
                pay(s, cost)
            }
            return;
        }
    }
    if age >= LAST_AGE || (age == 4 && s.battle.town.metal < metal_bill()) {
        return;
    }
    let cost = advancement(age);
    let wait = if age < s.age {
        40.
    } else {
        90. + age as f32 * 40.
    };
    if age <= s.age
        && s.battle.town.age_time >= wait
        && s.battle.town.research.is_none()
        && completed(s, HALL)
        && can_pay(s, cost)
    {
        pay(s, cost);
        if age == 4 {
            s.battle.town.metal -= metal_bill();
        }
        s.battle.town.research = Some(0.);
    }
}

// The same conversion as the player's smelter. Leave the raw iron
// portion of the advancement bill untouched once it has been gathered.
fn industry(s: &mut Simulation, dt: f32) {
    let age = s.battle.town.age;
    if age < 4 {
        return;
    }
    if completed(s, METALWORKS) {
        let town = &mut s.battle.town;
        let target = if age == 4 {
            if town.research.is_some() {
                0.
            } else {
                metal_bill()
            }
        } else {
            30.
        };
        if town.stock[3] >= 10. && town.metal < target {
            town.smelting += dt;
            if town.smelting >= 10. {
                town.stock[3] -= 10.;
                town.metal += 5.;
                town.smelting = 0.;
            }
        }
    }
    if age == LAST_AGE && completed(s, COLLEGE) {
        let town = &mut s.battle.town;
        town.study = (town.study + dt).min(steam_time() + armor_time());
    }
}
fn steam_time() -> f32 {
    academy::project_seconds(academy::STEAM)
}
fn armor_time() -> f32 {
    academy::project_seconds(academy::ARMOR)
}
fn metal_bill() -> f32 {
    (age_cost(4)[METAL] / 8.).ceil()
}

fn grow(s: &mut Simulation, grid: &Navigation, home: usize, dt: f32) {
    if !completed(s, OUTPOST) {
        return;
    }
    s.battle.town.age_time += dt;
    industry(s, dt);
    if completed(s, HALL) {
        let town = &mut s.battle.town;
        if let Some(progress) = &mut town.research {
            *progress += dt / age_seconds(town.age);
            if *progress >= 1. {
                town.age += 1;
                town.age_time = 0.;
                town.research = None;
            }
        }
    }
    if !completed(s, HOUSE) {
        return;
    }
    if s.battle.town.hiring.is_none() {
        if workforce(s) >= 3 + s.battle.town.age as usize || !can_pay(s, WORKER_COST) {
            return;
        }
        pay(s, WORKER_COST);
        s.battle.town.hiring = Some(0.);
    }
    let progress = s.battle.town.hiring.as_mut().unwrap();
    *progress = (*progress + dt / 10.).min(1.);
    if *progress < 1. {
        return;
    }
    if let Some(p) = open_exit(s, grid, home) {
        insert_enemy(s, 1, p, Task::Labor(Labor::default()));
        s.battle.town.hiring = None;
    }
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
    let base = &s.battle.enemies[home];
    // Balance deliveries roughly two parts timber to one part stone. Include
    // en-route loads so three idle workers do not all choose the same tree.
    let mut supplies = s.battle.town.stock;
    for e in &s.battle.enemies {
        if e.hp <= 0. {
            continue;
        }
        if let Task::Labor(w) = e.task {
            if let Some(JobSite::Resource(i)) = w.goal {
                supplies[s.resources[i].kind] += LOAD
            } else if w.amount > 0. {
                supplies[w.cargo] += w.amount
            }
        }
    }
    let town = &s.battle.town;
    let mut reserve = advancement(town.age);
    reserve[0] = 112. + 32. * town.age as f32;
    reserve[1] = reserve[1].max(56. + 16. * town.age as f32);
    if town.age == 4 {
        reserve[3] += 2. * (metal_bill() - town.metal).max(0.);
    }
    if town.age == LAST_AGE {
        reserve[3] = 2. * (30. - town.metal).max(0.);
        reserve[5] = 48.;
    }
    // Once advancement is paid, do not send a second party to the same ore.
    if town.research.is_some() {
        reserve[2..].fill(0.);
    }
    if (0..RAW).all(|i| supplies[i] + 0.001 >= reserve[i]) {
        return None;
    }
    let preferred = if supplies[0] >= 32. && supplies[1] >= 16. {
        (2..RAW).find(|&i| supplies[i] + 0.001 < reserve[i])
    } else {
        None
    }
    .unwrap_or(usize::from(supplies[0] > 2. * supplies[1]));
    let mut candidates: Vec<_> = s
        .resources
        .iter()
        .enumerate()
        .filter_map(|(i, r)| {
            if r.kind >= reserve.len()
                || r.x < 37.
                || r.remaining <= 0.001
                || supplies[r.kind] + 0.001 >= reserve[r.kind]
            {
                return None;
            }
            let d = (r.x - base.x).hypot(r.z - base.z);
            (d < 65.).then_some((r.kind != preferred, d, i))
        })
        .collect();
    candidates.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| a.1.total_cmp(&b.1)));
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
                move_raider(e, grid, dt);
                if e.path.is_empty() {
                    e.repath = 0.2;
                }
            }
        } else {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - e.x).atan2(z - e.z);
            match goal {
                JobSite::Construction(i) => {
                    if let Task::Site(ref mut progress) = s.battle.enemies[i].task {
                        *progress = (*progress + dt / 10.).min(1.);
                        w.working = true;
                        if *progress >= 1. {
                            w.goal = None;
                        }
                    }
                }
                JobSite::Resource(i) => {
                    let r = &mut s.resources[i];
                    let take = (4. * dt).min(LOAD - w.amount).min(r.remaining);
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
                    if w.amount >= LOAD - 0.001 || s.resources[i].remaining == 0. {
                        w.goal = None
                    }
                }
                JobSite::Depot => {
                    if s.battle.enemies[home].task == Task::Site(1.) {
                        s.battle.town.stock[w.cargo] += w.amount;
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
        2 => STABLE,
        RAM => WORKSHOP,
        _ => YARD,
    }
}
fn vehicle_ready(s: &Simulation) -> bool {
    let t = &s.battle.town;
    t.age == LAST_AGE
        && t.study >= steam_time() + armor_time()
        && t.metal >= 15.
        && t.stock[5] >= 5.
        && completed(s, PLANT)
        && !s
            .battle
            .enemies
            .iter()
            .any(|e| e.hp > 0. && e.kind == MOTOR)
}
fn train(s: &mut Simulation, grid: &Navigation, dt: f32, ready: usize) {
    let Some(yard) = site(s, YARD) else { return };
    if s.battle.enemies[yard].task != Task::Site(1.)
        || !site(s, HOUSE).is_some_and(|i| s.battle.enemies[i].task == Task::Site(1.))
    {
        return;
    }
    if s.battle.town.recruit.is_none() {
        let t = &s.battle.town;
        let kind = match wave_kind(t.age, ready) {
            _ if vehicle_ready(s) => MOTOR,
            2 if !completed(s, STABLE) => 0,
            RAM if !completed(s, WORKSHOP) => 3,
            kind => kind,
        };
        let price = match kind {
            MOTOR => [30., 0.],
            2 => [24., 12.],
            RAM => [36., 18.],
            3 => [20., 8.],
            _ => [16., 8.],
        };
        // Protect advancement from a steady stream of reinforcement orders.
        if t.age < s.age && t.research.is_none() && completed(s, HALL) && s.battle.wave > 0 {
            let cost = advancement(t.age);
            if !can_pay(s, [price[0] + cost[0], price[1] + cost[1]]) {
                return;
            }
        }
        if !can_pay(s, price) {
            return;
        }
        pay(s, price);
        if kind == MOTOR {
            s.battle.town.metal -= 15.;
            s.battle.town.stock[5] -= 5.;
        }
        s.battle.town.recruit = Some((kind, 0.));
    }
    let (kind, progress) = s.battle.town.recruit.as_mut().unwrap();
    *progress = (*progress + dt / if *kind == RAM { 11. } else { 7. }).min(1.);
    if *progress < 1. {
        return;
    }
    let kind = *kind;
    let source = recruit_site(kind);
    let Some(origin) = site(s, source) else {
        return;
    };
    if !completed(s, source) {
        return;
    }
    let b = &s.battle.enemies[yard];
    let (x, z) = (b.x, b.z);
    let Some(exit) = open_exit(s, grid, origin) else {
        return;
    };
    let slot = (
        x - 6. - (ready / 3) as f32 * 2.,
        z + (ready % 3) as f32 * 2.,
    );
    let Some(path) = route(grid, exit, slot) else {
        return;
    };
    let id = insert_enemy(s, kind, exit, Task::Forming);
    s.battle.enemies[id].path = path;
    s.battle.town.recruit = None;
}

// Place foundations before combat copies the navigation grid for this tick.
pub(super) fn plan(s: &mut Simulation, dt: f32) {
    if !s.battle.enabled || s.battle.town.defeated {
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
    if !s.battle.enabled || s.battle.town.defeated {
        return;
    }
    let Some(home) = s.battle.town.home else {
        return;
    };
    for i in 0..s.battle.enemies.len() {
        let e = &s.battle.enemies[i];
        if e.hp <= 0. {
            continue;
        }
        match e.task {
            Task::Labor(w) => labor(s, grid, i, home, w, dt),
            Task::Forming => move_raider(&mut s.battle.enemies[i], grid, dt),
            _ => {}
        }
    }
    grow(s, grid, home, dt);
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
        let threat = s.units.iter().any(|u| {
            sees_unit(guard.kind, (guard.x, guard.z), u)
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
    if s.battle
        .enemies
        .iter()
        .any(|e| e.hp > 0. && e.task == Task::Guard)
    {
        return;
    }
    // Home reserves defend the settlement without enlarging early raids.
    let pressure = s.age.min(s.battle.town.age);
    let (size, limit, interval) = formation(pressure, s.battle.wave);
    let active = s.battle.enemies.iter().filter(|e| e.deployed()).count();
    let ready = s.battle.enemies.iter().filter(|e| e.waiting()).count();
    let target = size.min(limit.saturating_sub(active));
    if ready < target + pressure.min(3) as usize
        || s.battle.town.recruit.is_some()
        || vehicle_ready(s)
    {
        train(s, grid, dt, ready);
    }
    if (pressure == 0 && active > 0) || target == 0 {
        return;
    }
    s.battle.timer -= dt;
    if s.battle.timer > 0. || ready == 0 || (ready < target && s.battle.timer > -20.) {
        return;
    }
    // The factory gets one reserve slot even when all deployed slots are full.
    // Send that vehicle with the next wave without exceeding the raid cap.
    let mut slots = target;
    for motor in [true, false] {
        for e in &mut s.battle.enemies {
            if slots == 0 {
                break;
            }
            if e.waiting() && (e.kind == MOTOR) == motor {
                e.task = Task::Raid;
                e.path.clear();
                e.cursor = 0;
                e.repath = 0.;
                slots -= 1;
            }
        }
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
            Task::Marker => [15., 0., 0., 1.],
            Task::Labor(_) | Task::Forming if town.defeated => [0., 0., 0., 1.],
            Task::Labor(w) => {
                let phase = match w.goal {
                    Some(JobSite::Construction(_)) if w.working => 6.,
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
            Task::Site(_) if e.kind == METALWORKS && town.smelting > 0. => {
                [17., town.metal, 0., town.smelting / 10.]
            }
            Task::Site(_)
                if e.kind == COLLEGE
                    && town.age == LAST_AGE
                    && town.study < steam_time() + armor_time() =>
            {
                if town.study < steam_time() {
                    [18., 0., 0., town.study / steam_time()]
                } else {
                    [19., 0., 0., (town.study - steam_time()) / armor_time()]
                }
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
