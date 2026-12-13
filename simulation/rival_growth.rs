//! Additional districts use the normal paid construction queue. The original
//! district and age progression get first claim on scarce resources.
use super::*;

// Preferred plots relative to the original town center. Keep the wide end
// of the extension open for the airfield and the main gate approach clear.
const EXPANSION: &[(u32, f32, f32)] = &[
    (COLLIERY, 12., 44.),
    (TIMBER_MILL, -12., 24.),
    (FORESTER, -14., 44.),
    (EXCHANGE, 0., 56.),
    (FLATS, 12., 56.),
    (INFIRMARY, -14., 56.),
    (SIGNAL, 0., 68.),
    (OBSERVATORY, -14., 68.),
];

fn needed(s: &Simulation, kind: u32) -> bool {
    let t = &s.battle.town;
    // The clinic is available before the medicine upgrade.
    if kind == FORESTER {
        return t.age >= 5 && count(s, FORESTER) < 2;
    }
    can_build(&t.academy, t.age, building_kind(kind)) && site(s, kind).is_none()
}

pub(super) fn established(s: &Simulation) -> bool {
    s.battle.town.age < 3 || !EXPANSION.iter().any(|&(kind, _, _)| needed(s, kind))
}

pub(super) fn open_district(s: &mut Simulation) {
    if !s.battle.town.expanded {
        s.battle.town.expanded = true;
        s.battle.town.blocked_deposits = forts::blocked_plots(s);
    }
}
pub(super) fn expand(s: &mut Simulation) -> bool {
    let t = &s.battle.town;
    if t.age < 3 || t.next_expansion > 0. || !t.rebuild.is_empty() {
        return false;
    }
    let (x, z) = t.origin;
    let reserve = if t.research.is_none() && t.dev_limit != Some(t.age) {
        age_cost(t.age)
    } else {
        [0.; STOCK_COUNT]
    };
    // Retry an obstructed plot occasionally, never every frame.
    s.battle.town.next_expansion = 5.;
    for &(kind, dx, dz) in EXPANSION {
        let t = &s.battle.town;
        if !needed(s, kind) {
            continue;
        }
        let bill = cost(building_kind(kind));
        if (0..2).any(|i| t.stock[i] < reserve[i] + bill[i]) {
            continue;
        }
        open_district(s);
        let plot = if kind == TIMBER_MILL {
            site(s, FORESTER).map(|id| {
                let e = &s.battle.enemies[id];
                (e.x, e.z)
            })
        } else {
            None
        };
        if place(s, kind, plot.unwrap_or((x + dx, z + dz))) {
            return true;
        }
    }
    false
}

pub(super) fn extra_crew(s: &Simulation) -> usize {
    if !s.battle.town.expanded {
        return 0;
    }
    // The original crews become available as nearby deposits run out.
    // Count permanent jobs once and keep a small pool for hauling, building
    // and replacing losses, instead of hiring a second full set of workers.
    let stations: usize = s
        .battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && e.task == Task::Site(1.))
        .map(|e| match e.kind {
            FORESTER | COLLIERY => 3,
            SHAFT => (s.battle.town.mine_level + 1).min(4),
            STORAGE | EXCHANGE | INFIRMARY | SIGNAL => 1,
            TIMBER_MILL => 2,
            _ => 0,
        })
        .sum();
    let target = production::worker_target(s.battle.town.age);
    // Keep an Industrial field crew even before electricity frees up extra hands.
    let field = match s.battle.town.age {
        3..=5 => 3,
        _ => 0,
    };
    field.max((stations + 6).saturating_sub(target))
}

// Only trade a surplus for a shortage. Use the same lot sizes and delay as
// the player's exchange, including the guilds upgrade.
pub(super) fn trade(t: &mut Town, w: &mut Labor, dt: f32) {
    let target = stock_goal(t);
    let Some(export) = (0..STOCK_COUNT)
        .filter(|&i| t.stock[i] >= target[i] + workplaces::LOTS[i])
        .max_by(|&a, &b| (t.stock[a] - target[a]).total_cmp(&(t.stock[b] - target[b])))
    else {
        return;
    };
    let Some(import) = (0..STOCK_COUNT)
        .filter(|&i| t.stock[i] + workplaces::IMPORTS[i] <= target[i])
        .max_by(|&a, &b| (target[a] - t.stock[a]).total_cmp(&(target[b] - t.stock[b])))
    else {
        return;
    };
    w.progress += dt
        / if t.academy.knows(academy::GUILDS) {
            9.
        } else {
            12.
        };
    if w.progress >= 1. {
        t.stock[export] -= workplaces::LOTS[export];
        t.stock[import] += workplaces::IMPORTS[import];
        w.progress = 0.;
    }
}

pub(super) fn drop_off(s: &Simulation, id: usize, home: usize) -> usize {
    let Some(store) = site(s, STORAGE).filter(|&i| s.battle.enemies[i].task == Task::Site(1.))
    else {
        return home;
    };
    let worker = &s.battle.enemies[id];
    let distance = |i: usize| {
        let b = &s.battle.enemies[i];
        (worker.x - b.x).hypot(worker.z - b.z - 4.9)
    };
    if s.battle.enemies[home].hp <= 0. || distance(store) < distance(home) {
        store
    } else {
        home
    }
}

pub(super) fn sawyers(s: &Simulation, lodge: usize) -> u8 {
    let Some(id) = site(s, TIMBER_MILL) else {
        return 0;
    };
    let a = &s.battle.enemies[lodge];
    let b = &s.battle.enemies[id];
    if (a.x - b.x).hypot(a.z - b.z) <= workplaces::MILL_REACH {
        staff(s, TIMBER_MILL) as u8
    } else {
        0
    }
}
