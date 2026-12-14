//! Airport parking and the town-wide fleet reservation. All coordinates
//! below are local to the same 32 x 16 footprint as modern-buildings.ts.
use super::*;
mod runway;
pub use runway::{advance as advance_plane, departure_route, display_phase};

pub fn limited(k: u32) -> bool {
    matches!(k, PLANE | HELICOPTER)
}
pub fn full(s: &Simulation, k: u32) -> bool {
    if !limited(k) {
        return false;
    }
    let living = s.units.iter().filter(|u| u.kind == k && u.hp > 0.).count();
    let queued = s
        .buildings
        .iter()
        .filter(|b| b.active && b.kind == AIRPORT)
        .flat_map(|b| &b.queue)
        .filter(|r| r.kind == k)
        .count();
    living + queued >= if k == PLANE { 2 } else { 1 }
}

#[derive(Default)]
pub struct Flight {
    pub motion: runway::Motion,
    pub airport: Option<usize>,
    pub bay: usize,
    pub lift: f32,
    pub idle: f32,
    pub returning: bool,
    pub home: Option<(f32, f32)>,
}
/// Shared airport geometry for either side of a match.
#[derive(Clone, Copy)]
pub struct Apron {
    pub x: f32,
    pub z: f32,
    pub rotation: f32,
}
impl From<&Building> for Apron {
    fn from(b: &Building) -> Self {
        Self {
            x: b.x,
            z: b.z,
            rotation: b.rotation,
        }
    }
}
pub fn local(b: &Apron, x: f32, z: f32) -> (f32, f32) {
    let (sn, cs) = b.rotation.sin_cos();
    (b.x + x * cs + z * sn, b.z - x * sn + z * cs)
}
pub fn stands(b: &Apron, kind: u32, bay: usize) -> (f32, f32) {
    if kind == HELICOPTER {
        local(b, -2., 3.)
    } else {
        runway::stand(b, bay)
    }
}
pub fn reserve(s: &Simulation, index: usize, kind: u32) -> Flight {
    let bay = usize::from(
        kind == PLANE
            && s.units.iter().any(|u| {
                u.hp > 0. && u.kind == PLANE && u.flight.airport == Some(index) && u.flight.bay == 0
            }),
    );
    Flight {
        airport: Some(index),
        bay,
        home: Some(stands(&(&s.buildings[index]).into(), kind, bay)),
        ..Default::default()
    }
}

pub fn recall(u: &mut Unit) {
    if let Some((x, z)) = u.flight.home {
        if u.kind == PLANE {
            // The plane must line up with the current runway, not the stand.
            u.path.clear();
        } else {
            u.path = unit_orders::flight(x, z);
        }
        u.cursor = 0;
        u.phase = 1;
        u.flight.returning = true;
    }
}

// Replace the aircraft's orders, leaving its passengers and runway motion intact.
// -1 means no usable airport, 0 already parked, 1 order accepted.
#[no_mangle]
pub extern "C" fn return_aircraft(id: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return -1 };
        let Some(u) = s.units.get_mut(id as usize) else {
            return -1;
        };
        if !limited(u.kind)
            || u.hp <= 0.
            || !u
                .flight
                .airport
                .and_then(|i| s.buildings.get(i))
                .is_some_and(|b| b.active && b.kind == AIRPORT && b.progress >= 1. && b.hp > 0.)
        {
            return -1;
        }
        let Some(home) = u.flight.home else { return -1 };
        if u.flight.returning {
            return 1;
        }
        let parked = !u.flight.motion.moving()
            && u.flight.lift == 0.
            && (u.x - home.0).hypot(u.z - home.1) < 0.12;
        let ordered = !u.path.is_empty() || u.target >= 0 || u.unload;
        u.unload = false;
        u.fighting = false;
        u.target = -1;
        u.last_enemy = -1;
        u.move_order = None;
        u.flight.idle = 0.;
        if parked {
            // Cancel a queued departure without lifting off from the pad.
            u.path.clear();
            u.cursor = 0;
            u.phase = 0;
            return ordered as i32;
        }
        recall(u);
        1
    })
}

// The pad sits on the solid foundation. Passengers use the apron entrance.
pub fn passenger_stop(s: &Simulation, u: &Unit) -> (f32, f32) {
    if u.kind == HELICOPTER && u.flight.lift < 0.05 {
        if let Some(b) = u
            .flight
            .airport
            .and_then(|i| s.buildings.get(i))
            .filter(|b| b.active && b.kind == AIRPORT)
        {
            return local(&b.into(), -2., 9.4);
        }
    }
    (u.x, u.z)
}

pub fn advance(s: &mut Simulation, dt: f32) {
    if s.age < 6 {
        return;
    }
    for id in 0..s.units.len() {
        let u = &s.units[id];
        if u.hp <= 0. || !limited(u.kind) {
            continue;
        }
        let passengers = u.kind == HELICOPTER && s.units.iter().any(|p| p.carrier == Some(id));
        let active = |b: &Building| b.active && b.kind == AIRPORT && b.progress >= 1.;
        let mut airport = u
            .flight
            .airport
            .filter(|&i| s.buildings.get(i).is_some_and(active));
        if airport.is_none() {
            airport = s.buildings.iter().position(active);
            if let Some(i) = airport {
                let mut next = reserve(s, i, u.kind);
                next.lift = 1.;
                s.units[id].flight = next;
            } else {
                let u = &mut s.units[id];
                u.flight = Flight {
                    lift: 1.,
                    ..Default::default()
                };
                continue;
            }
        }
        let b = &s.buildings[airport.unwrap()];
        let busy = s.units[id].kind == PLANE
            && s.units.iter().enumerate().any(|(i, other)| {
                id != i
                    && other.hp > 0.
                    && other.flight.airport == airport
                    && other.flight.motion.occupies()
            });
        let u = &mut s.units[id];
        let home = stands(&b.into(), u.kind, u.flight.bay);
        if u.flight.home != Some(home) {
            // A relocated airport takes parked aircraft with it. Airborne
            // orders keep their destinations and use the new return point.
            u.flight.home = Some(home);
            if u.kind == PLANE {
                u.flight.motion = runway::Motion::Free;
                if u.flight.lift == 0. {
                    (u.x, u.z) = home;
                } else {
                    u.flight.lift = 1.;
                }
                if u.flight.returning {
                    recall(u);
                }
            } else if u.flight.lift == 0. && u.path.is_empty() {
                (u.x, u.z) = home;
            } else if u.flight.returning {
                recall(u);
            }
        }
        if u.kind == PLANE {
            runway::advance(u, &b.into(), busy, dt);
            continue;
        }
        let waiting = u.path.is_empty() && u.target < 0;
        let parked = waiting && (u.x - home.0).hypot(u.z - home.1) < 0.12;
        if parked {
            u.flight.lift = (u.flight.lift - dt * 1.35).max(0.);
            u.flight.returning = false;
            u.angle = b.rotation + std::f32::consts::PI;
            u.phase = 0;
            u.flight.idle = 0.;
        } else {
            u.flight.lift = (u.flight.lift + dt * 1.55).min(1.);
            if waiting && !passengers {
                u.flight.idle += dt;
                if u.flight.idle > 6. {
                    recall(u);
                }
            } else {
                u.flight.idle = 0.;
            }
        }
    }
}
