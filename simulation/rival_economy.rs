//! The AI chooses what to buy. The shared player rules decide what it
//! costs, when it unlocks and how fast a staffed building can produce it.
use super::*;

pub(crate) fn roster(kind: u32, age: u32) -> u32 {
    match kind {
        super::super::air::RIVAL_DRONE => DRONE,
        UNIT_BASE.. => contemporary(kind - UNIT_BASE, age),
        MOTOR => CARRIAGE,
        RAM if age >= 6 => HEAVY,
        SCHOLAR => RESEARCHER,
        _ => contemporary(kind, age),
    }
}

pub(super) fn afford(t: &Town, bill: &[f32]) -> bool {
    t.stock
        .iter()
        .zip(bill)
        .all(|(have, need)| *have + 0.001 >= *need)
}
pub(super) fn spend(t: &mut Town, bill: &[f32]) {
    for (stock, price) in t.stock.iter_mut().zip(bill) {
        *stock = (*stock - price).max(0.);
    }
}
pub(super) fn count(s: &Simulation, kind: u32) -> usize {
    s.battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && e.kind == kind)
        .count()
}
pub(super) fn beds(s: &Simulation) -> usize {
    s.battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && matches!(e.kind, HOUSE | FLATS) && e.task == Task::Site(1.))
        .map(|e| housing_places(building_kind(e.kind), &s.battle.town.academy))
        .sum()
}
pub(super) fn population(s: &Simulation) -> usize {
    s.battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && !matches!(e.task, Task::Marker | Task::Practice | Task::Site(_)))
        .count()
}
fn reserved(s: &Simulation) -> usize {
    let t = &s.battle.town;
    population(s)
        + usize::from(t.recruit.is_some())
        + usize::from(t.flight_order.is_some())
        + usize::from(t.hiring.is_some())
        + usize::from(t.teaching.is_some())
}
pub(in crate::combat) fn scout_flight(s: &mut Simulation) -> Option<(f32, f32)> {
    if reserved(s) >= beds(s)
        || s.battle
            .enemies
            .iter()
            .any(|e| e.hp > 0. && e.kind == air::RIVAL_DRONE)
    {
        return None;
    }
    if !s
        .battle
        .enemies
        .iter()
        .any(|e| e.hp > 0. && e.kind == 2 && e.task == Task::Raid && e.objective == 0)
    {
        return None;
    }
    let field = &s.battle.enemies[site(s, AIRFIELD)?];
    if field.task != Task::Site(1.) {
        return None;
    }
    let at = (field.x, field.z);
    let town = &mut s.battle.town;
    let bill = recruit_price(DRONE, town.age, &town.academy);
    if !afford(town, &bill) {
        return None;
    }
    spend(town, &bill);
    Some(at)
}
pub(super) fn place(s: &mut Simulation, kind: u32, p: (f32, f32)) -> bool {
    let bill = cost(building_kind(kind));
    if !afford(&s.battle.town, &bill) {
        return false;
    }
    let Some(id) = foundation(s, kind, p) else {
        return false;
    };
    if kind == OUTPOST {
        s.battle.town.home = Some(id);
    }
    spend(&mut s.battle.town, &bill);
    true
}
pub(super) fn worker_target(age: u32) -> usize {
    [7, 10, 14, 17, 20, 22, 24][age as usize]
}

const TOWN_PLAN: &[(u32, f32, f32)] = &[
    (YARD, -12., 0.),
    (HALL, 0., -12.),
    (STABLE, -12., -12.),
    (COLLEGE, 0., 14.),
    (FORESTER, 0., 26.),
    (WORKSHOP, -12., 12.),
    (SHAFT, -14., -42.),
    (METALWORKS, -6., -28.),
    (MILL, -14., -22.),
    (STORAGE, -14., -54.),
    (PLANT, 6., -28.),
    (AIRFIELD, -2., forts::OUTER_WALL as f32 - 12.),
    (POWER_SITE, 6., -40.),
    (AIR_GUARD, 0., 44.),
    (SILO_SITE, 12., 68.),
    (OIL_SITE, 16., -30.),
];

