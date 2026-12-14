//! Airport-local ground movements. The pilot's current order stays on the
//! unit while the runway owns motion, so a new destination cannot skip taxiing.
use super::{local, Apron, Building, Unit};
use std::f32::consts::{FRAC_PI_2, PI, TAU};

// Match the painted lines in modern-buildings.ts, before airport rotation.
const STRIP: f32 = -5.76;
const LANE: f32 = -2.62;
const END: f32 = 13.65;
const LINEUP: f32 = 12.35;
const STAND: f32 = 0.62;
const TAXI_SPEED: f32 = 6.;
const ROLL_TIME: f32 = 2.3;
const TURN: f32 = 7.;

#[derive(Default, Clone, Copy)]
pub enum Motion {
    #[default]
    Free,
    Depart(f32),
    Arrive(f32),
    Hold(f32),
}
impl Motion {
    pub fn moving(self) -> bool {
        !matches!(self, Self::Free)
    }
    pub fn occupies(self) -> bool {
        matches!(self, Self::Depart(_) | Self::Arrive(_))
    }
}
fn bay_x(bay: usize) -> f32 {
    [-12.48, -8.54][bay]
}
pub fn stand(b: &Apron, bay: usize) -> (f32, f32) {
    local(b, bay_x(bay), STAND)
}

// Blend between consecutive straight sections instead of snapping through
// right angles. The two nearest bends must also fit the shorter, outer bay.
fn ramp(d: f32, r: f32) -> f32 {
    if d <= -r {
        0.
    } else if d >= r {
        d
    } else {
        (d + r).powi(2) / (4. * r)
    }
}
fn taxi_point(bay: usize, side: f32, d: f32) -> (f32, f32) {
    let x = bay_x(bay);
    let span = END - side * x;
    let r = (span * 0.5).min(1.2);

    let a = ramp(d - (STAND - LANE), r);
    let b = ramp(d - (STAND - LANE + span), r);
    let c = ramp(d - (STAND - STRIP + span), 1.25);
    (x + side * (a - b - c), STAND - d + a - b + c)
}
fn taxi(u: &mut Unit, b: &Apron, side: f32, t: f32) {
    let d = t * TAXI_SPEED;
    let p = taxi_point(u.flight.bay, side, d);
    let next = taxi_point(u.flight.bay, side, d - 0.04 * side);
    (u.x, u.z) = local(b, p.0, p.1);
    u.angle = b.rotation + (next.0 - p.0).atan2(next.1 - p.1);
    u.flight.lift = 0.;
}
fn taxi_time(bay: usize, side: f32) -> f32 {
    (STAND - STRIP + END - side * bay_x(bay) + END - LINEUP) / TAXI_SPEED
}
fn roll_x(t: f32) -> f32 {
    -LINEUP + t * (TAXI_SPEED + 4. * t)
}
fn roll(u: &mut Unit, b: &Apron, t: f32, direction: f32) {
    let x = roll_x(t);
    (u.x, u.z) = local(b, x * direction, STRIP);
    u.angle = b.rotation + FRAC_PI_2;
    // Keep wheels down for most of the strip, then ease up past the end.
    let f = ((x - 3.) / (roll_x(ROLL_TIME) - 3.)).clamp(0., 1.);
    u.flight.lift = f * f * (3. - 2. * f);
}

// The existing selection snapshots carry an activity code and remaining
// waypoints. Keep the special ground legs out of the player's command queue.
pub fn display_phase(u: &Unit) -> f32 {
    match u.flight.motion {
        Motion::Free if u.flight.lift == 0. && !u.path.is_empty() => 28.,
        Motion::Depart(t) if t < taxi_time(u.flight.bay, -1.) => 29.,
        Motion::Depart(_) => 30.,
        Motion::Free if u.flight.returning => 31.,
        Motion::Hold(_) => 32.,
        Motion::Arrive(t) if t < ROLL_TIME => 33.,
        Motion::Arrive(_) => 34.,
        Motion::Free => u.phase as f32,
    }
}

