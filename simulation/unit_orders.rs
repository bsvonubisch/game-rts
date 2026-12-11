use super::*;

pub struct MoveOrder {
    pub facing: Option<f32>,
}

#[no_mangle]
pub extern "C" fn move_unit_facing(id: u32, x: f32, z: f32, append: u32, angle: f32) -> u32 {
    if !angle.is_finite() {
        return 0;
    }
    let accepted = move_unit(id, x, z, append);
    if accepted != 0 {
        SIM.with(|store| {
            let mut borrow = store.borrow_mut();
            let u = &mut borrow.as_mut().unwrap().units[id as usize];
            u.move_order = Some(MoveOrder {
                facing: Some(angle.sin().atan2(angle.cos())),
            });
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
            if u.move_order.is_none()
                || u.hp <= 0.0
                || u.fighting
                || !matches!(u.job, Job::None)
                || u.cursor >= u.path.len()
            {
                continue;
            }
            s.route_output.extend_from_slice(&[
                id as f32,
                (u.path.len() - u.cursor + 1) as f32,
                u.x,
                u.z,
            ]);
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
