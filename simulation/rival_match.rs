//! Take a one-time copy of the actual restored town. Never replace a live rival.
use super::*;

pub(in crate::combat) fn enemy_site(role: u32) -> u32 {
    (OUTPOST..=LAST_SITE)
        .find(|&k| enemy_structure(k) && building_kind(k) == role)
        .expect("layout building has a rival role")
}

pub(in crate::combat) fn enemy_unit(role: u32, age: u32) -> u32 {
    [0, 1, 2, 3, SCHOLAR, RAM, MOTOR]
        .into_iter()
        .find(|&k| roster(k, age) == role)
        .unwrap_or(UNIT_BASE + role)
}

impl Raider {
    pub(crate) fn parked(&self) -> bool {
        matches!(self.task, Task::Passenger(_) | Task::Reserve)
    }
}

struct CopyTown {
    from: (f32, f32),
    to: (f32, f32),
    sign: f32,
}
impl CopyTown {
    fn point(&self, x: f32, z: f32) -> (f32, f32) {
        (
            self.to.0 + self.sign * (x - self.from.0),
            self.to.1 + z - self.from.1,
        )
    }
}

// Saved games may include outlying sites on the opposite bank. Keep the
// intact plan wherever it fits and move only obstructed plots to nearby land.
fn fit(s: &Simulation, b: &Building, at: (f32, f32), angle: f32) -> Option<(f32, f32)> {
    let size = footprint_size(b.kind);
    let (w, h) = size.bounds(angle);
    let valid = |x: f32, z: f32, shifted: bool| {
        if x.abs() + w > BUILD_LIMIT
            || z.abs() + h > BUILD_LIMIT
            || site_cells(x, z, angle, size)
                .any(|i| s.terrain[i] && inside(center(i).0, center(i).1, x, z, angle, size))
        {
            return false;
        }
        let blocked = |bx: f32, bz: f32, a: f32, k: u32| {
            (x - bx).abs() < w + 18.
                && (z - bz).abs() < h + 18.
                && rectangles_overlap(
                    x,
                    z,
                    angle,
                    size.padded(-0.02).pair(),
                    bx,
                    bz,
                    a,
                    footprint_size(k).pair(),
                )
        };
        !s.buildings
            .iter()
            .any(|o| o.active && o.kind != 3 && blocked(o.x, o.z, o.rotation, o.kind))
            && !s.battle.enemies.iter().any(|e| {
                e.hp > 0.
                    && enemy_structure(e.kind)
                    && (shifted || e.owner != s.battle.active)
                    && blocked(e.x, e.z, e.angle, building_kind(e.kind))
            })
    };
    if valid(at.0, at.1, false) {
        return Some(at);
    }
    for radius in 0i32..=40 {
        for i in -radius..=radius {
            for j in [radius - i.abs(), i.abs() - radius] {
                let x = s.rival_start.0 + 2. * i as f32;
                let z = s.rival_start.1 + 2. * j as f32;
                if valid(x, z, true) {
                    return Some((x, z));
                }
            }
        }
    }
    None
}

