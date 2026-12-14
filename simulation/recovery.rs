//! A destroyed depot leaves a fallback hand-in point for the rebuild.
//! No starting stock or free buildings. Crews still make the round trip.
use super::*;

pub(super) fn drop_point(s: &Simulation) -> Option<(f32, f32)> {
    let (x, z) = s.battle.lost_store?;
    if s.buildings
        .iter()
        .any(|b| b.active && matches!(b.kind, 1 | WAREHOUSE) && b.progress >= 1.)
    {
        return None;
    }
    let bill = cost(1);
    if s.stock[0] >= bill[0] && s.stock[1] >= bill[1] {
        return None;
    }
    Some(nearest(&s.blocked, x, z))
}

// Snapshot status. Keep the match playable so a pending queue, a reclaimed
// order or a surviving army can still change the outcome.
fn status(s: &Simulation) -> u32 {
    if !s.battle.worker_lost && s.battle.lost_store.is_none() {
        return 0;
    }
    let mut store = false;
    for b in s
        .buildings
        .iter()
        .filter(|b| b.active && b.kind == 1 && b.progress >= 1.)
    {
        if b.queue.iter().any(|r| r.kind == 1) {
            return 0;
        }
        store = true;
    }
    if !s.units.iter().any(|u| u.kind == 1 && u.hp > 0.) {
        if store {
            let price = recruit_price(1, s.age, &s.academy);
            if s.stock
                .iter()
                .zip(price)
                .all(|(stock, need)| *stock + 0.001 >= need)
                && reserved_population(s) < housing_capacity(s)
            {
                return 3;
            }
            if s.buildings.iter().any(|b| b.active && !b.queue.is_empty()) {
                return 4;
            }
        }
        return 5;
    }
    if store || s.battle.lost_store.is_none() {
        return 0;
    }
    if s.buildings.iter().any(|b| b.active && b.kind == 1) {
        return 6;
    }
    if drop_point(s).is_some() {
        1
    } else {
        2
    }
}

#[no_mangle]
pub extern "C" fn recovery_state() -> u32 {
    SIM.with(|store| store.borrow().as_deref().map_or(0, status))
}