pub(super) fn built_up(s: &Simulation) -> bool {
    let t = &s.battle.town;
    count(s, 1) >= worker_target(t.age) + growth::extra_crew(s)
        && TOWN_PLAN.iter().all(|&(kind, _, _)| {
            (kind == FORESTER && t.age == 0)
                || building_age(building_kind(kind)) > t.age
                || completed(s, kind)
        })
        && (t.age < 2 || !workplaces::upgrade_unlocked(t.mine_level, t.age))
}
pub(super) fn develop(s: &mut Simulation, home: usize) {
    let (x, z) = s.battle.town.origin;
    let age = s.battle.town.age;
    if s.battle
        .enemies
        .iter()
        .any(|e| e.hp > 0. && matches!(e.task,Task::Site(p) if p<1.))
    {
        return;
    }
    for index in 0..s.battle.town.rebuild.len() {
        let (kind, (x, z, angle)) = s.battle.town.rebuild[index];
        // An occupied breach is still the only useful place for this wall.
        let placed = if forts::is_defense(kind) || building_kind(kind) == KEEP {
            forts::restore(s, home, kind, x, z, angle)
        } else {
            place(s, kind, (x, z))
        };
        if placed {
            s.battle.town.rebuild.remove(index);
            return;
        }
        // Keep saving for the lost structure. If a plot is obstructed,
        // try the next replacement instead of stalling the entire queue.
        if kind == OUTPOST || !afford(&s.battle.town, &cost(building_kind(kind))) {
            return;
        }
    }
    // Leave room for queued troops and researchers, including the next wave.
    let homes = count(s, HOUSE);
    if beds(s) <= reserved(s) && !s.battle.town.rebuild.iter().any(|(k, _)| *k == HOUSE) {
        let flats = age == LAST_AGE && can_build(&s.battle.town.academy, age, APARTMENT);
        let kind = if flats { FLATS } else { HOUSE };
        if !afford(&s.battle.town, &cost(building_kind(kind))) {
            return;
        }
        let mut plot = (x + 10., z + [2., -10., 14., -22., 26., -34.][homes.min(5)]);
        if flats && count(s, FLATS) > 0 {
            if s.battle.town.districts == 0 {
                growth::annex(s);
            }
            if s.battle.town.districts > 0 {
                plot = (x + 10., z - 46. - 40. * s.battle.town.districts as f32);
            }
        }
        if place(s, kind, plot) {
            return;
        }
        // A blocked housing plot must not starve the rest of the queue.
    }
    if age == LAST_AGE {
        growth::open_district(s);
    }
    for &(kind, dx, dz) in TOWN_PLAN {
        if (kind == FORESTER && age == 0)
            || completed(s, kind)
            || s.battle.town.rebuild.iter().any(|(k, _)| *k == kind)
            || !can_build(&s.battle.town.academy, age, building_kind(kind))
        {
            continue;
        }
        let plot = if kind == STORAGE {
            site(s, SHAFT).map(|id| {
                let mine = &s.battle.enemies[id];
                (mine.x, mine.z - 10.)
            })
        } else {
            None
        };
        if !afford(&s.battle.town, &cost(building_kind(kind)))
            || place(s, kind, plot.unwrap_or((x + dx, z + dz)))
        {
            return;
        }
    }
    if completed(s, SHAFT) {
        let town = &mut s.battle.town;
        if let Some(bill) = workplaces::UPGRADE_COSTS.get(town.mine_level) {
            if workplaces::upgrade_unlocked(town.mine_level, age) && afford(town, bill) {
                spend(town, bill);
                town.mine_level += 1;
            }
        }
    }
    let town = &mut s.battle.town;
    if age < town.dev_limit.unwrap_or(LAST_AGE) && town.research.is_none() {
        let bill = age_cost(age);
        if afford(town, &bill) {
            spend(town, &bill);
            town.research = Some(0.);
        }
    }
    if !growth::expand(s) {
        forts::build(s, home);
    }
}

