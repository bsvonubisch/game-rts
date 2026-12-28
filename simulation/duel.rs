//! Run both human towns in canonical order on each peer. Each seat owns its
//! orders, economy and vision. The other roster is a projection for targeting
//! and rendering only. No AI or remote writes to the WASM heap.
use super::*;
use settlement::layout::{enemy_site, enemy_unit};

thread_local! { static OTHER: RefCell<Option<Box<Simulation>>> = const { RefCell::new(None) }; }

fn pair<R>(f: impl FnOnce(&mut Simulation, &mut Simulation) -> R) -> R {
    SIM.with(|a| {
        OTHER.with(|b| {
            f(
                a.borrow_mut().as_mut().unwrap(),
                b.borrow_mut().as_mut().unwrap(),
            )
        })
    })
}

// Only rebuild a grid when a tree or deposit appeared/disappeared.
fn share_nodes(from: &Simulation, to: &mut Simulation) {
    let different = from.resources.len() != to.resources.len()
        || from.resources.iter().zip(&to.resources).any(|(x, y)| {
            x.cleared != y.cleared
                || (x.remaining > 0.) != (y.remaining > 0.)
                || x.x != y.x
                || x.z != y.z
        });
    to.resources.clone_from(&from.resources);
    if different {
        rebuild_navigation(to);
    }
}
#[no_mangle]
pub extern "C" fn duel_switch() {
    SIM.with(|a| {
        OTHER.with(|b| {
            let mut a = a.borrow_mut();
            let mut b = b.borrow_mut();
            if let (Some(active), Some(next)) = (a.as_ref(), b.as_mut()) {
                if active.duel && next.duel {
                    share_nodes(active, next);
                }
            }
            std::mem::swap(&mut *a, &mut *b);
        })
    });
}

// Interleaving stable IDs keeps targets valid as either roster grows.
// Even = unit, odd = structure. Empty slots are dead, never selectable.
fn project(view: &mut Simulation, own: &Simulation) {
    naval::project(view, own);
    view.battle.town.age = own.age;
    let r = &mut view.battle.town.local.trains;
    r.output.clone_from(&own.rail.output);
    r.tankers.clone_from(&own.rail.tankers);
    view.battle.town.home = own
        .buildings
        .iter()
        .position(|b| b.kind == 1 && b.active)
        .map(|id| 2 * id + 1);
    let mut dirty = false;
    let size = 2 * own.units.len().max(own.buildings.len());
    while view.battle.enemies.len() < size {
        let mut blank = new_enemy(view, 0, (0., 0.), Task::Reserve);
        blank.hp = 0.;
        view.battle.enemies.push(blank);
    }
    for (i, u) in own.units.iter().enumerate() {
        let e = &mut view.battle.enemies[2 * i];
        e.kind = if u.kind == DRONE {
            air::RIVAL_DRONE
        } else {
            enemy_unit(u.kind, own.age)
        };
        e.x = u.x;
        e.z = u.z;
        e.angle = u.angle;
        e.hp = u.hp;
        e.task = if u.aboard() {
            Task::Passenger(u.carrier.map_or(8192, |car| car * 2))
        } else if let Some((id, k)) = u.garrison.filter(|_| u.garrisoned) {
            Task::Tower(id * 2 + 1, k)
        } else if u.kind == 1 {
            Task::Labor(settlement::Labor::from_player(own, u))
        } else {
            Task::Reserve
        };
        e.hidden = u.aboard() || (own.age >= 6 && u.kind == SPEAR && u.hidden && !u.on_tower());
        e.hit = u.shot;
        e.target_unit = if u.last_enemy >= 0 && u.last_enemy % 2 == 0 {
            u.last_enemy / 2
        } else {
            -1
        };
        e.target_building = if u.last_enemy >= 0 && u.last_enemy % 2 == 1 {
            u.last_enemy / 2
        } else {
            -1
        };
        e.attacking = u.fighting;
        e.raiding_building = u.fighting && e.target_building >= 0;
        e.human_motion = own.output[i * 4 + 3] > 0.;
        e.human_flight =
            airfield::limited(u.kind).then(|| [airfield::display_phase(u), 0., u.flight.lift, -1.]);
    }
    for (i, b) in own.buildings.iter().enumerate() {
        let e = &mut view.battle.enemies[2 * i + 1];
        let live = b.active && b.kind != 3;
        dirty |= live != (e.hp > 0.)
            || (live
                && (b.x != e.x
                    || b.z != e.z
                    || b.rotation != e.angle
                    || enemy_site(b.kind) != e.kind));
        e.hp = if live { b.hp } else { 0. };
        if !live {
            continue;
        }
        e.kind = enemy_site(b.kind);
        e.x = b.x;
        e.z = b.z;
        e.angle = b.rotation;
        e.task = Task::Site(b.progress);
        e.human_mine_level = (b.kind == workplaces::MINE).then_some(b.production.level);
        e.hidden = false;
    }
    if dirty {
        rebuild_navigation(view);
        reroute_units(view);
    }
}

fn resolve(source: &mut Simulation, other: &mut Simulation) {
    naval::resolve(source, other);
    let mut lost = false;
    for (id, amount) in source.hits.drain(..) {
        let i = id / 2;
        if id % 2 == 0 {
            if other.units.get(i).is_some_and(|u| u.hp > 0.) {
                damage_unit(other, i, amount);
            }
        } else if let Some(b) = other.buildings.get(i).filter(|b| b.active) {
            let (x, z) = (b.x, b.z);
            alert(other, x, z);
            lost |= hurt_building(other, i, amount);
        }
    }
    if lost {
        towers::release_invalid(other);
        rebuild_navigation(other);
        reroute_units(other);
    }
}

