//! Timed map abilities. Positions and durations are game coordinates and game seconds.
use super::*;
const COOLDOWN: f32 = 300.;
const TRAVEL: f32 = 6.;
const STRUCTURE_MULTIPLIER: f32 = 2.5;
const COVER: f32 = 38.;
pub(super) const RIVAL_DRONE: u32 = 28;

#[derive(Default, Clone, Copy)]
struct Cast {
    cooldown: f32,
    remaining: f32,
    from: (f32, f32),
    at: (f32, f32),
    result: f32,
    serial: u32,
}
impl Cast {
    fn start(&mut self, from: (f32, f32), at: (f32, f32)) {
        *self = Self {
            cooldown: COOLDOWN,
            remaining: TRAVEL,
            from,
            at,
            result: 0.,
            serial: self.serial.wrapping_add(1),
        };
    }
}
#[derive(Default)]
pub(super) struct Air {
    casts: [Cast; 2],
    pulse: f32,
    scout_wait: f32,
    ai_wait: f32,
    next_town: usize,
    cast_target: usize,
}
impl Air {
    pub(super) fn write(&self, out: &mut [f32]) {
        for (c, row) in self.casts.iter().zip(out.chunks_exact_mut(8)) {
            row.copy_from_slice(&[
                c.cooldown,
                c.remaining,
                c.from.0,
                c.from.1,
                c.at.0,
                c.at.1,
                c.result,
                c.serial as f32,
            ]);
        }
    }
}
// Seat zero owns the local town. Duel frames project the other human's
// launch into the incoming slot, whose only possible opponent is this seat.
#[no_mangle]
pub extern "C" fn rival_strike_target() -> u32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .map_or(0, |s| s.battle.air.cast_target as u32)
    })
}
#[no_mangle]
pub extern "C" fn launch(id: u32, x: f32, z: f32) -> u32 {
    SIM.with(|store| {
        let mut state = store.borrow_mut();
        let Some(s) = state.as_mut() else { return 0 };
        if !x.is_finite()
            || !z.is_finite()
            || x.abs() > HALF_MAP
            || z.abs() > HALF_MAP
            || s.age < 6
            || s.battle.air.casts[0].cooldown > 0.
        {
            return 0;
        }
        let Some(b) = s
            .buildings
            .get(id as usize)
            .filter(|b| b.active && b.kind == ICBM && b.progress >= 1. && b.hp > 0.)
        else {
            return 0;
        };
        s.battle.air.casts[0].start((b.x, b.z), (x, z));
        1
    })
}
fn ready(s: &Simulation, side: usize, kind: u32) -> impl Iterator<Item = (f32, f32)> + '_ {
    s.buildings
        .iter()
        .filter(move |b| side == 0 && b.active && b.kind == kind && b.progress >= 1. && b.hp > 0.)
        .map(|b| (b.x, b.z))
        .chain(
            s.battle
                .enemies
                .iter()
                .filter(move |e| {
                    side == e.owner + 1
                        && e.hp > 0.
                        && e.task == Task::Site(1.)
                        && enemy_structure(e.kind)
                        && settlement::building_kind(e.kind) == kind
                })
                .map(|e| (e.x, e.z)),
        )
}
fn covered(s: &Simulation, side: usize, x: f32, z: f32) -> bool {
    ready(s, side, ANTI_AIR).any(|p| (p.0 - x).hypot(p.1 - z) <= COVER)
}
fn impact(s: &mut Simulation, side: usize) {
    let (x, z) = s.battle.air.casts[side].at;
    let covered_here = if side == 0 {
        (1..=s.battle.others.len() + 1).any(|i| covered(s, i, x, z))
    } else {
        covered(s, s.battle.air.cast_target, x, z)
    };
    let blocked = covered_here && next_random(&mut s.battle) < 0.6;
    s.battle.air.casts[side].result = if blocked { -1. } else { 1. };
    if blocked {
        return;
    }
    let score = |px: f32, pz: f32| {
        let d = (px - x).hypot(pz - z);
        if d > 15. {
            0.
        } else {
            480. - 20. * d
        }
    };
    // Resolve every occupant at its position on this tick, before destruction
    // can release a garrison or move a passenger to safety.
    let mut changed = false;
    let hits: Vec<_> = s
        .units
        .iter()
        .enumerate()
        .filter(|(_, u)| u.hp > 0.)
        .map(|(i, u)| (i, score(u.x, u.z)))
        .filter(|(_, d)| *d > 0.)
        .collect();
    let mut affected = !hits.is_empty();
    for (i, damage) in hits {
        lose_health(s, i, damage);
    }
    // Resolve rival units before their buildings for the same reason.
    for sites in [false, true] {
        for i in 0..s.battle.enemies.len() {
            let e = &s.battle.enemies[i];
            if e.hp <= 0. || enemy_structure(e.kind) != sites {
                continue;
            }
            let damage = score(e.x, e.z) * if sites { STRUCTURE_MULTIPLIER } else { 1. };
            if damage > 0. {
                changed |= hurt_enemy(s, i, damage);
            }
        }
    }
    for i in 0..s.buildings.len() {
        let b = &s.buildings[i];
        if !b.active || b.kind == 3 {
            continue;
        }
        let damage = score(b.x, b.z) * STRUCTURE_MULTIPLIER;
        if damage > 0. {
            affected = true;
            changed |= hurt_building(s, i, damage);
        }
    }
    if affected && side == 1 {
        alert(s, x, z);
    }
    if changed {
        rebuild_navigation(s);
        reroute_units(s);
    }
}
pub(super) const PLANE_HIT: f32 = 180.;
const DRONE_HIT: f32 = 145.;
pub(super) fn cancel_flight(u: &mut Unit) {
    u.target = -1;
    u.last_enemy = -1;
    u.path.clear();
    u.cursor = 0;
    u.phase = 0;
    airfield::recall(u);
}

