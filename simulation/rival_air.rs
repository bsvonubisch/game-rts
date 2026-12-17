//! Rival airports share player runway motion. The Raider is the only roster
//! entry. Its pilot holds flight orders and never enters the player's units.
use super::*;
use airfield::Apron;

pub(in crate::combat) const JET: u32 = UNIT_BASE + PLANE;
pub(in crate::combat) const TRANSPORT: u32 = UNIT_BASE + HELICOPTER;
const INTERVAL: f32 = 55.;
const CAPACITY: usize = 4;

#[derive(Clone, Copy)]
struct Destination {
    id: usize,
    side: usize,
    x: f32,
    z: f32,
}
pub(in crate::combat) struct Sortie {
    pub(in crate::combat) pilot: Unit,
    apron: Apron,
    objective: Option<Destination>,
    boarding: f32,
    passengers: usize,
}
impl Sortie {
    pub(in crate::combat) fn moving(&self) -> bool {
        self.pilot.flight.motion.moving() || self.pilot.flight.lift > 0.
    }
    fn available(&self) -> bool {
        self.objective.is_none() && !self.moving() && !self.pilot.flight.returning
    }
    fn depart(&mut self, x: f32, z: f32) {
        let u = &mut self.pilot;
        u.path = unit_orders::flight(x, z);
        u.cursor = 0;
        u.phase = 1;
    }
}

pub(super) fn row(e: &Raider) -> [f32; 4] {
    let f = e.flight.as_ref().unwrap();
    let u = &f.pilot;
    let phase = if u.kind == PLANE {
        airfield::display_phase(u)
    } else if f.boarding > 0. {
        35.
    } else if u.flight.returning {
        31.
    } else {
        u.phase as f32
    };
    [
        phase,
        f.passengers as f32,
        u.flight.lift,
        f.objective.map_or(-1., |d| d.side as f32),
    ]
}

pub(super) fn attach(s: &mut Simulation, id: usize, airport: usize, bay: usize) {
    let b = &s.battle.enemies[airport];
    let apron = Apron {
        x: b.x,
        z: b.z,
        rotation: b.angle,
    };
    let e = &mut s.battle.enemies[id];
    let kind = roster(e.kind, 6);
    let home = airfield::stands(&apron, kind, bay);
    (e.x, e.z) = home;
    e.angle = apron.rotation + std::f32::consts::PI;
    let mut pilot = make_unit(kind, e.x, e.z, e.angle);
    pilot.flight = airfield::Flight {
        airport: Some(airport),
        bay,
        home: Some(home),
        ..Default::default()
    };
    e.flight = Some(Box::new(Sortie {
        pilot,
        apron,
        objective: None,
        boarding: 0.,
        passengers: 0,
    }));
}

// Called with just this town's roster active, like the ground recruit queue.
pub(super) fn produce(s: &mut Simulation, dt: f32) {
    if s.battle.town.age != 6 || s.battle.town.defeated {
        return;
    }
    let Some(airport) = site(s, AIRFIELD).filter(|&i| s.battle.enemies[i].task == Task::Site(1.))
    else {
        return;
    };
    let mut bays = [false; 2];
    let mut pad = false;
    for id in 0..s.battle.enemies.len() {
        let e = &s.battle.enemies[id];
        if e.hp <= 0. {
            continue;
        }
        let Some(f) = &e.flight else { continue };
        let bay = f.pilot.flight.bay;
        if e.kind == JET {
            bays[bay] = true
        } else {
            pad = true
        }
        if f.available()
            && (f.pilot.flight.airport != Some(airport)
                || (f.apron.x, f.apron.z)
                    != (s.battle.enemies[airport].x, s.battle.enemies[airport].z))
        {
            attach(s, id, airport, bay);
        }
    }
    let kind = if !bays.contains(&true) {
        JET
    } else if !pad {
        TRANSPORT
    } else if bays.contains(&false) {
        JET
    } else {
        return;
    };
    if s.battle.town.flight_order.is_none() && order(s, kind) {
        s.battle.town.flight_order = Some(ArmyOrder::new(kind, 6));
    }
    if population(s) >= beds(s) {
        return;
    }
    let t = &mut s.battle.town;
    let Some(job) = &mut t.flight_order else {
        return;
    };
    let role = roster(job.kind, 6);
    job.progress += dt * training_rate(role, &t.academy) * t.energy.factor(AIRPORT, &t.academy)
        / duration(role);
    if job.progress >= 1. {
        let kind = job.kind;
        t.flight_order = None;
        let bay = usize::from(kind == JET && bays[0]);
        let id = insert_enemy(s, kind, (0., 0.), Task::Reserve);
        attach(s, id, airport, bay);
    }
}

