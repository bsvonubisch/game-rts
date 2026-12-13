//! Additional districts use the normal paid construction queue. The original
//! district and age progression get first claim on scarce resources.
use super::*;

// Preferred plots relative to the original town center. Keep the wide end
// of the extension open for the airfield and the main gate approach clear.
const EXPANSION: &[(u32, f32, f32)] = &[
    (EXCHANGE, 12., 58.),
    (TIMBER_MILL, -12., 24.),
    (STORAGE, 2., 46.),
    (COLLIERY, 12., 46.),
    (FORESTER, -16., 44.),
    (FLATS, 0., 58.),
    (INFIRMARY, -12., 10.),
    (SIGNAL, -16., 56.),
    (AIRFIELD, -2., forts::OUTER_WALL as f32 - 12.),
    (OBSERVATORY, -16., 66.),
];

pub(super) fn expand(s: &mut Simulation) {
    let t = &s.battle.town;
    if t.age < 3 || t.dev_limit.is_some() || t.next_expansion > 0. || !t.rebuild.is_empty() {
        return;
    }
    let (x, z) = t.origin;
    let reserve = if t.research.is_none() {
        age_cost(t.age)
    } else {
        [0.; STOCK_COUNT]
    };
    // Retry an obstructed plot occasionally, never every frame.
    s.battle.town.next_expansion = 12.;
    for &(kind, dx, dz) in EXPANSION {
        let t = &s.battle.town;
        if !can_build(&t.academy, t.age, building_kind(kind))
            || (kind == INFIRMARY && !t.academy.knows(academy::MEDICINE))
            || (kind == FORESTER && (t.age < 5 || count(s, FORESTER) >= 2))
            || (kind != FORESTER && site(s, kind).is_some())
        {
            continue;
        }
        let bill = cost(building_kind(kind));
        if (0..2).any(|i| t.stock[i] < reserve[i] + bill[i]) {
            continue;
        }
        s.battle.town.expanded = true;
        let plot = if kind == TIMBER_MILL {
            site(s, FORESTER).map(|id| {
                let e = &s.battle.enemies[id];
                (e.x, e.z)
            })
        } else {
            None
        };
        if place(s, kind, plot.unwrap_or((x + dx, z + dz))) {
            return;
        }
    }
}

pub(super) fn extra_crew(s: &Simulation) -> usize {
    if !s.battle.town.expanded {
        return 0;
    }
    s.battle
        .enemies
        .iter()
        .filter(|e| e.hp > 0. && e.task == Task::Site(1.))
        .map(|e| match e.kind {
            COLLIERY => 3,
            STORAGE | EXCHANGE | INFIRMARY | SIGNAL => 1,
            TIMBER_MILL => 2,
            _ => 0,
        })
        .sum::<usize>()
        + 3 * count(s, FORESTER).saturating_sub(1)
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
