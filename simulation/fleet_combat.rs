//! A single escort per harbor. Movement uses the transport chart. Share fire
//! control between local battles and online duels, including simultaneous hits.
use super::*;

const REBUILD: [f32; 2] = [65., 20.];
const RANGE: [f32; 7] = [0., 13., 16., 18., 21., 23., 26.];
const POWER: [f32; 7] = [0., 15., 23., 40., 68., 75., 56.];
const RELOAD: [f32; 7] = [0., 1.4, 1.5, 2.1, 3.2, 2.5, 1.35];
const HULL: [f32; 7] = [1., 165., 220., 300., 395., 510., 650.];
type ShipId = usize; // slot * 4 + side, as in the snapshot
const TRANSPORT: usize = 0;
const CARGO: usize = 4;
const ESCORT: usize = 8;
#[derive(Clone, Copy, Default, PartialEq)]
enum Orders {
    #[default]
    Guard,
    Station,
    Patrol,
    Screen,
    Convoy,
    Return,
    Raid,
}
#[derive(Clone, Default)]
pub(super) struct Escort {
    boat: Boat,
    pub(super) berth: Point,
    end: Point,
    orders: Orders,
    inbound: bool,
    age: u32,
    reload: f32,
    rethink: f32,
    sortie: f32,
    holding: bool,
    trips: u32,
    shots: u32,
    aim: Point,
    height: f32,
}
fn tier(age: u32, tech: &academy::Academy) -> u32 {
    if tech.knows(academy::SHIPWRIGHTS) {
        age
    } else {
        age.min(2)
    }
}
fn build(
    f: &mut Fleet,
    chart: &Chart,
    g: &Navigation,
    tech: &academy::Academy,
    stock: &mut [f32],
) -> i32 {
    let Some(home) = f.home else { return -1 };
    if f.escort.is_some() {
        return -20;
    }
    if !tech.knows(academy::BOATBUILDING) {
        return -16;
    }
    let age = tier(f.age, tech);
    let (resource, amount) = match age {
        1 => (2, 20.),
        2 | 3 => (3, 30.),
        4 => (POWDER, 35.),
        _ => (METAL, 45.),
    };
    let wood = 90. + 10. * age as f32;
    if stock[0] < wood || stock[resource] < amount {
        return -17;
    }
    let Some(berth) = chart
        .beaches
        .iter()
        .filter(|b| {
            b.region == home.region
                && usable(g, **b)
                && dist(b.sea, home.sea) >= 5.
                && dist(b.sea, home.sea) < 25.
                && f.cargo
                    .as_ref()
                    .is_none_or(|c| dist(c.terminal, b.sea) > 4. && dist(c.stop.sea, b.sea) > 4.)
        })
        .min_by_key(|b| (dist(b.sea, home.sea) * 10.) as u32)
    else {
        return -21;
    };
    if chart.course(g, berth.sea, home.sea).is_none() {
        return -21;
    }
    stock[0] -= wood;
    stock[resource] -= amount;
    f.escort = Some(Escort {
        boat: Boat::launch(*berth),
        berth: berth.sea,
        age,
        sortie: 14.,
        ..Default::default()
    });
    1
}
fn replace(f: &mut Fleet, stock: &mut [f32]) -> i32 {
    if f.boat.hp > 0. {
        return -20;
    }
    let Some(home) = f.home else { return -1 };
    if !charge(stock, REBUILD) {
        return -22;
    }
    f.boat = Boat::launch(home);
    f.beach = Some(home);
    f.target = None;
    f.auto = false;
    1
}
pub(super) fn equip(s: &mut Simulation, f: &mut Fleet, dt: f32) {
    let town = &mut s.battle.town;
    if let Some(e) = &mut f.escort {
        e.age = tier(f.age, &town.academy)
    }
    f.replacements -= dt;
    if f.replacements > 0. {
        return;
    }
    f.replacements = 9.;
    if town.stock[0] > 245. && town.stock[1] > 80. && f.boat.hp <= 0. {
        replace(f, &mut town.stock);
    }
    if town.stock[0] > 320. && f.escort.is_none() {
        build(f, &s.navy.chart, &s.blocked, &town.academy, &mut town.stock);
    }
}
pub(super) fn order(s: &mut Simulation, action: u32, goal: Point) -> i32 {
    let f = &mut s.navy.fleets[0];
    let c = &s.navy.chart;
    let Some(base) = f.home else { return -1 };
    if action == 15 {
        return build(f, c, &s.blocked, &s.academy, &mut s.stock);
    }
    if action == 21 {
        return replace(f, &mut s.stock);
    }
    let Some(e) = &mut f.escort else { return -18 };
    let orders = match action {
        16 | 17 => {
            if c.cells[cell(goal.0, goal.1)] != base.region
                || !clear_water(&s.blocked, goal)
                || !e.boat.sail(c, &s.blocked, goal)
            {
                return -9;
            }
            e.end = goal;
            e.inbound = false;
            if action == 16 {
                Orders::Station
            } else {
                Orders::Patrol
            }
        }
        18 if f.boat.hp > 0. => Orders::Screen,
        19 if f.cargo.is_some() => Orders::Convoy,
        20 => Orders::Return,
        _ => return -19,
    };
    if action > 17 {
        e.boat.path.clear();
    }
    e.rethink = 0.;
    e.orders = orders;
    1
}
fn repair(b: &mut Boat, home: Point, dt: f32) {
    if b.hp > 0. && b.hp < 1. && b.path.is_empty() && dist(b.pos, home) < 1. {
        b.hp = (b.hp + dt * 0.035).min(1.);
    }
}
// Rivals scout a different shore each sortie, using town positions, never
// reading a hidden ship's live coordinates. Break off to escort a troop raid.
fn plan(s: &Simulation, side: usize, e: &mut Escort, f: &Fleet) {
    let sortie = !f.seats.is_empty() || !f.boarding.is_empty();
    if e.boat.hp < 0.33 || !s.battle.enabled && matches!(e.orders, Orders::Raid | Orders::Screen) {
        e.sortie = 22.;
        e.orders = Orders::Return;
        return;
    }
    if e.orders == Orders::Return {
        return;
    }
    if s.battle.enabled && sortie {
        e.orders = Orders::Screen;
        return;
    }
    if e.orders == Orders::Raid {
        if e.sortie <= 0. || e.boat.hp < 0.47 {
            e.orders = Orders::Return;
            e.sortie = 24.;
        }
        return;
    }
    if s.battle.enabled && e.sortie <= 0. && e.boat.hp >= 0.65 {
        let count = s.battle.others.len() + 2;
        let target = (side + 1 + e.trips as usize % (count - 1)) % count;
        e.trips += 1;
        let origin = if target == 0 {
            home(s)
        } else {
            s.battle.realm(target - 1).origin
        };
        let region = f.home.unwrap().region;
        let goal = s.navy.fleets[target]
            .home
            .filter(|b| b.region == region)
            .map(|b| b.land)
            .unwrap_or(origin);
        // Approach the coast, then stay several hull lengths off the dock.
        if let Some(b) = s.navy.chart.landing(&s.blocked, goal, region, 150.) {
            if e.boat.sail(&s.navy.chart, &s.blocked, b.sea) {
                e.end = b.sea;
                e.orders = Orders::Raid;
                e.sortie = 35. + dist(e.boat.pos, b.sea) / 6.;
                return;
            }
        }
        e.sortie = 19.;
    }
    e.orders = if f.cargo.is_some() {
        Orders::Convoy
    } else {
        Orders::Guard
    }
}
fn movement(s: &mut Simulation, side: usize, dt: f32) {
    let mut f = std::mem::take(&mut s.navy.fleets[side]);
    let base = f.home.unwrap();
    f.aggro = (f.aggro - dt).max(0.);
    f.deck_reload -= dt;
    for (time, _) in &mut f.wrecks {
        *time = (*time - dt).max(0.)
    }
    if f.aggro <= 0. {
        repair(&mut f.boat, base.sea, dt);
        if let Some(c) = &mut f.cargo {
            repair(&mut c.boat, c.terminal, dt)
        }
    }
    if let Some(mut e) = f.escort.take() {
        if side == 0 {
            e.age = tier(s.age, &s.academy)
        }
        e.reload -= dt;
        e.sortie -= dt;
        e.rethink -= dt;
        if e.rethink <= 0. {
            e.rethink = 1.;
            if side != 0 {
                plan(s, side, &mut e, &f)
            }
            let goal = match e.orders {
                Orders::Convoy => f.cargo.as_ref().map(|c| c.boat.pos),
                Orders::Screen if f.boat.hp > 0. => Some(f.boat.pos),
                Orders::Patrol => {
                    let next = if e.inbound { e.berth } else { e.end };
                    if dist(next, e.boat.pos) < 0.2 {
                        e.inbound = !e.inbound
                    }
                    Some(if e.inbound { e.berth } else { e.end })
                }
                Orders::Guard | Orders::Return => Some(e.berth),
                Orders::Raid | Orders::Station => Some(e.end),
                _ => {
                    e.orders = Orders::Return;
                    Some(e.berth)
                }
            };
            if let Some(p) = goal {
                let stop = match e.orders {
                    Orders::Screen | Orders::Convoy => 4.8,
                    Orders::Raid => e.age as f32 + 7.,
                    _ => 0.12,
                };
                if dist(e.boat.pos, p) <= stop {
                    e.boat.path.clear()
                } else if e.boat.path.first().is_none_or(|q| dist(*q, p) > 2.) {
                    e.boat.sail(&s.navy.chart, &s.blocked, p);
                }
            }
        }
        if let Some(&goal) = e.boat.path.first() {
            let stop = match e.orders {
                Orders::Screen | Orders::Convoy => 4.5,
                Orders::Raid => e.age as f32 + 6.,
                _ => 0.,
            };
            if dist(goal, e.boat.pos) < stop {
                e.boat.path.clear();
            }
        }
        // Keep the remaining course while exchanging fire. If the defender
        // moves away or sinks, resume the approach without a fresh search.
        let engaging = e.orders == Orders::Raid
            && (0..12).any(|key| {
                key % 4 != side
                    && vessel(s, key).is_some_and(|ship| {
                        dist(ship.pos, e.boat.pos) <= RANGE[e.age as usize] * 0.83
                    })
            });
        e.holding = engaging;
        if !engaging {
            e.boat.advance(&s.blocked, 9. + e.age as f32, dt);
        }
        if f.aggro <= 0. {
            repair(&mut e.boat, e.berth, dt)
        }
        if e.orders == Orders::Return && dist(e.boat.pos, e.berth) < 0.2 && e.boat.hp >= 1. {
            e.orders = Orders::Guard;
        }
        f.escort = Some(e)
    }
    s.navy.fleets[side] = f;
}
fn vessel(s: &Simulation, key: ShipId) -> Option<&Boat> {
    let f = &s.navy.fleets[key % 4];
    f.home?;
    match key - key % 4 {
        TRANSPORT => Some(&f.boat),
        CARGO => Some(&f.cargo.as_ref()?.boat),
        _ => Some(&f.escort.as_ref()?.boat),
    }
    .filter(|b| b.hp > 0.)
}
fn hit(s: &mut Simulation, key: ShipId, amount: f32) {
    let side = key % 4;
    let Some(pos) = vessel(s, key).map(|b| b.pos) else {
        return;
    };
    if side == 0 {
        alert(s, pos.0, pos.1)
    }
    let f = &mut s.navy.fleets[side];
    f.aggro = 12.;
    let kind = key - side;
    let (ship, scale) = match kind {
        TRANSPORT => (&mut f.boat, 0.82),
        CARGO => (&mut f.cargo.as_mut().unwrap().boat, 0.68),
        _ => (&mut f.escort.as_mut().unwrap().boat, 1.),
    };
    ship.hp = (ship.hp - amount / (scale * HULL[f.age as usize])).max(0.);
    if ship.hp > 0. {
        return;
    }
    f.wrecks[kind / 4] = (0.8, pos);
    f.replacements = 28.;
    if kind == ESCORT {
        f.escort = None;
        return;
    }
    if kind == CARGO {
        f.cargo = None;
        f.trade_timer = 30.;
        return;
    }
    f.boat.path.clear();
    f.beach = None;
    f.target = None;
    let boarding = std::mem::take(&mut f.boarding);
    let seats = std::mem::take(&mut f.seats);
    for i in boarding {
        if side == 0 {
            transport::reset(&mut s.units[i]);
        } else if let Some(e) = s.battle.enemies.get_mut(i) {
            e.assign(Task::Returning)
        }
    }
    for i in seats {
        if side == 0 {
            if s.units[i].at_sea() {
                // Do not evacuate a carrier's own passengers into open water.
                if transport_vehicle(s.units[i].kind) {
                    for j in 0..s.units.len() {
                        if s.units[j].carrier == Some(i) && s.units[j].aboard() {
                            lose_health(s, j, f32::MAX);
                        }
                    }
                }
                lose_health(s, i, f32::MAX)
            }
        } else if let Some(e) = s.battle.enemies.get_mut(i) {
            if matches!(e.task, Task::Passenger(_)) {
                e.hp = 0.;
            }
        }
    }
}
pub(super) fn resolve(source: &mut Simulation, other: &mut Simulation) {
    for (kind, amount) in source.navy.pending.drain(..) {
        hit(other, kind, amount)
    }
}