// Airport units keep their normal flight orders until explicitly committed.
// Planes return to their own hangar. Only drones are consumed.
fn flight_orders(s: &mut Simulation) {
    let mut changed = false;
    for id in 0..s.units.len() {
        let u = &mut s.units[id];
        if !matches!(u.kind, DRONE | PLANE) || u.hp <= 0. || u.target < 0 {
            continue;
        }
        let target = u.target as usize;
        let Some(e) = s.battle.enemies.get(target).filter(|e| {
            e.hp > 0. && !e.hidden && s.vision.visible(e.x, e.z) && !e.airborne() && !e.on_tower()
        }) else {
            cancel_flight(u);
            continue;
        };
        if u.flight.lift < 1.
            || (e.x - u.x).hypot(e.z - u.z) > if u.kind == PLANE { 4.0 } else { 0.8 }
        {
            u.path.clear();
            u.path.push((e.x, e.z, true));
            u.cursor = 0;
            continue;
        }
        u.shot += 1;
        if u.kind == PLANE {
            u.cooldown = 14.;
            u.target = -1;
            airfield::recall(u);
            changed |= hurt_enemy(s, target, PLANE_HIT);
            continue;
        }
        let hp = u.hp;
        lose_health(s, id, hp);
        changed |= hurt_enemy(s, target, DRONE_HIT);
    }
    if changed {
        rebuild_navigation(s);
        reroute_units(s);
    }
}
pub(super) fn advance(s: &mut Simulation, dt: f32) {
    let teams = s.battle.others.len() + 1;
    if s.age < 6 && (0..teams).all(|i| s.battle.realm(i).age < 6) {
        return;
    }
    for side in 0..2 {
        let cast = &mut s.battle.air.casts[side];
        cast.cooldown = (cast.cooldown - dt).max(0.);
        if cast.remaining > 0. {
            cast.remaining = (cast.remaining - dt).max(0.);
            if cast.remaining == 0. {
                impact(s, side);
            }
        }
    }
    // The global animation channel is shared. Rotate its turn through all
    // eligible towns and choose a different, living opponent for each.
    if s.battle.enabled {
        let start = s.battle.air.next_town;
        let source = (0..teams)
            .map(|offset| (start + offset) % teams)
            .find_map(|team| {
                let t = s.battle.realm(team);
                if t.age < 6 || t.defeated {
                    return None;
                }
                ready(s, team + 1, ICBM).next().map(|pos| (team, pos))
            });
        if let Some((team, from)) = source {
            s.battle.air.ai_wait += dt;
            if s.battle.air.ai_wait >= COOLDOWN && s.battle.air.casts[1].cooldown == 0. {
                let eligible = |role| matches!(role, 2 | 5 | 6 | 12 | 13 | 22 | 26 | 32 | 35 | 36);
                let mut choices = Vec::new();
                for offset in 0..teams {
                    let target = (team
                        + 2
                        + (s.battle.air.casts[1].serial as usize / teams + offset) % teams)
                        % (teams + 1);
                    if target == 0 {
                        choices.extend(
                            s.buildings
                                .iter()
                                .filter(|b| b.active && b.progress >= 1. && eligible(b.kind))
                                .map(|b| (b.x, b.z)),
                        );
                    } else if !s.battle.realm(target - 1).defeated {
                        choices.extend(
                            s.battle
                                .enemies
                                .iter()
                                .filter(|e| {
                                    e.owner + 1 == target
                                        && e.hp > 0.
                                        && e.task == Task::Site(1.)
                                        && eligible(settlement::building_kind(e.kind))
                                })
                                .map(|e| (e.x, e.z)),
                        );
                    }
                    if !choices.is_empty() {
                        let at = choices[(next_random(&mut s.battle) * choices.len() as f32)
                            as usize
                            % choices.len()];
                        s.battle.air.casts[1].start(from, at);
                        s.battle.air.cast_target = target;
                        s.battle.air.next_town = (team + 1) % teams;
                        s.battle.air.ai_wait = 0.;
                        break;
                    }
                }
            }
        }
    }
    // A paid companion can leave a raiding scout car and fly independently.
    s.battle.air.scout_wait -= dt;
    if s.battle.air.scout_wait <= 0. && s.battle.enabled {
        s.battle.air.scout_wait = 12.;
        for team in 0..teams {
            if s.battle.realm(team).age < 6 || s.battle.realm(team).defeated {
                continue;
            }
            factions::activate(s, team);
            s.battle.own_roster(true);
            if let Some(p) = settlement::scout_flight(s) {
                insert_enemy(s, RIVAL_DRONE, p, Task::Raid);
                s.battle.air.scout_wait = 90.;
            }
            s.battle.own_roster(false);
        }
        factions::activate(s, 0);
    }
    // Practice drones remain passive. A paid raid drone gets one building order.
    if s.battle.enabled {
        let goal = s.buildings.iter().position(|b| b.active && b.kind == 1);
        for id in 0..s.battle.enemies.len() {
            let e = &mut s.battle.enemies[id];
            if e.hp <= 0. || e.kind != RIVAL_DRONE || e.task != Task::Raid {
                continue;
            }
            if let Some(target) = goal {
                let b = &s.buildings[target];
                e.target_building = target as i32;
                let dx = b.x - e.x;
                let dz = b.z - e.z;
                if dx.hypot(dz) <= 0.8 {
                    e.hp = 0.;
                    e.hit += 1;
                    let p = (b.x, b.z);
                    if hurt_building(s, target, DRONE_HIT) {
                        rebuild_navigation(s);
                        reroute_units(s);
                    }
                    alert(s, p.0, p.1);
                } else {
                    e.angle = dx.atan2(dz);
                    e.x += e.angle.sin() * dt * 12.;
                    e.z += e.angle.cos() * dt * 12.;
                }
            }
        }
    }
    flight_orders(s);
    s.battle.air.pulse -= dt;
    if s.battle.air.pulse > 0. {
        return;
    }
    s.battle.air.pulse = 0.8;
    // One shared cover check per airborne unit. Overlapping zones never stack.
    for i in 0..s.battle.enemies.len() {
        let e = &s.battle.enemies[i];
        if e.hp > 0. && e.airborne() {
            let player = covered(s, 0, e.x, e.z);
            if player || (1..=teams).any(|side| side != e.owner + 1 && covered(s, side, e.x, e.z)) {
                let kills = s.battle.kills;
                hurt_enemy(s, i, 24.);
                if !player {
                    s.battle.kills = kills;
                }
            }
        }
    }
    if s.duel {
        return;
    }
    for i in 0..s.units.len() {
        let u = &s.units[i];
        if u.hp > 0. && airborne(u.kind) && (1..=teams).any(|team| covered(s, team, u.x, u.z)) {
            damage_unit(s, i, 24.);
        }
    }
}