// Use the same price, reserve, departure timer and emergency traction as a human.
pub(super) fn overseas(s: &mut Simulation, dt: f32) {
    let owner = s.battle.active;
    let t = &mut s.battle.town;
    if t.age < 5 || !t.academy.knows(academy::RAIL) {
        return;
    }
    let sites = &s.battle.enemies;
    if t.freight.contract.is_none() && t.stock[0] >= 420. && t.stock[1] >= 180. {
        if let Some(id) = sites.iter().position(|b| {
            b.owner == owner && b.kind == TERMINAL && b.hp > 0. && b.task == Task::Site(1.)
        }) {
            let from = if t.stock[1] > t.stock[0] { 1 } else { 0 };
            let to = if t.stock[3] < 100. { 3 } else { 6 };
            t.freight.install(
                freight::Contract {
                    site: id,
                    from,
                    to,
                    reserve: 300,
                    running: true,
                    feeder: false,
                },
                &mut t.stock,
                false,
            );
        }
    }
    let mut obstruction = 0;
    if let Some(c) = t.freight.contract {
        let b = &sites[c.site];
        if b.owner != owner || b.kind != TERMINAL || b.hp <= 0. {
            t.freight.remove(c.site, &mut t.stock);
        } else if b.hp < building_health(DEPOT) * 0.5 || b.task != Task::Site(1.) {
            obstruction = 5;
        } else if c.feeder
            && !sites.iter().any(|r| {
                r.kind == RAIL_TILE
                    && r.owner == owner
                    && r.hp >= building_health(TRACK) * 0.5
                    && r.task == Task::Site(1.)
                    && (r.x - b.x).hypot(r.z - b.z) <= 10.
            })
        {
            obstruction = 6;
        }
    }
    t.freight
        .advance(&mut t.stock, t.age, &mut t.energy, obstruction, dt);
}

pub(super) fn project(t: &Town, harbor: bool) -> Option<u64> {
    if let Some(i) = t.academy.active() {
        return Some(1u64 << i);
    }
    [
        academy::FORESTRY,
        academy::TRAILS,
        academy::PROSPECTING,
        academy::APPRENTICESHIP,
        academy::HOISTS,
        academy::FRAMING,
        academy::ARTILLERY,
        academy::REFINING,
        academy::STEAM,
        academy::ARMOR,
        academy::CHARTER,
        academy::URBAN,
        academy::TELEGRAPH,
        academy::MECHANIZED,
        academy::ORGANIZATION,
        academy::ASSEMBLY,
        academy::METALLURGY,
        academy::GRID_CONTROL,
        academy::HEAVY,
        academy::DRILLING,
        academy::OFFSHORE,
    ]
    .into_iter()
    .chain(
        [academy::BOATBUILDING, academy::SHIPWRIGHTS]
            .into_iter()
            .filter(|_| harbor),
    )
    .chain(
        [
            academy::RAIL,
            academy::MEDICINE,
            academy::WHEELS,
            academy::GUILDS,
            academy::FLAK,
            academy::SHELLS,
            academy::VOLLEY,
            academy::BODKIN,
            academy::BREACH,
            academy::BRACING,
        ]
        .into_iter()
        .filter(|&p| {
            t.dev_limit.is_none()
                && (p < academy::BRACING
                    || t.research.is_none()
                        && t.age >= 2
                        && (t.age != 5 || t.academy.knows(academy::ARMOR)))
        }),
    )
    .find(|&tech| !t.academy.knows(tech) && academy::available(t.age) & tech != 0)
}

