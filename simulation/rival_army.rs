//! A force for the town and a separate expedition. Both come from the same
//! paid recruits. A raid never borrows a sentry, even if its own ranks are thin.
use super::*;

// Offsets from the storehouse, in the lanes between the rival's buildings.
// Each age opens one more post. A guard returns to the same post after a fight.
const POSTS: [(u32, f32, f32); 8] = [
    (3, -6., 3.),
    (0, -6., -1.),
    (3, -6., -10.),
    (0, -6., 13.),
    (2, 5., 7.),
    (3, -6., -22.),
    (0, -6., 25.),
    (3, 5., -15.),
];

impl Raider {
    fn post(&self) -> Option<usize> {
        match self.task {
            Task::Sentry(i) | Task::Guard(i) => Some(i),
            _ => None,
        }
    }

    pub(super) fn assign(&mut self, task: Task) {
        self.task = task;
        self.flanking = false;
        self.attacking = false;
        self.raiding_building = false;
        self.target_unit = -1;
        self.target_building = -1;
        self.alternate = None;
        self.repath = 0.;
        self.path.clear();
        self.cursor = 0;
    }
}

fn muster(s: &mut Simulation, center: (f32, f32)) -> usize {
    let count = 2 + s.battle.town.age as usize;
    let mut filled = [false; POSTS.len()];
    for e in &s.battle.enemies {
        if e.hp > 0. {
            if let Some(i) = e.post() {
                filled[i] = true;
            }
        }
    }
    for (i, &(kind, _, _)) in POSTS[..count].iter().enumerate() {
        if filled[i] {
            continue;
        }
        let candidate = s
            .battle
            .enemies
            .iter_mut()
            .rev()
            .filter(|e| {
                e.waiting()
                    && !matches!(e.kind, RAM | MOTOR)
                    && (e.x - center.0).hypot(e.z - center.1) < 36.
            })
            .min_by_key(|e| (e.kind != kind, e.kind == 2));
        if let Some(e) = candidate {
            e.assign(Task::Sentry(i));
        }
    }
    count
}

// An alarm is shared by the whole guard. Only units threatening a living
// site are eligible targets, even if a withdrawing scout is closer.
fn defend(s: &mut Simulation, grid: &Navigation, center: (f32, f32), dt: f32) {
    let warning = if completed(s, OBSERVATORY) || completed(s, SIGNAL) {
        24.
    } else {
        0.
    };
    let town = &mut s.battle.town;
    town.intruders.clear();
    if s.battle.enabled {
        for (i, u) in s.units.iter().enumerate() {
            if u.hp > 0.
                && !u.hidden
                && s.battle.enemies.iter().any(|e| {
                    e.hp > 0.
                        && matches!(e.task, Task::Site(_))
                        && !(forts::MASONRY..=forts::CORNER).contains(&e.kind)
                        && (u.x - e.x).hypot(u.z - e.z) <= footprint(e.kind) + 17. + warning
                })
            {
                town.intruders.push(i);
            }
        }
    }
    for e in &mut s.battle.enemies {
        let Some(i) = e.post() else { continue };
        if e.hp <= 0. {
            continue;
        }
        if town.intruders.iter().any(|&id| {
            !s.units[id].elevated()
                || e.kind == 3
                || (sniper(roster(e.kind, town.age), town.age) && s.units[id].on_tower())
        }) {
            if e.task != Task::Guard(i) {
                e.assign(Task::Guard(i));
            }
            continue;
        }
        if e.task != Task::Sentry(i) {
            e.assign(Task::Sentry(i));
        }
        e.repath = (e.repath - dt).max(0.);
        if e.path.is_empty() && e.repath <= 0. {
            let (_, dx, dz) = POSTS[i];
            let goal = nearest(grid, center.0 + dx, center.1 + dz);
            if (e.x - goal.0).hypot(e.z - goal.1) > 1.5 {
                e.path = route(grid, (e.x, e.z), goal).unwrap_or_default();
                e.cursor = 0;
            }
            e.repath = 1.;
        }
        move_raider(e, grid, dt, town.age);
    }
}

