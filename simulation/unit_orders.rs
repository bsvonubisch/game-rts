use super::*;

// Shared by both move commands and the formation dispatcher in sim.worker.ts.
pub const APPEND: u32 = 1;
pub const WITHDRAW: u32 = 2;

#[derive(Default)]
pub struct MoveOrder {
    pub facing: Option<f32>,
    pub withdrawing: bool,
}

// Air orders retain explicit waypoints but never enter the ground navigation grid.
pub fn flight(x: f32, z: f32) -> Vec<(f32, f32, bool)> {
    vec![(x.clamp(-EDGE, EDGE), z.clamp(-EDGE, EDGE), true)]
}

impl Unit {
    pub fn on_ground(&self) -> bool {
        self.hp > 0. && !self.garrisoned && !airborne(self.kind)
    }
    pub fn elevated(&self) -> bool {
        self.garrisoned || airborne(self.kind)
    }
    pub fn withdrawing(&self) -> bool {
        self.move_order
            .as_ref()
            .is_some_and(|order| order.withdrawing)
    }
}

#[no_mangle]
pub extern "C" fn move_unit_facing(id: u32, x: f32, z: f32, flags: u32, angle: f32) -> u32 {
    if !angle.is_finite() {
        return 0;
    }
    let accepted = move_unit(id, x, z, flags);
    if accepted != 0 {
        SIM.with(|store| {
            let mut borrow = store.borrow_mut();
            let u = &mut borrow.as_mut().unwrap().units[id as usize];
            if let Some(order) = &mut u.move_order {
                order.facing = Some(angle.sin().atan2(angle.cos()));
            }
        });
    }
    accepted
}

// Requested at 5 Hz by the renderer. Include only outstanding player move orders,
// with the actual remaining path around obstacles, including queued waypoints.
#[no_mangle]
pub extern "C" fn refresh_routes() -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        s.route_output.clear();
        for (id, u) in s.units.iter().enumerate() {
            if u.hp <= 0.0 || u.garrisoned || u.cursor >= u.path.len() {
                continue;
            }
            s.route_output.extend_from_slice(&[
                id as f32,
                (u.path.len() - u.cursor + 1) as f32,
                u.x,
                u.z,
            ]);
            if u.kind == PLANE {
                let start = s.route_output.len();
                airfield::departure_route(u, &s.buildings, &mut s.route_output);
                let extra = (s.route_output.len() - start) / 2;
                s.route_output[start - 3] += extra as f32;
            }
            for p in &u.path[u.cursor..] {
                s.route_output.extend_from_slice(&[p.0, p.1]);
            }
        }
        s.route_output.len() as u32
    })
}
#[no_mangle]
pub extern "C" fn routes_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.route_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn healing_ptr() -> *const u8 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.healing_output.as_ptr())
    })
}