pub(super) fn stock_goal(t: &Town) -> [f32; STOCK_COUNT] {
    let mut goal = if t.research.is_none() {
        age_cost(t.age)
    } else {
        // While the hall advances, use spare hands to prepare the next material bill.
        age_cost(t.age + 1).map(|amount| amount * 0.5)
    };
    // Hold working capital above the next age bill for housing and recruits.
    goal[0] += 320.;
    goal[1] += if t.expanded { 480. } else { 240. };
    if t.age == 5 && t.research.is_some() {
        goal[0] += cost(AIRPORT)[0];
        goal[1] += cost(AIRPORT)[1];
    }
    if t.age >= 6 {
        let bill = cost(ICBM);
        goal[0] += bill[0];
        goal[1] += bill[1] + cost(AIRPORT)[1];
    }
    if t.age == 1 {
        goal[2] += 100.;
    }
    if t.age >= 2 {
        goal[3] += 160.;
    }
    if t.age >= 4 {
        goal[POWDER] = if t.age == LAST_AGE { 200. } else { 50. };
    }
    if t.age >= 5 {
        goal[METAL] += if t.age == LAST_AGE { 400. } else { 90. };
        goal[COAL] += 60.;
    }
    goal
}
// Map IDs differ from stock IDs for sulfur and coal. Count raw inputs once,
// including cargo already on the way to the storehouse.
pub(super) fn supplies_needed(s: &Simulation) -> [f32; RAW] {
    let t = &s.battle.town;
    let goal = stock_goal(t);
    let mut needs = [
        goal[0],
        goal[1],
        goal[2],
        goal[3] + 2. * (goal[METAL] - t.stock[METAL]).max(0.),
        2. * (goal[POWDER] - t.stock[POWDER]).max(0.),
        goal[COAL],
    ];
    for (i, n) in needs.iter_mut().enumerate() {
        *n -= t.stock[raw_stock(i)];
    }
    for e in &s.battle.enemies {
        if e.hp <= 0. {
            continue;
        }
        if let Task::Labor(w) = e.task {
            if let Some(JobSite::Resource(i)) = w.goal {
                needs[s.resources[i].kind] -= WORKER_LOAD;
            } else if w.amount > 0. {
                if w.cargo >= RAW {
                    let load = workplaces::MINE_LOADS[w.cargo - RAW];
                    for (i, n) in needs.iter_mut().enumerate() {
                        *n -= load[raw_stock(i)];
                    }
                } else {
                    needs[w.cargo] -= w.amount;
                }
            }
        }
    }
    // Share early trips between materials instead of exhausting the largest
    // shortfall before bringing home any stone or ore.
    for (n, target) in needs.iter_mut().zip([
        goal[0],
        goal[1],
        goal[2],
        goal[3] + 2. * goal[METAL],
        2. * goal[POWDER],
        goal[COAL],
    ]) {
        *n /= target.max(1.);
    }
    needs
}
pub(super) fn jobs(t: &Town, kind: u32) -> usize {
    let goal = stock_goal(t);
    match kind {
        // Keep field crews on nearby deposits while the town is expanding.
        FORESTER => {
            if t.age >= 5 {
                3
            } else {
                1
            }
        }
        COLLIERY => 3,
        TIMBER_MILL => 2,
        EXCHANGE => 1,
        TERMINAL if t.local.active => 2,
        SHAFT => {
            let short = t.stock[1] < goal[1] || t.stock[3] < goal[3];
            (t.mine_level + 1).min(if short || t.age >= 5 { 4 } else { 2 })
        }
        METALWORKS if t.stock[METAL] < goal[METAL] && t.stock[3] >= 10. => 3,
        MILL if t.stock[POWDER] < goal[POWDER] && t.stock[SULFUR] >= 10. => 1,
        _ => 0,
    }
}
pub(super) fn staff(s: &Simulation, kind: u32) -> usize {
    let Some(i) = site(s, kind) else { return 0 };
    staff_at(s, i)
}
pub(super) fn staff_at(s: &Simulation, i: usize) -> usize {
    s.battle
        .enemies
        .iter()
        .filter(|e| {
            e.hp > 0.
                && matches!(e.task,Task::Labor(w) if w.working && w.goal==Some(JobSite::Work(i)))
        })
        .count()
}
fn industry(s: &mut Simulation, dt: f32) {
    for (kind, slot) in [(METALWORKS, 0), (MILL, 1)] {
        if !completed(s, kind) {
            continue;
        }
        let n = staff(s, kind).min(jobs(&s.battle.town, kind));
        let t = &mut s.battle.town;
        for progress in &mut t.processing[slot][..n] {
            workplaces::refine(
                &mut t.stock,
                &t.academy,
                building_kind(kind),
                progress,
                dt * t.energy.factor(building_kind(kind), &t.academy),
            );
        }
    }
    if let Some(i) = site(s, COLLEGE).filter(|_| completed(s, COLLEGE)) {
        let a = &s.battle.enemies[i];
        let staff = s
            .battle
            .enemies
            .iter()
            .filter(|e| e.hp > 0. && e.task == Task::Study && (e.x - a.x).hypot(e.z - a.z) <= 12.)
            .count();
        let port = naval::has_port(s, s.battle.active);
        let town = &mut s.battle.town;
        if let Some(tech) = project(town, port) {
            academy::pursue(&mut town.academy, town.age, tech);
        }
        let rate = town.energy.factor(ACADEMY, &town.academy);
        academy::progress(&mut town.academy, staff as u32, dt * rate);
    }
}
pub(super) fn order(s: &mut Simulation, kind: u32) -> bool {
    let town = &s.battle.town;
    let role = roster(kind, town.age);
    let source = recruit_site(kind, town.age);
    if town
        .rebuild
        .first()
        .is_some_and(|(k, _)| !afford(town, &cost(building_kind(*k))))
        && (kind != 1 || count(s, 1) > 0)
        || !completed(s, source)
        || !trains(building_kind(source), role, town.age)
        || !academy::can_train(&town.academy, town.age, role)
        || reserved(s) >= beds(s)
    {
        return false;
    }
    let price = recruit_price(role, town.age, &town.academy);
    if !afford(town, &price) {
        return false;
    }
    spend(&mut s.battle.town, &price);
    true
}