// One place per three workers (rounded up), plus productive infrastructure.
// Count living workers and finished sites, not the age or an elapsed-time bonus.
pub(super) fn expedition_size(enemies: &[Raider]) -> usize {
    let mut workers = 0usize;
    let mut sites = 0;
    for e in enemies.iter().filter(|e| e.hp > 0.) {
        match e.task {
            Task::Labor(_) => workers += 1,
            Task::Site(1.) if matches!(e.kind, WORKSHOP | METALWORKS | MILL | PLANT) => sites += 1,
            _ => {}
        }
    }
    workers.div_ceil(3) + sites
}

pub(in crate::combat) fn recall(s: &mut Simulation) {
    for e in &mut s.battle.enemies {
        if e.hp <= 0. {
            continue;
        }
        match e.task {
            Task::Raid => e.assign(Task::Returning),
            Task::Guard(post) => e.assign(Task::Sentry(post)),
            Task::Tower(_, _) => e.assign(e.task),
            _ => {}
        }
    }
    if !s.battle.enemies.iter().any(|e| e.deployed()) {
        s.battle.alert = 0.;
    }
}

// A returning party can be separated by river traffic or lose a bridge.
// Replan until it actually reaches town before accepting a new raid order.
fn regroup(s: &mut Simulation, grid: &Navigation, center: (f32, f32), dt: f32) {
    for (i, e) in s.battle.enemies.iter_mut().enumerate() {
        if e.hp <= 0. || e.task != Task::Returning {
            continue;
        }
        e.repath -= dt;
        if e.repath <= 0. {
            let goal = nearest(
                grid,
                center.0 - 8. + (i % 3) as f32 * 1.6,
                center.1 + (i % 5) as f32 * 1.6 - 1.,
            );
            // The last row may already be occupied. Once inside the
            // assembly area a returning soldier can join its neighbours.
            if (e.x - goal.0).hypot(e.z - goal.1) < 4. {
                e.assign(Task::Forming);
                continue;
            }
            e.path = route(grid, (e.x, e.z), goal).unwrap_or_default();
            e.cursor = 0;
            e.repath = 1.;
        }
        move_raider(e, grid, dt, s.battle.town.age);
    }
}

// Open maps have wide corridors independent of fords. Register these once
// per match without modifying the terrain or construction mask.
#[no_mangle]
pub extern "C" fn set_rival_start(x: f32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.rival_x = x;
        }
    });
}
#[no_mangle]
pub extern "C" fn add_front(z: f32, exit_x: f32, exit_z: f32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.fronts.push(Approach {
                via: (0., z),
                exit: (exit_x, exit_z),
            });
        }
    });
}

// Compare the western approaches once per expedition. A staffed tower
// matters far more than an empty structure. Rotate ties after the opener.
pub(in crate::combat) fn approaches(s: &Simulation) -> Vec<Option<Approach>> {
    let mut choices = Vec::new();
    let danger = |x: f32, z: f32| {
        s.units
            .iter()
            .filter(|u| {
                u.hp > 0.
                    && u.kind != 1
                    && !u.aboard()
                    && (u.x - x).hypot(u.z - z) <= if u.garrisoned { 26. } else { 14. }
            })
            .map(|u| if u.garrisoned { 4 } else { 1 })
            .sum::<u32>()
    };
    for &front in &s.fronts {
        // Check the whole corridor into town, including defenses built
        // forward of the base. Ties rotate so repeated raids change sides.
        let risk = (0..=6)
            .map(|i| {
                let t = i as f32 / 6.;
                danger(
                    front.exit.0 * t,
                    front.via.1 + (front.exit.1 - front.via.1) * t,
                )
            })
            .sum::<u32>();
        choices.push((risk, Some(front)));
    }
    if let Some(guarded) = s
        .buildings
        .iter()
        .filter(|b| b.active && b.kind == 3 && b.progress >= 1.)
        .map(|b| danger(b.x - b.span as f32 * 0.5 * b.rotation.cos().abs(), b.z))
        .min()
    {
        choices.push((guarded, None));
    }
    for &(west, z) in &s.fords {
        choices.push((
            danger(west, z),
            Some(Approach {
                via: (west + 10., z),
                exit: ((west - 27.).min(0.), z),
            }),
        ));
    }
    if choices.is_empty() {
        return vec![None];
    }
    let n = choices.len();
    choices.rotate_left(s.battle.wave as usize % n);
    choices.sort_by_key(|v| v.0);
    let low = choices[0].0;
    choices
        .into_iter()
        .take_while(|v| v.0 == low)
        .map(|v| v.1)
        .collect()
}

