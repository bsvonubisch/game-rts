//! Ground combat policy shared by single-player and both seats of a duel.
use super::*;

pub(super) fn reach(u: &Unit, age: u32, e: &Raider) -> f32 {
    let edge = if enemy_structure(e.kind) {
        settlement::footprint(e.kind) - 0.2
    } else {
        0.
    };
    attack_range(u.kind, age) + if u.on_tower() { 4. } else { 0. } + edge
}

fn valid(s: &Simulation, u: &Unit, e: &Raider) -> bool {
    e.hp > 0.
        && !e.hidden
        && !matches!(e.task, Task::Passenger(_))
        && (!siege(u.kind, s.age) || enemy_structure(e.kind))
        && eligible_position(u.kind, s.age, e)
        && s.vision.visible(e.x, e.z)
        && (!sniper(u.kind, s.age) || sniper_target(s, u, e))
}

fn can_fire(s: &Simulation, u: &Unit, e: &Raider, distance: f32) -> bool {
    distance <= reach(u, s.age, e) && (u.on_tower() || clear_approach(&s.blocked, (u.x, u.z), e))
}

pub(super) fn pick(
    s: &Simulation,
    id: usize,
    pursuit: Option<(usize, f32)>,
    engagements: &[(usize, f32, f32)],
) -> Option<usize> {
    let u = &s.units[id];
    if u.withdrawing() || (u.kind == 1 && u.move_order.is_some()) {
        return None;
    }
    // A carrier's passengers may contribute fire without steering the vehicle.
    let order = u.carrier.map_or(u.target, |car| s.units[car].target);
    if let Some(e) = s.battle.enemies.get(order as usize) {
        if valid(s, u, e) && (!u.garrisoned || can_fire(s, u, e, (e.x - u.x).hypot(e.z - u.z))) {
            return Some(order as usize);
        }
    }

    let aggro = if u.kind == 1 {
        1.8
    } else {
        (attack_range(u.kind, s.age) + 2.).max(10.)
    };
    let mut best = None;
    for (i, e) in s.battle.enemies.iter().enumerate() {
        // Keep assistance local even when a radar station reveals the entire map.
        let dx = e.x - u.x;
        let dz = e.z - u.z;
        let committed = pursuit.is_some_and(|(old, _)| old == i);
        if (!committed && (dx.abs() > 44. || dz.abs() > 44.)) || !valid(s, u, e) {
            continue;
        }
        let building = enemy_structure(e.kind);
        if building
            && matches!(
                settlement::building_kind(e.kind),
                FLAG | STATUE | GARDEN | FOUNTAIN | TORCHBEARER | TRACK
            )
        {
            continue;
        }
        let distance = dx.hypot(dz);
        let returning_fire = e.attacking && e.target_unit == id as i32;
        let attacking = e.attacking && (e.target_unit >= 0 || e.target_building >= 0);
        let civilian = !building
            && matches!(
                settlement::roster(e.kind, s.battle.realm(e.owner).age),
                1 | HEALER | CART | TRACTOR | BUILDER | ENGINEER | RESEARCHER | HELICOPTER
            );
        // Villagers defend themselves in close quarters, never raid or chase.
        if u.kind == 1 && (building || distance > aggro || (!e.deployed() && !returning_fire)) {
            continue;
        }
        let shot = can_fire(s, u, e, distance);
        if !shot {
            if !defense::nearby(u, e) && !returning_fire {
                continue;
            }
            // Passing a town is not a command to pursue its workforce. Static
            // targets are opportunities only, unless explicitly ordered.
            if u.garrisoned || building || civilian || sniper(u.kind, s.age) || e.airborne() {
                continue;
            }
            if !(committed
                || returning_fire
                || (distance <= aggro && (e.deployed() || s.duel))
                || (e.raiding_building && e.target_building >= 0 && distance <= 32.)
                || (attacking
                    && s.units.get(e.target_unit as usize).is_some_and(|ally| {
                        ally.hp > 0. && (ally.x - u.x).hypot(ally.z - u.z) < 18.
                    }))
                || engagements
                    .iter()
                    .any(|&(target, x, z)| target == i && (x - u.x).hypot(z - u.z) < 18.))
            {
                continue;
            }
        }

        // A clear shot at a fighter beats a chase. Break off from passive
        // targets to answer incoming fire. Keep launchers focused on armor.
        let priority = if shot && u.kind == FLAK_TEAM && e.airborne() {
            -1
        } else if shot && returning_fire {
            0
        } else if shot && u.kind == RPG && !building && rpg_bonus(e, s.battle.realm(e.owner).age) {
            1
        } else if shot && attacking {
            2
        } else if shot && !building && !civilian {
            3
        } else if returning_fire {
            4
        } else if shot && (u.kind == RPG && building || e.kind == 1) {
            5
        } else if shot && !building {
            6
        } else if shot {
            7
        } else if attacking {
            8
        } else {
            9
        };
        // Keep firing through small distance changes instead of switching
        // direction each time two opponents pass one another.
        let score = distance - reach(u, s.age, e) - if committed { 2. } else { 0. };
        let candidate = (priority, score, i);
        if best.is_none_or(|old| candidate < old) {
            best = Some(candidate);
        }
    }
    best.map(|(_, _, i)| i)
}
