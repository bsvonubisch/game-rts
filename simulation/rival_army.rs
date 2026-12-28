//! A force for the town and a separate expedition. Both come from the same
//! paid recruits. A raid never borrows a sentry, even if its own ranks are thin.
use super::*;

// Offsets from the storehouse, in the lanes between the rival's buildings.
// Each age opens one more post. A guard returns to the same post after a fight.
const POSTS: [(u32, f32, f32); 14] = [
    (3, -6., 3.),
    (0, -6., -1.),
    (3, -6., -10.),
    (0, -6., 13.),
    (2, 5., 7.),
    (3, -6., -22.),
    (0, -6., 25.),
    (3, 5., -15.),
    (RAM, -17., -30.),
    (RAM, -16., 22.),
    (RAM, -6., -51.),
    (RAM, -6., 50.),
    (3, 5., 39.),
    (3, 5., 65.),
];
pub(super) fn posts(age: u32) -> usize {
    if age == LAST_AGE {
        POSTS.len()
    } else {
        2 + age as usize
    }
}

#[no_mangle]
pub extern "C" fn set_raid_seed(seed: u32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.battle.seed = seed.max(1);
        }
    });
}

impl Raider {
    fn post(&self) -> Option<usize> {
        match self.task {
            Task::Sentry(i) | Task::Guard(i) => Some(i),
            _ => None,
        }
    }