pub fn departure_route(u: &Unit, buildings: &[Building], route: &mut Vec<f32>) {
    let elapsed = match u.flight.motion {
        Motion::Free if u.flight.lift == 0. => 0.,
        Motion::Depart(t) => t,
        _ => return,
    };
    let Some(b) = u.flight.airport.and_then(|id| buildings.get(id)) else {
        return;
    };
    let mut add = |p: (f32, f32)| {
        let (x, z) = local(&b.into(), p.0, p.1);
        route.extend_from_slice(&[x, z]);
    };
    let mut t = elapsed + 0.12;
    let end = taxi_time(u.flight.bay, -1.);
    while t < end {
        add(taxi_point(u.flight.bay, -1., t * TAXI_SPEED));
        t += 0.12;
    }
    if elapsed < end {
        add((-LINEUP, STRIP));
    }
    add((roll_x(ROLL_TIME), STRIP));
}

pub fn advance(u: &mut Unit, b: &Apron, busy: bool, dt: f32) {
    let bay = u.flight.bay;
    if matches!(u.flight.motion, Motion::Hold(_)) && !u.flight.returning {
        u.flight.motion = Motion::Free;
    }
    let entry = -roll_x(ROLL_TIME);
    if matches!(u.flight.motion, Motion::Free) {
        let idle = u.path.is_empty() && u.target < 0;
        if u.flight.lift == 0. {
            u.angle = b.rotation + PI;
            u.flight.idle = 0.;
            if u.flight.returning || idle {
                u.path.clear();
                u.flight.returning = false;
                u.phase = 0;
                return;
            }
            if busy {
                return;
            }
            u.flight.motion = Motion::Depart(0.);
        } else {
            if !idle {
                u.flight.idle = 0.;
                return;
            }
            u.flight.idle += dt;
            if !u.flight.returning && u.flight.idle < 1.5 {
                return;
            }
            u.flight.returning = true;
            // Join beside the runway, then take the last half of the circuit
            // to line up before descending, even when arriving from the east.
            let (x, z) = local(b, entry, STRIP - 2. * TURN);
            if (u.x - x).hypot(u.z - z) > 0.1 {
                u.path.push((x, z, true));
                u.cursor = 0;
                u.phase = 1;
                return;
            }
            u.flight.motion = Motion::Hold(PI);
        }
    }
    match u.flight.motion {
        Motion::Depart(elapsed) => {
            let t = elapsed + dt;
            let start = taxi_time(bay, -1.);
            if t < start {
                taxi(u, b, -1., t);
            } else {
                roll(u, b, (t - start).min(ROLL_TIME), 1.);
            }
            u.flight.motion = if t >= start + ROLL_TIME {
                Motion::Free
            } else {
                Motion::Depart(t)
            };
        }
        Motion::Arrive(elapsed) => {
            let t = elapsed + dt;
            let remaining = ROLL_TIME + taxi_time(bay, 1.) - t;
            if t < ROLL_TIME {
                roll(u, b, ROLL_TIME - t, -1.);
            } else {
                taxi(u, b, 1., remaining.max(0.));
            }
            if remaining <= 0. {
                u.flight.motion = Motion::Free;
                u.flight.idle = 0.;
                u.flight.returning = false;
                u.angle = b.rotation + PI;
            } else {
                u.flight.motion = Motion::Arrive(t);
            }
        }
        Motion::Hold(angle) => {
            // Complete a circuit rather than parking mid-air over a busy strip.
            let a = (angle + dt * 2.).min(TAU);
            (u.x, u.z) = local(b, entry + TURN * a.sin(), STRIP + TURN * (a.cos() - 1.));
            u.angle = b.rotation + FRAC_PI_2 + a;
            u.flight.motion = if a < TAU {
                Motion::Hold(a)
            } else if busy {
                Motion::Hold(0.)
            } else {
                Motion::Arrive(0.)
            };
        }
        Motion::Free => {}
    }
}
