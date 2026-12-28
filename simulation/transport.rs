//! Passengers remain the same units. A reservation is created on order and
//! becomes a locked seat only once the passenger has reached the vehicle.
use super::*;

const SEATS: usize = 4;
impl Unit {
    pub fn aboard(&self) -> bool {
        self.garrisoned && self.garrison.is_none()
    }
    pub(crate) fn at_sea(&self)->bool{
        self.aboard() && self.carrier.is_none()
    }
    pub fn on_tower(&self) -> bool {
        self.garrisoned && self.garrison.is_some()
    }
}
fn vehicle(s: &Simulation, id: usize) -> bool {
    s.age >= 6
        && s.units
            .get(id)
            .is_some_and(|u| transport_vehicle(u.kind) && u.hp > 0.)
}
pub(crate) fn reset(u: &mut Unit) {
    u.carrier = None;
    u.garrison = None;
    u.garrisoned = false;
    u.path.clear();
    u.cursor = 0;
    u.job = Job::None;
    u.assignment = None;
    u.interrupted = None;
    u.move_order = None;
    u.fighting = false;
    u.phase = 0;
    u.target = -1;
    u.repath = 0.;
    u.hidden = u.kind == SPEAR;
    u.grace = 0.;
}
#[no_mangle]
pub extern "C" fn board_unit(id: u32, car: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return -1 };
        let (id, car) = (id as usize, car as usize);
        if !vehicle(s, car) {
            return -1;
        }
        let Some(u) = s.units.get(id) else { return -2 };
        if u.hp <= 0. || !matches!(u.kind, 3 | SPEAR | RPG | HEALER | ENGINEER) || u.garrisoned {
            return -2;
        }
        if u.carrier == Some(car) {
            return 1;
        }
        if s.units.iter().filter(|v| v.carrier == Some(car)).count() >= SEATS {
            return -3;
        }
        let c = &s.units[car];
        let stop = airfield::passenger_stop(s, c);
        if c.kind == HELICOPTER && !free(&s.blocked, stop.0, stop.1) {
            return -4;
        }
        let Some(path) = route(&s.blocked, (u.x, u.z), stop) else {
            return -4;
        };
        let u = &mut s.units[id];
        reset(u);
        u.carrier = Some(car);
        u.path = path;
        u.repath = 0.45;
        u.phase = 1;
        u.move_order = Some(unit_orders::MoveOrder::default());
        1
    })
}
// Search in rings around the vehicle. Do not unload across a wall, river edge
// or railing. If the area is crowded, keep the remaining seats occupied.
fn exit(s: &Simulation, car: usize, emergency: bool) -> Option<(f32, f32)> {
    let c = &s.units[car];
    let (x, z) = airfield::passenger_stop(s, c);
    if !emergency && c.kind == HELICOPTER && (!free(&s.blocked, x, z) || !c.path.is_empty()) {
        return None;
    }
    for radius in [2.4, 3.8, 5.2] {
        for k in 0..16 {
            let a = c.angle + std::f32::consts::PI * (1. + (k * 5 % 16) as f32 / 8.);
            let at = (x + radius * a.sin(), z + radius * a.cos());
            if clear_segment(&s.blocked, (x, z), at)
                && !s
                    .units
                    .iter()
                    .any(|u| u.on_ground() && (u.x - at.0).hypot(u.z - at.1) < 1.45)
                && !s
                    .battle
                    .enemies
                    .iter()
                    .any(|e| e.hp > 0. && (e.x - at.0).hypot(e.z - at.1) < 1.45)
            {
                return Some(at);
            }
        }
    }
    emergency.then(|| nearest(&s.blocked, c.x, c.z))
}
fn release(s: &mut Simulation, car: usize, unit: Option<usize>, emergency: bool) -> u32 {
    let mut count = 0;
    for i in 0..s.units.len() {
        if s.units[i].carrier != Some(car) || unit.is_some_and(|id| id != i) {
            continue;
        }
        if s.units[i].aboard() {
            let Some(p) = exit(s, car, emergency) else {
                continue;
            };
            s.units[i].x = p.0;
            s.units[i].z = p.1;
        }
        reset(&mut s.units[i]);
        count += 1;
    }
    count
}
pub fn evacuate(s: &mut Simulation, car: usize) {
    release(s, car, None, true);
}
#[no_mangle]
pub extern "C" fn unload_unit(car: u32, unit: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        let car = car as usize;
        if !vehicle(s, car) {
            return 0;
        }
        if unit == u32::MAX {
            s.units[car].unload = false;
        }
        release(s, car, (unit != u32::MAX).then_some(unit as usize), false)
    })
}
#[no_mangle]
pub extern "C" fn unload_at(car: u32, x: f32, z: f32) -> u32 {
    let ready = SIM.with(|store| {
        store.borrow().as_ref().is_some_and(|s| {
            vehicle(s, car as usize)
                && (s.units[car as usize].kind != HELICOPTER
                    || (x.is_finite()
                        && z.is_finite()
                        && x.abs() <= EDGE
                        && z.abs() <= EDGE
                        && free(&s.blocked, x, z)))
                && s.units.iter().any(|u| u.carrier == Some(car as usize))
        })
    });
    if !ready || move_unit(car, x, z, unit_orders::WITHDRAW) == 0 {
        return 0;
    }
    SIM.with(|store| store.borrow_mut().as_mut().unwrap().units[car as usize].unload = true);
    1
}
pub fn advance(s: &mut Simulation) {
    for id in 0..s.units.len() {
        let u = &s.units[id];
        let Some(car) = u.carrier else { continue };
        let c = &s.units[car];
        let host_position = (c.x, c.z);
        let pos = airfield::passenger_stop(s, c);
        if u.aboard()
            || ((u.x - pos.0).hypot(u.z - pos.1) <= 2.9
                && clear_segment(&s.blocked, (u.x, u.z), pos))
        {
            let u = &mut s.units[id];
            if !u.garrisoned {
                u.garrisoned = true;
                u.path.clear();
                u.cursor = 0;
                u.move_order = None;
                u.phase = 10;
            }
            (u.x, u.z) = host_position;
        } else if u.repath <= 0.
            && u.path
                .last()
                .is_none_or(|p| (p.0 - pos.0).hypot(p.1 - pos.1) > 1.5)
        {
            if let Some(path) = route(&s.blocked, (u.x, u.z), pos) {
                let u = &mut s.units[id];
                u.path = path;
                u.cursor = 0;
                u.repath = 0.45;
            } else {
                reset(&mut s.units[id]);
            }
        }
    }
    for car in 0..s.units.len() {
        if s.units[car].unload
            && s.units[car].path.is_empty()
            && !s
                .units
                .iter()
                .any(|u| u.carrier == Some(car) && !u.garrisoned)
        {
            s.units[car].unload = false;
            release(s, car, None, false);
        }
    }
}
pub fn snapshot(s: &mut Simulation) {
    s.transport_output.clear();
    for u in &s.units {
        // Host ID (-1 for none), state (0 on foot, 1 seated, 2 vehicle with a drop-off).
        s.transport_output.extend_from_slice(&[
            u.carrier.map_or(-1, |i| i as i32),
            if u.unload { 2 } else { u.aboard() as i32 },
        ]);
    }
}
#[no_mangle]
pub extern "C" fn transport_ptr() -> *const i32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.transport_output.as_ptr())
    })
}