// A completed crossing is public infrastructure on both navigation grids.
// Site indices can differ between towns. Link them before another order
// can reuse a demolished slot, including the initial Splitwater crossing.
fn share_bridges(owner: &mut Simulation, other: &mut Simulation) {
    let mut dirty = false;
    owner.shared_bridges.retain(|&(id, mirror)| {
        let source = &owner.buildings[id];
        let target = &mut other.buildings[mirror];
        if !source.active || source.kind != 3 {
            target.active = false;
            other.shared_bridges.retain(|&(i, _)| i != mirror);
            dirty = true;
            return false;
        }
        if (target.x, target.z, target.rotation, target.span)
            != (source.x, source.z, source.rotation, source.span)
        {
            target.x = source.x;
            target.z = source.z;
            target.rotation = source.rotation;
            target.span = source.span;
            dirty = true;
        }
        true
    });
    for (id, b) in owner.buildings.iter().enumerate() {
        if b.kind != 3
            || !b.active
            || b.progress < 1.0
            || owner.shared_bridges.iter().any(|&(i, _)| i == id)
        {
            continue;
        }
        let existing = other
            .buildings
            .iter()
            .position(|site| site.active && site.kind == 3 && site.x == b.x && site.z == b.z);
        let mirror = if let Some(i) = existing {
            i
        } else {
            let i = other
                .buildings
                .iter()
                .position(|site| !site.active)
                .unwrap_or(other.buildings.len());
            if i >= MAX_BUILDINGS {
                continue;
            }
            let bridge = Building {
                kind: 3,
                x: b.x,
                z: b.z,
                rotation: b.rotation,
                span: b.span,
                active: true,
                starting: true,
                clearing: false,
                progress: 1.,
                hp: b.hp,
                rally: None,
                training: 0.,
                queue: Vec::new(),
                production: Default::default(),
            };
            if i == other.buildings.len() {
                other.buildings.push(bridge);
            } else {
                other.buildings[i] = bridge;
            }
            dirty = true;
            i
        };
        owner.shared_bridges.push((id, mirror));
        other.shared_bridges.push((mirror, id));
    }
    if dirty {
        rebuild_navigation(other);
        reroute_units(other);
    }
}

// Publish changed footprints before processing the next order, so two
// human builders cannot claim the same plot on one turn.
#[no_mangle]
pub extern "C" fn duel_sites() {
    pair(|a, b| {
        share_bridges(a, b);
        project(b, a)
    })
}

#[no_mangle]
pub extern "C" fn duel_start() {
    pair(|a, b| {
        a.duel = true;
        b.duel = true;
        share_bridges(a, b);
        share_bridges(b, a);
        project(a, b);
        project(b, a);
        refresh(a, 0.);
        refresh(b, 0.);
    })
}

fn eliminated(s: &Simulation) -> bool {
    !s.units.iter().any(|u| u.kind == 1 && u.hp > 0.)
        && !s
            .buildings
            .iter()
            .any(|b| b.active && b.kind == 1 && b.progress >= 1.)
}

// Resolve simultaneous attacks before exposing either snapshot. The initiative
// in a contested harvest alternates every tick.
#[no_mangle]
pub extern "C" fn duel_step(tick: u32) -> u32 {
    let dt = 1. / 30.;
    if tick % 2 == 1 {
        duel_switch();
    }
    step(dt);
    duel_switch();
    step(dt);
    if tick % 2 == 0 {
        duel_switch();
    } else {
        pair(|a, b| share_nodes(a, b));
    }
    pair(|a, b| {
        resolve(a, b);
        resolve(b, a);
        share_bridges(a, b);
        share_bridges(b, a);
        refresh(a, dt);
        refresh(b, dt);
        project(a, b);
        project(b, a);
        snapshot_combat(a);
        snapshot_combat(b);
        a.battle.state_out[13..21].copy_from_slice(&b.battle.state_out[5..13]);
        b.battle.state_out[13..21].copy_from_slice(&a.battle.state_out[5..13]);
        eliminated(a) as u32 | ((eliminated(b) as u32) << 1)
    })
}

#[no_mangle]
pub extern "C" fn duel_hash() -> u32 {
    pair(|a, b| {
        let mut hash = 2166136261u32;
        for s in [a, b] {
            for slice in [
                &s.stock[..],
                &s.freight.report()[..],
                &[
                    s.energy.oil,
                    s.energy.in_transit,
                    s.energy.delivered,
                    s.energy.policy as f32,
                    s.energy.boosting as u8 as f32,
                ],
                &s.rail.output,
                &s.navy.report,
                &s.output,
                &s.details,
                &s.building_output,
                &s.resource_output,
                &s.training_output,
                &s.battle.units_out,
                &s.battle.enemies_out,
            ] {
                for f in slice {
                    hash = (hash ^ f.to_bits()).wrapping_mul(16777619);
                }
            }
            for b in s.buildings.iter().filter(|b| b.active && b.kind == WELL) {
                hash = (hash ^ b.production.oil_tank.to_bits()).wrapping_mul(16777619);
            }
            hash = (hash ^ s.age ^ s.battle.seed).wrapping_mul(16777619);
        }
        hash
    })
}