// Finish the flank before attacking. A blocked route falls back to normal targeting.
pub(in crate::combat) fn flank(e: &mut Raider, grid: &Navigation, front: Approach) {
    let middle = nearest(grid, front.via.0, front.via.1);
    let Some(mut path) = route(grid, (e.x, e.z), middle) else {
        return;
    };
    let inland = nearest(grid, front.exit.0, front.exit.1);
    let Some(exit) = route(grid, middle, inland) else {
        return;
    };
    path.extend(exit);
    e.path = path;
    e.flanking = true;
}

pub(super) fn advance(s: &mut Simulation, grid: &Navigation, home: usize, dt: f32) {
    let base = &s.battle.enemies[home];
    let center = (base.x, base.z);
    regroup(s, grid, center, dt);
    let posts = muster(s, center);
    forts::garrison(s, grid, dt);
    defend(s, grid, center, dt);
    let capacity = expedition_size(&s.battle.enemies);
    let mut ready = 0;
    let mut active = 0;
    let mut guards = 0;
    for e in s.battle.enemies.iter().filter(|e| e.hp > 0.) {
        match e.task {
            Task::Forming => ready += 1,
            Task::Raid | Task::Returning => active += 1,
            Task::Guard(_) | Task::Sentry(_) => guards += 1,
            _ => {}
        }
    }
    // A small replacement pool keeps the next wave viable without buying
    // an entire second expedition while the first is still in the field.
    let budget = posts + capacity + (capacity / 3).max(1);
    if ready + active + guards < budget || s.battle.town.recruit.is_some() || vehicle_ready(s) {
        production::train(s, grid, dt, ready);
    }
    let pressure = s.age.min(s.battle.town.age);
    if !s.battle.enabled || active >= capacity || (pressure == 0 && active > 0) {
        return;
    }
    s.battle.timer -= dt;
    if s.battle.timer > 0. || ready == 0 {
        return;
    }
    let opening = match s.battle.wave {
        0 => 1,
        1 | 2 => 2,
        3 | 4 => 3,
        w => (w - 1) as usize,
    };
    let strength = if pressure == 0 {
        capacity.min(opening)
    } else {
        capacity
    };
    let target = strength.saturating_sub(active);
    // Allow time for paid reinforcements to assemble instead of trickling
    // single replacements into a losing battle.
    if ready < target
        && (s.battle.timer > -20. || (ready * 3 < target * 2 && s.battle.town.recruit.is_some()))
    {
        return;
    }
    let routes = approaches(s);
    let count = target.min(ready);
    for slot in 0..count {
        let preferred = if pressure == 0 && s.battle.town.age > 0 && s.battle.wave < 5 {
            0
        } else if pressure >= 5 && slot == 0 {
            MOTOR
        } else {
            wave_kind(pressure, active + slot)
        };
        let Some(e) = s
            .battle
            .enemies
            .iter_mut()
            .filter(|e| e.waiting())
            .min_by_key(|e| (e.kind != preferred, e.kind != 0, e.kind != 3))
        else {
            break;
        };
        e.assign(Task::Raid);
        let wing = if count >= (if s.fronts.is_empty() { 6 } else { 4 })
            && routes.len() > 1
            && slot % 2 == 1
        {
            1
        } else {
            0
        };
        if let Some(front) = routes[wing] {
            flank(e, grid, front);
        }
        // Space out the first small parties as they leave the yard.
        if pressure == 0 && s.battle.wave < 5 {
            e.repath = slot as f32 * 1.3;
        }
    }
    s.battle.wave += 1;
    let interval = [75., 55., 35., 33., 30., 27., 27.][pressure as usize];
    s.battle.timer = interval + next_random(&mut s.battle) * 20.;
}