fn copy(s: &mut Simulation, transform: CopyTown) -> i32 {
    if s.battle.town.home.is_some() || !s.buildings.iter().any(|b| b.active && b.kind == 1) {
        return -1;
    }
    let town = &mut s.battle.town;
    town.age = s.age;
    town.stock = s.stock;
    town.energy.oil = s.energy.oil;
    town.academy.completed = s.academy.completed;
    town.origin = s.rival_start;
    town.planning = 12.;
    town.next_expansion = 45.;
    town.custom_perimeter = s
        .buildings
        .iter()
        .any(|b| b.active && matches!(b.kind, WALL | GATE));
    town.opening_crew = Some((0, 120.));
    let mut sites = vec![None; s.buildings.len()];
    let mut skipped = 0;
    for (i, id) in sites.iter_mut().enumerate() {
        let b = &s.buildings[i];
        if !b.active || b.kind == 3 {
            continue;
        }
        let angle = b.rotation * transform.sign;
        let Some(p) = fit(s, b, transform.point(b.x, b.z), angle) else {
            skipped += 1;
            continue;
        };
        let role = enemy_site(b.kind);
        if role == SHAFT {
            s.battle.town.mine_level = s.battle.town.mine_level.max(b.production.level)
        }
        let (kind, progress, hp, span) = (b.kind, b.progress, b.hp, b.span);
        clear_restored_site(s, kind, p.0, p.1, angle, span);
        let index = insert_enemy(s, role, p, Task::Site(progress));
        let e = &mut s.battle.enemies[index];
        e.angle = angle;
        e.hp = hp;
        *id = Some(index);
        if role == OUTPOST && (s.battle.town.home.is_none() || progress >= 1.) {
            s.battle.town.home = Some(index)
        }
    }
    if let Some(contract) = s.freight.contract {
        if let Some(id) = sites[contract.site] {
            let town = &mut s.battle.town;
            town.freight.install(
                freight::Contract {
                    site: id,
                    ..contract
                },
                &mut town.stock,
                true,
            );
        }
    }
    if s.battle.town.home.is_none() {
        return -1;
    }
    rebuild_navigation(s);
    let mut people = vec![None; s.units.len()];
    for i in 0..s.units.len() {
        let u = &s.units[i];
        if u.hp <= 0. {
            continue;
        }
        let mut p = transform.point(u.x, u.z);
        let mut angle = u.angle * transform.sign;
        let task = if let Some((id, slot)) = u.garrison.and_then(|(i, k)| Some((sites[i]?, k))) {
            let tower = &s.battle.enemies[id];
            let (dx, dz) = towers::platform(building_kind(tower.kind), slot);
            p = (tower.x + dx, tower.z + dz);
            angle = dx.atan2(dz);
            Task::Tower(id, slot)
        } else if let Some(host) = u.carrier.and_then(|c| people[c]) {
            Task::Passenger(host)
        } else if u.flight.airport.is_some() {
            Task::Reserve
        } else if u.kind == 1 {
            let mut work = Labor::default();
            if let Job::Produce(site, _) = u.job {
                work.goal = sites[site].map(JobSite::Work);
                work.working = true;
            }
            Task::Labor(work)
        } else if u.kind == RESEARCHER {
            Task::Study
        } else if matches!(u.kind, CART | TRACTOR | BUILDER | HEALER | ENGINEER) {
            Task::Reserve
        } else {
            Task::Forming
        };
        if !matches!(task, Task::Passenger(_) | Task::Tower(..)) && u.flight.airport.is_none() {
            if p.0.abs() > EDGE || p.1.abs() > EDGE {
                p = s.rival_start
            }
            if s.blocked[cell(p.0, p.1)] {
                p = nearest(&s.blocked, p.0, p.1)
            }
        }
        let hp = u.hp;
        let stand = u
            .flight
            .airport
            .and_then(|a| sites[a])
            .map(|a| (a, u.flight.bay));
        let id = insert_enemy(s, enemy_unit(u.kind, s.age), p, task);
        people[i] = Some(id);
        let e = &mut s.battle.enemies[id];
        e.angle = angle;
        e.hp = hp;
        e.hidden = matches!(task, Task::Passenger(_));
        if let Some((a, bay)) = stand {
            aviation::attach(s, id, a, bay);
        }
    }
    skipped
}

pub(in crate::combat) fn release_passengers(s: &mut Simulation, host: usize) {
    let car = &s.battle.enemies[host];
    let (x, z) = (car.x, car.z);
    for e in &mut s.battle.enemies {
        if e.task == Task::Boarding(host) {
            e.assign(Task::Forming);
        }
        if e.task == Task::Passenger(host) {
            (e.x, e.z) = nearest(&s.blocked, x, z);
            e.hidden = false;
            e.assign(Task::Forming);
        }
    }
}

pub(super) fn passengers(s: &mut Simulation, grid: &Navigation) {
    let army = &mut s.battle.enemies;
    for i in 0..army.len() {
        let Task::Passenger(host) = army[i].task else {
            continue;
        };
        if army[i].hp <= 0. {
            continue;
        }
        if host >= army.len() {continue} // Reserved naval passenger.
        let car = &army[host];
        let (x, z) = (car.x, car.z);
        let action = car.task;
        let objective = car.objective;
        let unload = car.attacking || matches!(action, Task::Relief | Task::Guard(_));
        let e = &mut army[i];
        (e.x, e.z) = (x, z);
        if unload {
            (e.x, e.z) = nearest(grid, x, z);
            e.hidden = false;
            e.objective = objective;
            e.assign(if action == Task::Raid {
                Task::Raid
            } else {
                Task::Relief
            });
        }
    }
}

#[no_mangle]
pub extern "C" fn dev_match_layout(home_x: f32, home_z: f32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return -1 };
        if !home_x.is_finite() || !home_z.is_finite() {
            return -1;
        }
        let mut skipped = 0;
        for i in 0..=s.battle.others.len() {
            factions::activate(s, i);
            let result = copy(
                s,
                CopyTown {
                    from: (home_x, home_z),
                    to: s.rival_start,
                    sign: if s.rival_start.0 > 0. { -1. } else { 1. },
                },
            );
            if result < 0 {
                skipped = -1;
                break;
            }
            skipped += result;
        }
        factions::activate(s, 0);
        skipped
    })
}