fn targets(s: &Simulation, side: usize) -> Vec<Destination> {
    let eligible = |kind| !matches!(kind, WALL | GATE | 3);
    if side == 0 {
        s.buildings
            .iter()
            .enumerate()
            .filter(|(_, b)| b.active && b.progress >= 1. && eligible(b.kind))
            .map(|(id, b)| Destination {
                id,
                side,
                x: b.x,
                z: b.z,
            })
            .collect()
    } else {
        s.battle
            .enemies
            .iter()
            .enumerate()
            .filter(|(_, e)| {
                e.owner + 1 == side
                    && e.hp > 0.
                    && e.task == Task::Site(1.)
                    && eligible(building_kind(e.kind))
            })
            .map(|(id, e)| Destination {
                id,
                side,
                x: e.x,
                z: e.z,
            })
            .collect()
    }
}
impl Destination {
    fn valid(self, s: &Simulation) -> bool {
        if self.side == 0 {
            s.buildings
                .get(self.id)
                .is_some_and(|b| b.active && (b.x, b.z) == (self.x, self.z))
        } else {
            !s.battle.realm(self.side - 1).defeated
                && s.battle.enemies.get(self.id).is_some_and(|e| {
                    e.hp > 0.
                        && e.owner + 1 == self.side
                        && e.task == Task::Site(1.)
                        && (e.x, e.z) == (self.x, self.z)
                })
        }
    }
    fn strike(self, s: &mut Simulation, id: usize) -> bool {
        let e = &mut s.battle.enemies[id];
        e.hit += 1;
        s.battle.hits[e.owner + 1][self.side] += 1;
        if self.side == 0 {
            e.target_building = self.id as i32;
            e.target_unit = -1;
            alert(s, self.x, self.z);
            hurt_building(s, self.id, air::PLANE_HIT)
        } else {
            e.target_building = -1;
            e.target_unit = -2 - self.id as i32;
            let kills = s.battle.kills;
            let changed = hurt_enemy(s, self.id, air::PLANE_HIT);
            s.battle.kills = kills;
            changed
        }
    }
}

fn board(s: &mut Simulation, grid: &Navigation, host: usize, apron: Apron) -> bool {
    let p = airfield::local(&apron, -2., 9.4);
    let stop = nearest(grid, p.0, p.1);
    let mut candidates: Vec<_> = s
        .battle
        .enemies
        .iter()
        .enumerate()
        .filter(|(_, e)| {
            e.owner == s.battle.active
                && e.hp > 0.
                && (e.waiting() || matches!(e.task, Task::Sentry(_)))
                && matches!(roster(e.kind, 6), 3 | RPG)
        })
        .map(|(i, e)| (!e.waiting(), (e.x - stop.0).hypot(e.z - stop.1), i))
        .collect();
    candidates.sort_by(|a, b| a.partial_cmp(b).unwrap());
    // Never strip a mustering ground wave of its last squad.
    let reserve = candidates.iter().take_while(|c| !c.0).count();
    let limit = if reserve < 8 { 2 } else { CAPACITY };
    let mut assigned = 0;
    for (guard, _, i) in candidates {
        if assigned == limit || (guard && assigned >= 2) {
            break;
        }
        let e = &mut s.battle.enemies[i];
        if let Some(path) = route(grid, (e.x, e.z), stop) {
            e.assign(Task::Boarding(host));
            e.path = path;
            assigned += 1;
        }
    }
    assigned > 0
}