fn hire(s: &mut Simulation, grid: &Navigation, kind: u32, dt: f32) {
    let source = recruit_site(kind, s.battle.town.age);
    let Some(origin) = site(s, source).filter(|_| completed(s, source)) else {
        return;
    };
    let t = &s.battle.town;
    let pending = if kind == 1 { t.hiring } else { t.teaching };
    if pending.is_none() {
        let limit = if kind == 1 {
            worker_target(t.age) + growth::extra_crew(s)
        } else if t.age >= 4 {
            2
        } else {
            1
        };
        if count(s, kind) >= limit || !order(s, kind) {
            return;
        }
    }
    if population(s) >= beds(s) {
        return;
    }
    let role = roster(kind, s.battle.town.age);
    let rate = training_rate(role, &s.battle.town.academy);
    let progress = (pending.unwrap_or_default() + dt * rate / duration(role)).min(1.);
    let mut next = Some(progress);
    if progress >= 1. {
        if let Some(exit) = open_exit(s, grid, origin) {
            let task = if kind == 1 {
                Task::Labor(Labor::default())
            } else {
                Task::Study
            };
            insert_enemy(s, kind, exit, task);
            next = None;
        }
    }
    let t = &mut s.battle.town;
    if kind == 1 {
        t.hiring = next;
    } else {
        t.teaching = next;
    }
}