    pub(in crate::combat) fn assign(&mut self, task: Task) {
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
    let count = posts(s.battle.town.age);
    let mut filled = [false; POSTS.len()];
    let mut remaining = count;
    for e in &s.battle.enemies {
        if e.hp > 0. {
            if let Some(i) = e.post() {
                if i < count && !filled[i] {
                    remaining -= 1;
                }
                filled[i] = true;
            }
        }
    }
    if remaining == 0 {
        return count;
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
                    && if kind == RAM {
                        e.kind == RAM
                    } else {
                        !matches!(e.kind, RAM | MOTOR)
                    }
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
fn defend(
    s: &mut Simulation,
    grid: &Navigation,
    center: (f32, f32),
    dt: f32,
    contacts: &factions::Contacts,
) {
    // On compact islands the extended warning radius would reach all the
    // way into another city's perimeter. Use the same border for every side.
    let radius = if completed(s, OBSERVATORY) || completed(s, SIGNAL) {
        if s.battle.others.is_empty() {
            41.
        } else {
            21.
        }
    } else {
        17.
    };
    let town = &mut s.battle.town;
    town.intruders.clear();
    if s.battle.enabled {
        let watch: Vec<_> = s
            .battle
            .enemies
            .iter()
            .filter(|e| {
                e.hp > 0.
                    && matches!(e.task, Task::Site(_))
                    && !forts::is_defense(e.kind)
                    && !matches!(
                        building_kind(e.kind),
                        TRACK | FLAG | STATUE | GARDEN | TORCHBEARER | FOUNTAIN
                    )
            })
            .map(|e| (e.x, e.z, (footprint(e.kind) + radius).powi(2)))
            .collect();
        let player = s
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.hp > 0. && !u.hidden)
            .map(|(i, u)| (i, (u.x, u.z)));
        let others = contacts
            .units
            .iter()
            .enumerate()
            .map(|(i, u)| (s.units.len() + i, u.position));
        for (i, (x, z)) in player.chain(others) {
            if watch
                .iter()
                .any(|&(px, pz, r2)| (x - px).powi(2) + (z - pz).powi(2) <= r2)
            {
                town.intruders.push(i)
            }
        }
    }
    for e in &mut s.battle.enemies {
        if e.hp <= 0. {
            continue;
        }
        // Troops assembling at the yard join the defence when the town
        // comes under attack, then return to the muster point.
        // A passing flight should draw the mobile flak teams and tower crews,
        // without recalling the entire ground force or stranding the airlift.
        let responds = town.intruders.iter().any(|&id| {
            let role = if id < s.units.len() {
                s.units[id].kind
            } else {
                contacts.units[id - s.units.len()].role
            };
            !airborne(role) || roster(e.kind, town.age) == FLAK_TEAM
        });
        if e.task == Task::Relief && !responds {
            e.assign(Task::Returning);
        } else if e.waiting() && town.age >= 2 && responds {
            e.assign(Task::Relief);
        }
        let Some(i) = e.post() else { continue };
        if responds
            && town.intruders.iter().any(|&id| {
                id >= s.units.len()
                    || !s.units[id].elevated()
                    || e.kind == 3
                    || (sniper(roster(e.kind, town.age), town.age) && s.units[id].on_tower())
            })
        {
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
            // The new district supports larger parties only once built.
            Task::Site(1.) if matches!(e.kind, AIRFIELD | OBSERVATORY | SILO_SITE) => sites += 1,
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
            Task::Raid | Task::Relief => e.assign(Task::Returning),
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
pub extern "C" fn set_rival_start(x: f32, z: f32) {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            s.rival_start = (x, z);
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

pub(super) fn advance(
    s: &mut Simulation,
    grid: &Navigation,
    home: usize,
    dt: f32,
    contacts: &factions::Contacts,
) {
    let base = &s.battle.enemies[home];
    let center = (base.x, base.z);
    regroup(s, grid, center, dt);
    let posts = muster(s, center);
    forts::garrison(s, grid, dt);
    defend(s, grid, center, dt, contacts);
    let capacity = expedition_size(&s.battle.enemies);
    let mut ready = 0;
    let mut active = 0;
    let mut guards = 0;
    let mut specialists = 0;
    let modern = s.battle.town.age >= 6;
    for e in s.battle.enemies.iter().filter(|e| e.hp > 0.) {
        match e.task {
            Task::Forming if modern && e.kind == 0 => specialists += 1,
            Task::Forming => ready += 1,
            Task::Raid | Task::Returning => active += 1,
            Task::Boarding(host) | Task::Passenger(host) if host >= super::super::naval::HOST => active += 1,
            Task::Guard(_) | Task::Sentry(_) | Task::Relief => guards += 1,
            _ => {}
        }
    }
    // Excess marksmen inherited from earlier ages stay in reserve. Don't
    // fill an entire expedition with troops that cannot attack buildings.
    let mut sniper_slots = specialists.min(2);
    ready += sniper_slots;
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
    // Wait until there is room for both wings of a modern ground wave.
    // Survivors and helicopter reinforcements can occupy those slots.
    let split_size = if modern { 6 } else { 8 };
    if modern && (ready == sniper_slots || (active > 0 && target < split_size.min(capacity))) {
        return;
    }
    if pressure >= 2 {
        s.battle.town.raid_roll = (next_random(&mut s.battle) * 16777216.) as u32;
    }
    let objective = factions::opponent(s);
    let routes = if s.battle.others.is_empty() {
        approaches(s)
    } else {
        Vec::new()
    };
    let count = target.min(ready);
    // Concentrate most attacks. Occasionally send a smaller group on a
    // separate approach so the city needs cover on two sides.
    let roll = s.battle.town.raid_roll;
    let divide = count >= split_size && routes.len() > 1 && roll % 100 < 48;
    let interval = 2 + ((roll / 100) % 3) as usize;
    let mut primary = None;
    for slot in 0..count {
        let preferred = if pressure == 0 && s.battle.town.age > 0 && s.battle.wave < 5 {
            0
        } else if pressure >= 6 {
            match slot {
                0 => MOTOR,
                1 | 5 | 9 => RAM,
                2 => 2,
                4 | 10 => 0,
                _ => 3,
            }
        } else if pressure >= 5 && slot == 0 {
            MOTOR
        } else {
            wave_kind(pressure, active + slot)
        };
        let Some(e) = s
            .battle
            .enemies
            .iter_mut()
            .filter(|e| e.waiting() && (!modern || e.kind != 0 || sniper_slots > 0))
            .min_by_key(|e| {
                (
                    e.kind != preferred,
                    e.kind != if pressure >= 6 { 3 } else { 0 },
                    e.kind != 3,
                )
            })
        else {
            break;
        };
        if modern && e.kind == 0 {
            sniper_slots -= 1;
        }
        e.assign(Task::Raid);
        e.objective = objective;
        let wing = usize::from(divide && slot % interval == 1);
        for &front in routes.iter().cycle().skip(wing).take(routes.len()) {
            if flank(e, grid, front) {
                if slot == 0 {
                    primary = Some(front.via.1);
                }
                break;
            }
        }
        // Space out the first small parties as they leave the yard.
        if pressure == 0 && s.battle.wave < 5 {
            e.repath = slot as f32 * 1.3;
        }
    }
    s.battle.town.last_approaches = [primary, s.battle.town.last_approaches[0]];
    s.battle.wave += 1;
    let interval = [75., 55., 35., 33., 30., 27., 27.][pressure as usize];
    s.battle.timer = interval + next_random(&mut s.battle) * 20.;
}