#[derive(Clone, Copy)]
enum Target {
    Ship(ShipId),
    Local(usize),
    Rival(usize),
    Site(usize),
}
struct Shot {
    target: Target,
    point: Point,
    height: f32,
    damage: f32,
}
fn fire(s: &Simulation, side: usize, e: &Escort) -> Option<Shot> {
    let p = e.boat.pos;
    let range = RANGE[e.age as usize];
    let damage = POWER[e.age as usize];
    let mut best = None;
    let mut limit = f32::MAX;
    let mut aim = |target, q: Point, priority: f32, height: f32, scale: f32, reach: f32| {
        let d = dist(q, p);
        if d <= reach && priority + d < limit {
            limit = priority + d;
            best = Some(Shot {
                target,
                point: q,
                height,
                damage: damage * scale,
            })
        }
    };
    for key in 0..12 {
        if key % 4 == side {
            continue;
        }
        if let Some(b) = vessel(s, key) {
            let d = if key >= ESCORT {
                0.
            } else if key < CARGO {
                9.
            } else {
                14.
            };
            aim(Target::Ship(key), b.pos, d, 0.9, 1., range);
        }
    }
    let siege = e.age >= 4 && matches!(e.orders, Orders::Station | Orders::Raid | Orders::Patrol);
    if side != 0 {
        for (i, u) in s.units.iter().enumerate() {
            if u.hp <= 0. || u.aboard() || u.hidden {
                continue;
            }
            let q = (u.x, u.z);
            if e.age == 6 && (u.kind == DRONE || u.flight.lift > 0.) {
                aim(Target::Local(i), q, -9., 7., 0.78, range)
            } else if !airborne(u.kind) && !matches!(u.kind, 1 | HEALER | RESEARCHER) {
                aim(
                    Target::Local(i),
                    q,
                    26.,
                    if u.on_tower() { 4. } else { 1. },
                    0.58,
                    range.min(14.),
                )
            }
        }
        if siege {
            for (i, b) in s.buildings.iter().enumerate() {
                if b.active && b.hp > 0. && b.kind != 3 && b.kind != TRACK {
                    aim(Target::Site(i), (b.x, b.z), 45., 2., 0.42, 15.)
                }
            }
        }
    }
    for (i, r) in s.battle.enemies.iter().enumerate() {
        if r.owner + 1 == side
            || r.hp <= 0.
            || r.hidden
            || matches!(r.task, Task::Passenger(_) | Task::Marker)
        {
            continue;
        }
        let q = (r.x, r.z);
        if (p.0 - q.0).abs() > range || (p.1 - q.1).abs() > range {
            continue;
        }
        if r.airborne() {
            if e.age == 6 {
                aim(Target::Rival(i), q, -9., 7., 0.78, range)
            }
        } else if enemy_structure(r.kind) {
            if siege && r.kind != settlement::RAIL_TILE {
                aim(Target::Rival(i), q, 45., 2., 0.42, 15.)
            }
        } else if !matches!(r.task, Task::Labor(_) | Task::Study) {
            aim(
                Target::Rival(i),
                q,
                26.,
                if r.on_tower() { 4. } else { 1. },
                0.58,
                range.min(14.),
            )
        }
    }
    best
}
// Shore batteries use the unit's normal cooldown. An archer cannot fire at
// both a troop and a ship in the same reload, including in an online duel.
fn battery(
    s: &Simulation,
    side: usize,
    kind: u32,
    age: u32,
    pos: Point,
    tower: bool,
    air: bool,
) -> Option<(ShipId, f32)> {
    let (reach, power) = match kind {
        PLANE if air => (20., 96.),
        3 | CANNON | TREBUCHET | HEAVY | RPG | CARRIAGE => (
            attack_range(kind, age) + if tower { 5. } else { 0. },
            match kind {
                3 => 7. + age as f32,
                CANNON | HEAVY | TREBUCHET => 55.,
                RPG => 48.,
                _ => 14.,
            },
        ),
        _ => return None,
    };
    let mut best = None;
    let mut limit = reach;
    for key in 0..12 {
        if key % 4 == side {
            continue;
        }
        if let Some(b) = vessel(s, key) {
            let d = dist(pos, b.pos);
            if d <= limit {
                best = Some((key, power));
                limit = d
            }
        }
    }
    best
}
fn shoots(s: &Simulation, side: usize) -> bool {
    if side == 0 {
        return true;
    }
    !s.duel && (s.battle.enabled || s.navy.fleets[side].aggro > 0.)
}
// Count actual ranged passengers, not empty seats or units still ashore.
// A shared deck timer caps the number firing regardless of boarding order.
fn deck(s: &Simulation, side: usize) -> Option<(ShipId, f32)> {
    let f = &s.navy.fleets[side];
    if f.age < 2 || f.deck_reload > 0. || f.seats.is_empty() || f.auto && f.beach.is_some() {
        return None;
    }
    let crew = f
        .seats
        .iter()
        .filter(|&&id| {
            if side == 0 {
                s.units
                    .get(id)
                    .is_some_and(|u| u.hp > 0. && u.kind == 3 && u.at_sea())
            } else {
                s.battle.enemies.get(id).is_some_and(|e| {
                    e.hp > 0. && e.kind == 3 && matches!(e.task, Task::Passenger(_))
                })
            }
        })
        .take(2)
        .count();
    if crew == 0 {
        return None;
    }
    battery(s, side, 3, f.age, f.boat.pos, false, false)
        .map(|(key, power)| (key, power * crew as f32))
}
fn fight(s: &mut Simulation) {
    let mut hits = vec![];
    let mut shots = vec![];
    for side in 0..4 {
        if !shoots(s, side) {
            continue;
        }
        if let Some(deck_hit) = deck(s, side) {
            hits.push(deck_hit);
            s.navy.fleets[side].deck_reload = 1.6
        }
        let Some(e) = &s.navy.fleets[side].escort else {
            continue;
        };
        if e.reload > 0. || e.orders == Orders::Return {
            continue;
        }
        if let Some(shot) = fire(s, side, e) {
            let e = s.navy.fleets[side].escort.as_mut().unwrap();
            e.aim = shot.point;
            e.height = shot.height;
            e.shots = e.shots.wrapping_add(1);
            e.reload = RELOAD[e.age as usize];
            shots.push(shot)
        }
    }
    for i in 0..s.units.len() {
        let u = &s.units[i];
        if u.hp <= 0. || u.cooldown > 0. || u.aboard() || u.fighting || u.grace > 0. {
            continue;
        }
        if let Some(hit) = battery(
            s,
            0,
            u.kind,
            s.age,
            (u.x, u.z),
            u.on_tower(),
            u.flight.lift > 0.,
        ) {
            s.units[i].cooldown = if u.kind == PLANE {
                4.
            } else {
                attack_period(u.kind, s.age, u.shot).max(0.9)
            };
            hits.push(hit)
        }
    }
    if !s.duel {
        for i in 0..s.battle.enemies.len() {
            let r = &s.battle.enemies[i];
            if r.hp <= 0.
                || r.cooldown > 0.
                || r.attacking
                || enemy_structure(r.kind)
                || matches!(r.task, Task::Passenger(_) | Task::Marker | Task::Labor(_))
                || !shoots(s, r.owner + 1)
            {
                continue;
            }
            let age = s.battle.realm(r.owner).age;
            let kind = settlement::roster(r.kind, age);
            if let Some(hit) = battery(
                s,
                r.owner + 1,
                kind,
                age,
                (r.x, r.z),
                r.on_tower(),
                r.airborne(),
            ) {
                s.battle.enemies[i].cooldown = if kind == PLANE {
                    4.
                } else {
                    attack_period(kind, age, r.hit).max(0.9)
                };
                hits.push(hit)
            }
        }
    }
    let mut dirty = false;
    for shot in shots {
        match shot.target {
            Target::Ship(key) => hits.push((key, shot.damage)),
            Target::Local(i) => damage_unit(s, i, shot.damage),
            Target::Rival(i) => {
                if s.battle.enemies[i].hp > 0. {
                    dirty |= hurt_enemy(s, i, shot.damage)
                }
            }
            Target::Site(i) => {
                if s.buildings[i].active {
                    alert(s, shot.point.0, shot.point.1);
                    dirty |= hurt_building(s, i, shot.damage)
                }
            }
        }
    }
    if dirty {
        towers::release_invalid(s);
        rebuild_navigation(s);
        reroute_units(s)
    }
    for (key, amount) in hits {
        if s.duel {
            s.navy.pending.push((key - key % 4, amount))
        } else {
            hit(s, key, amount)
        }
    }
}
pub(super) fn advance(s: &mut Simulation, dt: f32) {
    if s.navy.chart.cells.is_empty() {
        return;
    }
    for side in 0..4 {
        if s.navy.fleets[side].home.is_none() || s.duel && side != 0 {
            continue;
        }
        if side > 0 && s.battle.realm(side - 1).defeated {
            s.navy.fleets[side] = Fleet::default();
            continue;
        }
        movement(s, side, dt);
    }
    s.navy.volley -= dt;
    if s.navy.volley <= 0. {
        s.navy.volley = 0.16;
        if s.navy.fleets.iter().any(|f| f.home.is_some()) {
            fight(s)
        }
    }
}
pub(super) fn reveal(s: &mut Simulation) {
    if let Some(e) = &s.navy.fleets[0].escort {
        let p = e.boat.pos;
        s.vision.reveal(p.0, p.1, RANGE[e.age as usize] + 14.);
    }
}
pub(super) fn snapshot(s: &Simulation, out: &mut Vec<f32>) {
    for (side, f) in s.navy.fleets.iter().enumerate() {
        let Some(e) = &f.escort else { continue };
        let p = e.boat.pos;
        if side != 0 && !s.vision.visible(p.0, p.1) {
            continue;
        }
        let shot = side == 0 || s.vision.visible(e.aim.0, e.aim.1);
        out.extend([
            (side + 8) as f32,
            e.age as f32,
            if shot { e.aim.0 } else { 0. },
            if shot { e.aim.1 } else { 0. },
            if shot { e.shots as f32 } else { 0. },
            e.height,
            p.0,
            p.1,
            e.boat.angle,
            e.boat.hp,
            RANGE[e.age as usize],
            if side == 0 { e.orders as u8 as f32 } else { 0. },
            0.,
            (!e.holding && !e.boat.path.is_empty()) as u8 as f32,
            RELOAD[e.age as usize],
            e.trips as f32,
            POWER[e.age as usize],
            0.,
            0.,
            0.,
        ]);
    }
    // A brief tombstone distinguishes a sinking from leaving line of sight.
    for (side, f) in s.navy.fleets.iter().enumerate() {
        for (slot, &(left, p)) in f.wrecks.iter().enumerate() {
            if left <= 0. || side != 0 && !s.vision.visible(p.0, p.1) {
                continue;
            }
            let mut row = [0.; 20];
            row[0] = (12 + slot * 4 + side) as f32;
            row[6] = p.0;
            row[7] = p.1;
            out.extend(row);
        }
    }
}