pub(super) fn grow(s: &mut Simulation, grid: &Navigation, dt: f32) {
    industry(s, dt);
    if completed(s, HALL) && s.battle.town.dev_limit != Some(s.battle.town.age) {
        let t = &mut s.battle.town;
        if let Some(p) = &mut t.research {
            *p += dt / age_seconds(t.age);
            if *p >= 1. {
                t.age += 1;
                t.research = None;
                for e in &mut s.battle.enemies {
                    if e.hp > 0. && e.task != Task::Practice && !enemy_structure(e.kind) {
                        e.hp *= max_health(roster(e.kind, t.age))
                            / max_health(roster(e.kind, t.age - 1));
                    }
                }
            }
        }
    }
    hire(s, grid, 1, dt);
    hire(s, grid, SCHOLAR, dt);
}
pub(super) fn vehicle_ready(s: &Simulation) -> bool {
    let t = &s.battle.town;
    completed(s, PLANT)
        && academy::can_train(&t.academy, t.age, CARRIAGE)
        && count(s, MOTOR) == 0
        && afford(t, &recruit_price(CARRIAGE, t.age, &t.academy))
}
pub(super) fn train(s: &mut Simulation, grid: &Navigation, dt: f32, ready: usize) {
    let Some(yard) = site(s, YARD).filter(|_| completed(s, YARD)) else {
        return;
    };
    if s.battle.town.recruit.is_none() {
        let age = s.battle.town.age;
        let ready_count = |kind| {
            s.battle
                .enemies
                .iter()
                .filter(|e| e.waiting() && e.kind == kind)
                .count()
        };
        let melee = ready_count(0);
        let ranged = ready_count(3);
        // Replace missing roles before buying more of an already full rank.
        // In Modern, kind 0 now represents a stationary specialist. Keep
        // mobile troops in the majority, with room for paid replacements.
        let preferred = if age >= 6 {
            if ranged < 2 {
                3
            } else if s.battle.town.dev_limit.is_none()
                && s.battle.town.air_wave > 0
                && ready_count(UNIT_BASE + RPG) == 0
            {
                UNIT_BASE + RPG
            } else if s.battle.town.air_wave > 0
                && ready_count(UNIT_BASE + FLAK_TEAM) == 0
                && s.battle.town.academy.knows(academy::FLAK)
            {
                UNIT_BASE + FLAK_TEAM
            } else if ready_count(2) == 0 {
                2
            } else if ready_count(RAM) < 1 + ready / 6 {
                RAM
            } else if melee == 0 {
                0
            } else {
                3
            }
        } else if melee == 0
            || (age == 0 && melee < 2)
            || (s.age == 0 && s.battle.wave < 5 && melee < 3)
        {
            0
        } else if ranged == 0 {
            3
        } else if age >= 1 && ready_count(2) == 0 {
            2
        } else if age >= 2 && count(s, RAM) == 0 {
            RAM
        } else if melee < ranged {
            0
        } else {
            3
        };
        if let Some(kind) = [
            MOTOR,
            preferred,
            if age < 6 && melee < ranged { 0 } else { 3 },
            0,
            3,
        ]
        .into_iter()
        .find(|&kind| {
            (kind != MOTOR || vehicle_ready(s))
                && (age < 6 || kind != 0 || melee < 2)
                && order(s, kind)
        }) {
            s.battle.town.recruit = Some(ArmyOrder::new(kind, age));
        } else {
            return;
        }
    }
    let ArmyOrder {
        kind,
        progress,
        source,
    } = s.battle.town.recruit.unwrap();
    let Some(origin) = site(s, source).filter(|_| completed(s, source)) else {
        return;
    };
    if population(s) >= beds(s) {
        return;
    }
    let t = &s.battle.town;
    let role = roster(kind, t.age);
    let rate = training_rate(role, &t.academy);
    let power = t.energy.factor(building_kind(source), &t.academy);
    let progress = (progress + dt * rate * power / duration(role)).min(1.);
    s.battle.town.recruit = Some(ArmyOrder {
        kind,
        source,
        progress,
    });
    if progress < 1. {
        return;
    }
    let Some(exit) = open_exit(s, grid, origin) else {
        return;
    };
    let b = &s.battle.enemies[yard];
    let slot = (
        b.x + 5. + (ready / 5) as f32 * 1.5,
        b.z + (ready % 5) as f32 * 1.6,
    );
    let Some(path) = route(grid, exit, slot) else {
        return;
    };
    let id = insert_enemy(s, kind, exit, Task::Forming);
    s.battle.enemies[id].path = path;
    s.battle.town.recruit = None;
}

#[no_mangle]
pub extern "C" fn enemy_technologies() -> f64 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .map_or(0., |s| s.battle.town.academy.completed as f64)
    })
}
// Expose the same stock lookup as the player's for simulation audits.
#[no_mangle]
pub extern "C" fn enemy_stock(kind: u32) -> f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .and_then(|s| s.battle.town.stock.get(kind as usize))
            .copied()
            .unwrap_or_default()
    })
}
