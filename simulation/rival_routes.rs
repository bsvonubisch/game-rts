//! Choose a route for each group at departure. A route is an order on the
//! existing navigation grid, never a new crossing or a shortcut through walls.
use super::*;

pub(super) fn danger(s: &Simulation, x: f32, z: f32) -> u32 {
    s.units
        .iter()
        .filter(|u| {
            u.hp > 0.
                && !u.hidden
                && !u.aboard()
                && u.kind != 1
                && (u.x - x).hypot(u.z - z) <= if u.garrisoned { 26. } else { 14. }
        })
        .map(|u| if u.garrisoned { 4 } else { 1 })
        .sum()
}

// On a large settlement a river landing may still be a long way from
// the town. Approach a different section of its edge on subsequent visits.
fn inland(s: &Simulation, west: f32, z: f32) -> (f32, f32) {
    let direct = ((west - 27.).min(0.), z);
    if s.age.min(s.battle.town.age) < 2 {
        return direct;
    }
    let side = z.signum();
    // Stay outside the town's bounding edge, even if a valuable inside
    // building would otherwise score well behind an unbroken wall.
    let boundary = s
        .buildings
        .iter()
        .filter(|b| b.active && b.kind != 3 && b.x < west)
        .map(|b| b.z * side)
        .fold(0., f32::max);
    let mut exits = Vec::new();
    for b in &s.buildings {
        if !b.active || b.kind == 3 || b.x >= west || b.z * side < 0. || (z - b.z) * side < 0. {
            continue;
        }
        let x = b.x.min(west - 9.);
        let edge = side * (boundary + 16.).min(z.abs());
        let score = (z - b.z).abs() + (west - x).abs() * 0.16 + danger(s, x, b.z) as f32 * 1.8;
        exits.push((score, (x, edge)));
    }
    exits.sort_by(|a, b| a.0.total_cmp(&b.0));
    let Some(&(_, best)) = exits.first() else {
        return direct;
    };
    if s.battle.town.raid_roll % 3 == 2 {
        if let Some((_, other)) = exits
            .iter()
            .find(|(score, p)| *score <= exits[0].0 + 22. && (p.0 - best.0).abs() > 21.)
        {
            return *other;
        }
    }
    best
}

pub(in crate::combat) fn approaches(s: &Simulation) -> Vec<Approach> {
    let mut routes = s.fronts.clone();
    for b in &s.buildings {
        if !b.active || b.kind != 3 || b.progress < 1. {
            continue;
        }
        let (sn, cs) = b.rotation.sin_cos();
        let d = (b.span as f32 * 0.5 + 5.).copysign(cs);
        routes.push(Approach {
            via: (b.x, b.z),
            exit: (b.x - d * cs, b.z + d * sn),
        });
    }
    for &(west, z) in &s.fords {
        routes.push(Approach {
            via: (west + 10., z),
            exit: inland(s, west, z),
        });
    }
    if routes.len() <= 1 && s.fronts.is_empty() && s.fords.is_empty() {
        // On a single crossing, the standard path already leads there.
        return Vec::new();
    }

    let n = routes.len();
    let mut roll = s.battle.town.raid_roll;
    routes.rotate_left((roll as usize + s.battle.wave as usize) % n);
    // Reconsider defenses every wave, but don't repeat the same route
    // forever just because it has one fewer defender. Compare whole lanes.
    let history = s.battle.town.last_approaches;
    routes.sort_by_cached_key(|r| {
        let risk = (0..=6)
            .map(|i| {
                let t = i as f32 / 6.;
                danger(
                    s,
                    r.via.0 + (r.exit.0 - r.via.0) * t,
                    r.via.1 + (r.exit.1 - r.via.1) * t,
                )
            })
            .sum::<u32>();
        let recent = |i: usize| history[i].is_some_and(|z| (z - r.via.1).abs() < 18.);
        let variation = if roll == 0 {
            0
        } else {
            roll = roll.wrapping_mul(1664525).wrapping_add(1013904223);
            (roll >> 16) % 46
        };
        (if roll == 0 {
            risk.min(80)
        } else {
            risk.min(80) / 4
        }) + variation
            + if recent(0) {
                130
            } else if recent(1) {
                24
            } else {
                0
            }
    });
    routes
}

// Finish the flank before attacking. A blocked route falls back to normal targeting.
pub(in crate::combat) fn flank(e: &mut Raider, grid: &Navigation, front: Approach) -> bool {
    let middle = nearest(grid, front.via.0, front.via.1);
    let Some(mut path) = route(grid, (e.x, e.z), middle) else {
        return false;
    };
    let inland = nearest(grid, front.exit.0, front.exit.1);
    let Some(exit) = route(grid, middle, inland) else {
        return false;
    };
    path.extend(exit);
    e.path = path;
    e.flanking = true;
    true
}
