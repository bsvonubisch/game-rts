//! Developer catch-up runs only the eastern economy and mustering logic.
//! Never tick player orders, combat, the raid clock, or the match clock.
use super::*;

// Complete missing roles through the normal paid training queue. The
// usual army budget can be full while its last tower still needs a guard.
fn missing_role(s: &Simulation) -> Option<u32> {
    let age = s.battle.town.age;
    let mut field = [false; MOTOR as usize + 1];
    let mut stationed = 0;
    for e in s.battle.enemies.iter().filter(|e| e.hp > 0.) {
        match e.task {
            Task::Tower(_, _) | Task::ToTower(_, _) => stationed += 1,
            Task::Forming | Task::Raid | Task::Returning if e.kind <= MOTOR => {
                field[e.kind as usize] = true
            }
            _ => {}
        }
    }
    if !field[3]
        || stationed
            < forts::planned_towers(age).max(count(s, forts::LOOKOUT)) as u32
                * forts::crew(&s.battle.town)
            && !s.battle.enemies.iter().any(|e| e.kind == 3 && e.waiting())
    {
        return Some(3);
    }
    if !field[0] {
        return Some(0);
    }
    if age >= 1 && !field[2] {
        return Some(2);
    }
    if age >= 2 && !field[RAM as usize] {
        return Some(RAM);
    }
    None
}

fn established(s: &Simulation) -> bool {
    let t = &s.battle.town;
    let age = t.age;
    if t.dev_limit != Some(age)
        || t.recruit.is_some()
        || t.hiring.is_some()
        || t.teaching.is_some()
        || project(t, false).is_some()
        || !production::built_up(s)
        || !growth::established(s)
        || missing_role(s).is_some()
    {
        return false;
    }
    let mut guards = 0;
    let mut troops = 0;
    let mut stationed = 0;
    let mut defenses = 0;
    let mut vehicle = false;
    for e in s.battle.enemies.iter().filter(|e| e.hp > 0.) {
        match e.task {
            Task::Site(p) if p < 1. => return false,
            Task::Site(_) if (forts::MASONRY..=forts::CORNER).contains(&e.kind) => defenses += 1,
            Task::Sentry(_) | Task::Guard(_) => guards += 1,
            Task::Tower(_, _) => stationed += 1,
            Task::Forming | Task::Raid | Task::Returning => {
                troops += 1;
                vehicle |= e.kind == MOTOR;
            }
            _ => {}
        }
    }
    guards >= army::posts(age) as u32
        && troops >= army::expedition_size(&s.battle.enemies)
        && count(s, forts::LOOKOUT) >= forts::planned_towers(age)
        && stationed
            >= forts::planned_towers(age).max(count(s, forts::LOOKOUT)) as u32
                * forts::crew(&s.battle.town)
        && defenses >= forts::planned_count(age)
        && (age < 5 || vehicle)
}

#[no_mangle]
pub extern "C" fn dev_grow_rival(next: u32, match_crews: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return -1 };
        let mut result = -1;
        for side in 0..=s.battle.others.len() {
            factions::activate(s, side);
            if s.battle.town.defeated {
                continue;
            }
            s.battle.own_roster(true);
            let ready = develop_one(s, next, match_crews);
            s.battle.own_roster(false);
            result = if result < 0 { ready } else { result.min(ready) };
        }
        factions::activate(s, 0);
        result
    })
}
fn develop_one(s: &mut Simulation, next: u32, match_crews: u32) -> i32 {
    let opening = if match_crews != 0 {
        let crew = s
            .buildings
            .iter()
            .enumerate()
            .filter(|(_, b)| b.active && matches!(b.kind, 5 | KEEP) && b.progress >= 1.)
            .map(|(i, _)| towers::slots(s, i).iter().filter(|&&id| id >= 0).count() as u32)
            .min()
            .unwrap_or(0);
        Some((crew, 120.))
    } else {
        None
    };
    let t = &mut s.battle.town;
    if t.home.is_none() {
        return -1;
    }
    if t.defeated || next > 1 {
        return -1;
    }
    let target = if next == 1 {
        (t.age + 1).min(LAST_AGE)
    } else {
        t.age.max(s.age)
    };
    t.opening_crew = opening;
    t.dev_limit = Some(target);
    s.battle.town.blocked_deposits = forts::blocked_plots(s);
    let raids = s.battle.enabled;
    s.battle.enabled = false;
    // Bound the work on custom maps where a player may have occupied
    // a required plot or cut the town off from the remaining deposits.
    const DT: f32 = 0.1;
    for _ in 0..if target == LAST_AGE { 7200 } else { 5600 } {
        if established(s) || s.battle.town.custom_perimeter && s.battle.town.age == target {
            break;
        }
        if s.battle.town.age == target && s.battle.town.recruit.is_none() {
            if let Some(kind) = missing_role(s) {
                if order(s, kind) {
                    s.battle.town.recruit = Some(ArmyOrder::new(kind, target));
                }
            }
        }
        for _ in 0..10 {
            plan(s, DT);
            let grid = hostile_grid(s);
            advance(s, &grid, DT, &Default::default());
            traffic::separate_raiders(s, &grid, false);
        }
    }
    let ready = established(s);
    s.battle.town.dev_limit = None;
    s.battle.enabled = raids;
    i32::from(ready)
}
