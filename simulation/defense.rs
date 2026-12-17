//! Temporary posts belong to an interrupted idle order. A new player order
//! discards the post with the saved order, including during a withdrawal.
use super::*;

const QUIET: f32 = 6.;
const WATCH: f32 = 30.;
// A Rail City district can be more than 100 units from the muster point.
const RADIUS: f32 = 138.;
pub(super) fn signal(battle: &mut Battle, x: f32, z: f32) {
    if !battle
        .distress
        .iter()
        .any(|&(px, pz)| (px - x).hypot(pz - z) < 16.)
    {
        battle.distress.push((x, z));
    }
}

#[derive(Default)]
pub(crate) struct Watch {
    post: Option<(f32, f32)>,
    remaining: f32,
}

pub(super) fn contact(u: &mut Unit) {
    if let Some(watch) = u.interrupted.as_mut().and_then(|o| o.watch.as_mut()) {
        watch.remaining = if watch.post.is_some() { WATCH } else { QUIET };
    }
}

pub(super) fn hold(u: &mut Unit, grid: &Navigation, dt: f32) -> bool {
    let Some(watch) = u.interrupted.as_mut().and_then(|o| o.watch.as_mut()) else {
        return false;
    };
    watch.remaining -= dt;
    if watch.remaining <= 0. {
        return false;
    }
    if u.phase == 7 {
        u.path.clear();
        u.cursor = 0;
        u.pursuit = None;
        u.target = -1;
        u.last_enemy = -1;
        u.repath = 0.;
    }
    if let Some(at) = watch.post {
        if u.path.is_empty() && u.repath <= 0. && (at.0 - u.x).hypot(at.1 - u.z) > 2. {
            u.repath = 1.;
            if let Some(path) = route(grid, (u.x, u.z), at) {
                u.path = path;
                u.cursor = 0;
            } else {
                return false;
            }
        }
    }
    u.phase = if u.path.is_empty() { 0 } else { 1 };
    true
}

pub(super) fn nearby(u: &Unit, e: &Raider) -> bool {
    u.interrupted
        .as_ref()
        .and_then(|o| o.watch.as_ref())
        .and_then(|w| w.post)
        .is_none_or(|(x, z)| (e.x - x).hypot(e.z - z) <= 30.)
}

pub(super) fn assign(s: &mut Simulation) {
    for (x, z) in s.battle.distress.drain(..) {
        let mut available = Vec::new();
        let mut guarding = 0;
        for (i, u) in s.units.iter_mut().enumerate() {
            if !u.on_ground()
                || u.garrison.is_some()
                || u.carrier.is_some()
                || u.grace > 0.
                || u.move_order.is_some()
                || u.target >= 0
                || sniper(u.kind, s.age)
                || !matches!(
                    u.kind,
                    0 | 2 | 3 | SPEAR | KNIGHT | CARRIAGE | HEAVY | SCOUT | RPG | FLAK_TEAM
                )
                || siege(u.kind, s.age)
            {
                continue;
            }
            if let Some(order) = &mut u.interrupted {
                let Some(watch) = &mut order.watch else {
                    continue;
                };
                if let Some((px, pz)) = watch.post {
                    if (px - x).hypot(pz - z) < 16. {
                        guarding += 1;
                        watch.remaining = WATCH;
                    }
                    continue;
                }
            } else if !u.path.is_empty() || u.fighting || !matches!(u.job, Job::None) {
                continue;
            }
            let d = (u.x - x).hypot(u.z - z);
            if d <= RADIUS {
                available.push((d, i));
            }
        }
        // Repeated hits and adjacent targets share a single response group.
        let count = (available.len() + guarding)
            .div_ceil(4)
            .min(8)
            .saturating_sub(guarding);
        available.sort_by(|a, b| a.0.total_cmp(&b.0));
        for (n, (d, i)) in available.into_iter().take(count).enumerate() {
            let u = &mut s.units[i];
            if u.interrupted.is_none() {
                remember_combat_order(u);
            }
            let dx = (u.x - x) / d.max(1.);
            let dz = (u.z - z) / d.max(1.);
            let offset = (n as f32 - (count - 1) as f32 * 0.5) * 2.;
            let post = (x + dx * 3. - dz * offset, z + dz * 3. + dx * offset);
            u.interrupted.as_mut().unwrap().watch = Some(Watch {
                post: Some(post),
                remaining: WATCH,
            });
            u.fighting = true;
        }
    }
}