fn schedule(s: &mut Simulation, grid: &Navigation, dt: f32) {
    let team = s.battle.active;
    let t = &mut s.battle.town;
    t.air_timer += dt;
    let due = if t.air_wave == 0 {
        45. + team as f32 * 7.
    } else {
        INTERVAL
    };
    if t.air_timer < due {
        return;
    }
    t.air_timer = due - 5.;
    let wave = t.air_wave;
    let side = factions::opponent_for(s, wave);
    let mut options = targets(s, side);
    if options.is_empty() {
        return;
    }
    let mut launched = 0;
    for id in 0..s.battle.enemies.len() {
        let e = &s.battle.enemies[id];
        if e.owner != team || e.hp <= 0. {
            continue;
        }
        let Some(f) = e.flight.as_ref().filter(|f| f.available()) else {
            continue;
        };
        let apron = f.apron;
        if launched == 0 {
            options.sort_by_key(|d| ((d.x - apron.x).hypot(d.z - apron.z) * 10.) as i32);
        }
        let d = options[(wave as usize % options.len().min(4) + launched) % options.len()];
        let transport = e.kind == TRANSPORT;
        if transport && !board(s, grid, id, apron) {
            continue;
        }
        let f = s.battle.enemies[id].flight.as_mut().unwrap();
        f.objective = Some(d);
        if transport {
            f.boarding = 24.;
        } else {
            f.depart(d.x, d.z);
        }
        launched += 1;
    }
    if launched > 0 {
        s.battle.town.air_wave += 1;
        s.battle.town.air_timer = 0.;
    }
}

fn move_in_air(u: &mut Unit, dt: f32) {
    if u.flight.lift < 1. || u.flight.motion.moving() {
        return;
    }
    let Some(&(x, z, _)) = u.path.first() else {
        return;
    };
    let (dx, dz) = (x - u.x, z - u.z);
    let travel = march_speed(u.kind, 6, u.x, u.z, &[]) * dt;
    u.angle = dx.atan2(dz);
    if dx.hypot(dz) <= travel {
        (u.x, u.z) = (x, z);
        u.path.clear();
    } else {
        u.x += travel * u.angle.sin();
        u.z += travel * u.angle.cos();
    }
}

fn board_step(s: &mut Simulation, grid: &Navigation, id: usize, f: &mut Sortie, dt: f32) {
    let stop = airfield::local(&f.apron, -2., 9.4);
    let mut waiting = false;
    f.boarding = (f.boarding - dt).max(0.);
    for e in &mut s.battle.enemies {
        if e.task != Task::Boarding(id) || e.hp <= 0. {
            continue;
        }
        move_raider(e, grid, dt, 6);
        if (e.x - stop.0).hypot(e.z - stop.1) < 3. {
            e.assign(Task::Passenger(id));
            e.hidden = true;
            f.passengers += 1;
        } else if f.boarding == 0. || e.path.is_empty() {
            e.assign(Task::Forming);
        } else {
            waiting = true;
        }
    }
    if waiting {
        return;
    }
    f.boarding = 0.;
    if f.passengers > 0 {
        if let Some((x, z)) = landing_site(s, grid, f.apron, f.objective.unwrap()) {
            f.depart(x, z);
            return;
        }
    }
    f.objective = None;
    airfield::recall(&mut f.pilot);
}

// Compare open areas around the objective using the same threat distances
// as ground expeditions. Keep a fallback when a town is fully defended.
fn landing_site(
    s: &Simulation,
    grid: &Navigation,
    apron: Apron,
    d: Destination,
) -> Option<(f32, f32)> {
    let angle = (apron.x - d.x).atan2(apron.z - d.z);
    let mut best = None;
    let mut risk = u32::MAX;
    for radius in [14., 20., 26., 32., 38.] {
        for offset in [0., 0.6, -0.6, 1.2, -1.2, 2., -2., 3.] {
            let a = angle + offset;
            let (x, z) = (d.x + a.sin() * radius, d.z + a.cos() * radius);
            if !free(grid, x, z) || !slots(x, z).iter().all(|&(x, z)| free(grid, x, z)) {
                continue;
            }
            let danger = routes::danger(s, x, z)
                + s.battle
                    .enemies
                    .iter()
                    .filter(|e| {
                        e.owner != s.battle.active
                            && e.hp > 0.
                            && !e.hidden
                            && !enemy_structure(e.kind)
                            && !e.airborne()
                            && e.kind != 1
                            && (e.x - x).hypot(e.z - z) <= if e.on_tower() { 26. } else { 14. }
                    })
                    .map(|e| if e.on_tower() { 4 } else { 1 })
                    .sum::<u32>();
            if danger < risk {
                best = Some((x, z));
                risk = danger;
            }
            if risk == 0 {
                return best;
            }
        }
    }
    best
}

fn slots(x: f32, z: f32) -> [(f32, f32); CAPACITY] {
    [
        (x - 1., z - 1.),
        (x + 1., z - 1.),
        (x - 1., z + 1.),
        (x + 1., z + 1.),
    ]
}
fn unload(s: &mut Simulation, grid: &Navigation, id: usize, f: &mut Sortie, side: Option<usize>) {
    let (x, z) = if side.is_some() {
        (f.pilot.x, f.pilot.z)
    } else {
        airfield::local(&f.apron, -2., 9.4)
    };
    let positions = slots(x, z);
    let mut n = 0;
    for e in &mut s.battle.enemies {
        if e.task != Task::Passenger(id) {
            continue;
        }
        let (x, z) = positions[n % CAPACITY];
        (e.x, e.z) = nearest(grid, x, z);
        e.hidden = false;
        if let Some(side) = side {
            e.objective = side;
            e.assign(Task::Raid);
        } else {
            e.assign(Task::Forming)
        }
        n += 1;
    }
    f.passengers = 0;
}

fn transport(s: &mut Simulation, grid: &Navigation, id: usize, f: &mut Sortie, dt: f32) {
    if f.boarding > 0. {
        board_step(s, grid, id, f, dt);
        return;
    }
    let u = &mut f.pilot;
    if !u.path.is_empty() {
        u.flight.lift = (u.flight.lift + dt * 1.55).min(1.);
        move_in_air(u, dt);
    } else if let Some(d) = f.objective {
        u.flight.lift = (u.flight.lift - dt * 1.35).max(0.18);
        if u.flight.lift <= 0.18 {
            if free(grid, u.x, u.z) {
                unload(s, grid, id, f, Some(d.side));
            }
            f.objective = None;
            airfield::recall(&mut f.pilot);
        }
    } else {
        u.flight.lift = (u.flight.lift - dt * 1.35).max(0.);
        u.angle = f.apron.rotation + std::f32::consts::PI;
        if u.flight.lift == 0. {
            u.flight.returning = false;
            u.phase = 0;
            if f.passengers > 0 {
                unload(s, grid, id, f, None);
            }
        }
    }
}

fn fly(
    s: &mut Simulation,
    grid: &Navigation,
    id: usize,
    f: &mut Sortie,
    enabled: bool,
    dt: f32,
) -> bool {
    if f.available() {
        return false;
    }
    if f.objective.is_some_and(|d| !enabled || !d.valid(s)) {
        if f.boarding > 0. {
            for e in &mut s.battle.enemies {
                if e.task == Task::Boarding(id) {
                    e.assign(Task::Forming)
                }
            }
            f.boarding = 0.;
        }
        f.objective = None;
        airfield::recall(&mut f.pilot);
    }
    if f.pilot.kind == HELICOPTER {
        transport(s, grid, id, f, dt);
        return false;
    }
    let u = &mut f.pilot;
    let busy = s.battle.enemies.iter().any(|e| {
        e.owner == s.battle.active
            && e.hp > 0.
            && e.flight.as_ref().is_some_and(|other| {
                other.pilot.flight.airport == u.flight.airport
                    && other.pilot.flight.motion.occupies()
            })
    });
    airfield::advance_plane(u, &f.apron, busy, dt);
    if !u.flight.motion.moving() && u.flight.lift == 0. && u.path.is_empty() {
        u.phase = 0;
    }
    move_in_air(u, dt);
    if let Some(d) = f.objective {
        if u.flight.lift >= 1. && !u.flight.motion.moving() && (u.x - d.x).hypot(u.z - d.z) <= 4. {
            f.objective = None;
            airfield::recall(u);
            return d.strike(s, id);
        }
    }
    false
}

// Run only after all factions have restored their real HP for this tick.
pub(in crate::combat) fn advance(s: &mut Simulation, grid: &Navigation, dt: f32) -> bool {
    if s.battle.town.age != 6 {
        return false;
    }
    let team = s.battle.active;
    let enabled = s.battle.enabled
        && !s.battle.town.defeated
        && s.battle.enemies.iter().any(|e| {
            e.owner == team && e.hp > 0. && e.kind == AIRFIELD && e.task == Task::Site(1.)
        });
    if enabled {
        schedule(s, grid, dt)
    } else {
        s.battle.town.air_timer = 0.;
    }
    let mut changed = false;
    for id in 0..s.battle.enemies.len() {
        let e = &mut s.battle.enemies[id];
        if e.owner != team || e.hp <= 0. {
            continue;
        }
        let Some(mut f) = e.flight.take() else {
            continue;
        };
        changed |= fly(s, grid, id, &mut f, enabled, dt);
        let e = &mut s.battle.enemies[id];
        (e.x, e.z, e.angle) = (f.pilot.x, f.pilot.z, f.pilot.angle);
        e.flight = Some(f);
    }
    changed
}
