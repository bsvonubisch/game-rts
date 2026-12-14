use super::*;

// Use the last published positions to include steering around other units,
// even on ticks that pass several waypoints. Keep the requested final facing
// and let stationary crews turn to their task.
pub fn face_travel(s: &mut Simulation, dt: f32) {
    for (u, previous) in s.units.iter_mut().zip(s.output.chunks_exact(4)) {
        let vehicle = matches!(
            u.kind,
            CART | RAM | TREBUCHET | CANNON | TRACTOR | BUILDER | CARRIAGE | HEAVY
        ) || (s.age >= 6 && u.kind == SCOUT);
        if !vehicle || u.path.is_empty() || u.hp <= 0. {
            continue;
        }
        let dx = u.x - previous[0];
        let dz = u.z - previous[1];
        // Ignore small collision corrections while waiting in a queue.
        if dx * dx + dz * dz > (0.5 * dt).powi(2) {
            u.angle = dx.atan2(dz);
        }
    }
}

// Separate in ascending unit ID order even when a group straddles several cells.
// Each bucket is six world units wide, well beyond the largest push distance.
const SIDE: usize = (GRID + 2) / 3;
const WORDS: usize = (MAX_UNITS + 63) / 64;
fn bucket(u: &Unit) -> usize {
    let c = cell(u.x, u.z);
    c / GRID / 3 * SIDE + (c % GRID) / 3
}
pub fn separate_units(s: &mut Simulation) {
    let count = s.units.len();
    if count < 48 {
        for i in 0..count {
            for j in i + 1..count {
                resolve_pair(s, i, j);
            }
        }
        return;
    }
    let mut heads = [usize::MAX; SIDE * SIDE];
    let mut next = [usize::MAX; MAX_UNITS];
    for (id, u) in s.units.iter().enumerate() {
        if u.on_ground() {
            let bin = bucket(u);
            next[id] = heads[bin];
            heads[bin] = id;
        }
    }
    for i in 0..count {
        let u = &s.units[i];
        if !u.on_ground() {
            continue;
        }
        let key = bucket(u);
        let (x, z) = (key % SIDE, key / SIDE);
        let mut nearby = [0u64; WORDS];
        for row in z.saturating_sub(1)..=(z + 1).min(SIDE - 1) {
            for col in x.saturating_sub(1)..=(x + 1).min(SIDE - 1) {
                let mut j = heads[row * SIDE + col];
                while j != usize::MAX && j > i {
                    nearby[j / 64] |= 1 << (j % 64);
                    j = next[j];
                }
            }
        }
        for (word, mut bits) in nearby.into_iter().enumerate() {
            while bits != 0 {
                let j = word * 64 + bits.trailing_zeros() as usize;
                resolve_pair(s, i, j);
                bits &= bits - 1;
            }
        }
    }
}
fn resolve_pair(s: &mut Simulation, i: usize, j: usize) {
    let (a, b) = s.units.split_at_mut(j);
    let u = &mut a[i];
    let v = &mut b[0];
    if !u.on_ground() || !v.on_ground() {
        return;
    }
    if (u.x - v.x).abs() >= 2.0 || (u.z - v.z).abs() >= 2.0 {
        return;
    }
    let separation = traffic::spacing(u.kind, v.kind);
    let holds_u = sniper(u.kind, s.age) && u.path.is_empty();
    let holds_v = sniper(v.kind, s.age) && v.path.is_empty();
    if !holds_u && !holds_v && (u.fighting || v.fighting) {
        traffic::separate(
            &s.blocked,
            (&mut u.x, &mut u.z),
            (&mut v.x, &mut v.z),
            separation + 0.27,
            i * 13 + j,
        );
        return;
    }
    let mut dx = u.x - v.x;
    let dz = u.z - v.z;
    let mut d = (dx * dx + dz * dz).sqrt();
    if d < separation {
        if d < 0.001 {
            dx = 0.01;
            d = 0.01;
        }
        let push = (separation - d) * 0.45;
        let px = dx / d * push;
        let pz = dz / d * push;
        if !holds_u && valid_step(&s.blocked, (u.x, u.z), (u.x + px, u.z + pz)) {
            u.x += px;
            u.z += pz;
        }
        if !holds_v && valid_step(&s.blocked, (v.x, v.z), (v.x - px, v.z - pz)) {
            v.x -= px;
            v.z -= pz;
        }
    }
}

pub fn clear_exit(s: &mut Simulation, building: usize) {
    let b = &s.buildings[building];
    let exit = building_exit(b.x, b.z, b.rotation);
    if !free(&s.blocked, exit.0, exit.1) {
        return;
    }
    for id in 0..s.units.len() {
        let u = &s.units[id];
        if !u.on_ground() {
            continue;
        }
        if (u.x - exit.0).hypot(u.z - exit.1) > 2.8 {
            continue;
        }
        if u.path
            .last()
            .is_some_and(|p| (p.0 - exit.0).hypot(p.1 - exit.1) > 3.6)
        {
            continue;
        }
        let mut candidates: Vec<_> = site_cells(exit.0, exit.1, 0., 7.)
            .filter(|i| !s.blocked[*i])
            .map(center)
            .filter(|p| {
                let d = (p.0 - exit.0).hypot(p.1 - exit.1);
                d > 3.8
                    && d < 7.0
                    && !s.units.iter().enumerate().any(|(i, v)| {
                        i != id && v.on_ground() && {
                            let goal = v.path.last().map_or((v.x, v.z), |p| (p.0, p.1));
                            (goal.0 - p.0).hypot(goal.1 - p.1) < 1.8
                        }
                    })
            })
            .collect();
        candidates.sort_by(|a, b| {
            (a.0 - u.x)
                .hypot(a.1 - u.z)
                .total_cmp(&(b.0 - u.x).hypot(b.1 - u.z))
        });
        for p in candidates {
            if let Some(path) = route(&s.blocked, (s.units[id].x, s.units[id].z), p) {
                let u = &mut s.units[id];
                remember_order(u, usize::MAX);
                u.job = Job::None;
                u.phase = 1;
                u.path = path;
                u.cursor = 0;
                break;
            }
        }
    }
}

pub fn spacing(a: u32, b: u32) -> f32 {
    if matches!(
        a,
        2 | RAM | CART | KNIGHT | TREBUCHET | CANNON | TRACTOR | BUILDER | CARRIAGE | HEAVY
    ) || matches!(
        b,
        2 | RAM | CART | KNIGHT | TREBUCHET | CANNON | TRACTOR | BUILDER | CARRIAGE | HEAVY
    ) {
        1.55
    } else {
        1.05
    }
}

// Separate even stationary combatants. A stable direction breaks ties at an
// identical spawn, and sliding along a blocked axis keeps walls and rails solid.
pub fn separate(
    grid: &Navigation,
    a: (&mut f32, &mut f32),
    b: (&mut f32, &mut f32),
    gap: f32,
    seed: usize,
) {
    let (dx, dz) = (*a.0 - *b.0, *a.1 - *b.1);
    let d2 = dx * dx + dz * dz;
    if d2 >= gap * gap {
        return;
    }
    let d = d2.sqrt();
    let (nx, nz) = if d < 0.001 {
        (seed as f32 * 2.4).sin_cos()
    } else {
        (dx / d, dz / d)
    };
    let push = ((gap - d) * 0.46).min(0.23);
    for ((x, z), sign) in [(a, 1.0), (b, -1.0)] {
        let px = nx * push * sign;
        let pz = nz * push * sign;
        for to in [(*x + px, *z + pz), (*x + px, *z), (*x, *z + pz)] {
            if to != (*x, *z) && valid_step(grid, (*x, *z), to) {
                (*x, *z) = to;
                break;
            }
        }
    }
}

pub fn separate_raiders(s: &mut Simulation, hostile: &Navigation, interact_with_player: bool) {
    for i in 0..s.battle.enemies.len() {
        let (before, rest) = s.battle.enemies.split_at_mut(i);
        let e = &mut rest[0];
        if e.owner != s.battle.active
            || e.hp <= 0.0
            || e.parked()
            || e.on_tower()
            || e.airborne()
            || enemy_structure(e.kind)
        {
            continue;
        }
        for (j, other) in before.iter_mut().enumerate() {
            if other.hp <= 0.0
                || other.parked()
                || other.on_tower()
                || other.airborne()
                || enemy_structure(other.kind)
            {
                continue;
            }
            // No steering or overlap rule reaches beyond 1.4 world units.
            // Avoid trigonometry and square roots on the far side of town.
            if (e.x - other.x).abs() >= 1.4 || (e.z - other.z).abs() >= 1.4 {
                continue;
            }
            // Incoming loads and outgoing gatherers favor their own right
            // when passing on a shared route around the depot.
            let hauling = e.kind == 1 || other.kind == 1;
            let passing = hauling
                && !e.path.is_empty()
                && !other.path.is_empty()
                && (e.angle - other.angle).cos() < -0.5;
            if passing && (e.x - other.x).hypot(e.z - other.z) < 1.4 {
                for unit in [&mut *e, &mut *other] {
                    let to = (
                        unit.x + unit.angle.cos() * 0.024,
                        unit.z - unit.angle.sin() * 0.024,
                    );
                    if valid_step(hostile, (unit.x, unit.z), to) {
                        (unit.x, unit.z) = to;
                    }
                }
            }
            // The normal push can exceed a villager's 30 Hz step and
            // pin two loads against each other on a narrow trail.
            let gap = if hauling && (!e.path.is_empty() || !other.path.is_empty()) {
                ((e.x - other.x).hypot(e.z - other.z) + 0.035).min(1.)
            } else if hauling {
                1.
            } else if !e.path.is_empty() && !other.path.is_empty() {
                // Both soldiers may need the same waypoint at a bridge mouth.
                // Keep the push below a movement step until they pass it.
                ((e.x - other.x).hypot(e.z - other.z) + 0.1).min(1.32)
            } else {
                1.32
            };
            separate(
                hostile,
                (&mut e.x, &mut e.z),
                (&mut other.x, &mut other.z),
                gap,
                i * 7 + j,
            );
        }
        if !interact_with_player {
            continue;
        }
        for (j, u) in s.units.iter_mut().enumerate() {
            if !u.fighting
                || (e.x - u.x).abs() >= 1.4
                || (e.z - u.z).abs() >= 1.4
                || !u.on_ground()
                || sniper(u.kind, s.age)
            {
                continue;
            }
            let gap = if matches!(
                u.kind,
                2 | RAM | CART | KNIGHT | TREBUCHET | CANNON | TRACTOR | BUILDER | CARRIAGE | HEAVY
            ) {
                1.38
            } else {
                1.1
            };
            separate(
                hostile,
                (&mut e.x, &mut e.z),
                (&mut u.x, &mut u.z),
                gap,
                i * 7 + j + 1,
            );
        }
    }
}

// Crowd separation can push a traveller past a corner or onto the wrong side
// of its next waypoint. Replan from its actual position without losing the job,
// cargo, facing, queued destinations or the order interrupted by combat.
pub fn recover_routes(s: &mut Simulation, dt: f32) {
    if dt <= 0.0 {
        return;
    }
    for (id, u) in s.units.iter_mut().enumerate() {
        let Some(p) = u.path.get(u.cursor) else {
            u.route_cursor = usize::MAX;
            u.route_wait = 0.0;
            continue;
        };
        if !u.on_ground() {
            continue;
        }
        let distance = (p.0 - u.x).hypot(p.1 - u.z);
        if u.route_cursor != u.cursor || distance < u.route_distance - 0.2 {
            u.route_cursor = u.cursor;
            u.route_distance = distance;
            u.route_wait = 0.0;
        } else {
            u.route_wait += dt;
        }
        if u.route_wait < 2.0 + (id % 7) as f32 * 0.07 {
            continue;
        }
        // Freight uses shared entrances. A stalled vehicle must request a
        // new pickup or unloading spot instead of retrying an occupied one.
        if hauler(u.kind) && u.assignment.is_some() && u.interrupted.is_none() {
            u.path.clear();
            u.cursor = 0;
            u.repath = 0.;
            u.route_cursor = usize::MAX;
            u.route_wait = 0.;
            continue;
        }
        let mut path = Vec::new();
        let mut from = (u.x, u.z);
        let mut valid = true;
        for goal in u.path[u.cursor..].iter().filter(|p| p.2) {
            if let Some(part) = route(&s.blocked, from, (goal.0, goal.1)) {
                from = part.last().map_or(from, |p| (p.0, p.1));
                path.extend(part);
            } else {
                valid = false;
                break;
            }
        }
        if valid && !path.is_empty() {
            u.path = path;
            u.cursor = 0;
        }
        u.route_cursor = usize::MAX;
        u.route_wait = 0.0;
    }
}

// Pick a passing lane before contact. Opposing travellers both keep to their
// right, rather than cancelling each other's forward movement with repulsion.
// Work from one snapshot so unit iteration order does not decide who can pass.
pub fn avoidance(s: &Simulation, dt: f32) -> Vec<(f32, f32)> {
    let mut offsets = vec![(0.0, 0.0); s.units.len()];
    if dt <= 0.0 {
        return offsets;
    }
    for (id, u) in s.units.iter().enumerate() {
        if airborne(u.kind) {
            continue;
        }
        let Some(p) = u.path.get(u.cursor) else {
            continue;
        };
        let dx = p.0 - u.x;
        let dz = p.1 - u.z;
        let length = dx.hypot(dz);
        if length < 0.06 {
            continue;
        }
        let (fx, fz) = (dx / length, dz / length);
        let (rx, rz) = (fz, -fx);
        let mut strength: f32 = 0.0;
        let mut sign = 1.0;
        for (other_id, v) in s.units.iter().enumerate() {
            if id == other_id || !v.on_ground() {
                continue;
            }
            let (vx, vz) = (v.x - u.x, v.z - u.z);
            let ahead = vx * fx + vz * fz;
            let side = vx * rx + vz * rz;
            let clearance = spacing(u.kind, v.kind) + 0.15;
            if ahead < -0.1 || ahead > clearance + 0.9 || side.abs() > clearance {
                continue;
            }
            // Travellers already going in the same direction need no passing lane.
            if let Some(q) = v.path.get(v.cursor) {
                let (qx, qz) = (q.0 - v.x, q.1 - v.z);
                if qx * fx + qz * fz > qx.hypot(qz) * 0.65 && ahead > 0.1 {
                    continue;
                }
            }
            let weight =
                (1.0 - side.abs() / clearance) * (1.0 - ahead.max(0.0) / (clearance + 0.9));
            if weight > strength {
                strength = weight;
                // Keep the side already chosen as the gap opens; do not zigzag.
                sign = if side > 0.12 { -1.0 } else { 1.0 };
            }
        }
        if strength == 0.0 {
            continue;
        }
        // Avoidance must leave a forward movement budget even in a dense crowd.
        let distance = dt * 5.2 * (strength * 1.5).min(0.35);
        for direction in [sign, -sign] {
            let (ax, az) = (rx * distance * direction, rz * distance * direction);
            // Also check a short lookahead so a passing lane does not lead into a wall.
            if free(
                &s.blocked,
                u.x + rx * 0.6 * direction,
                u.z + rz * 0.6 * direction,
            ) && free(&s.blocked, u.x + ax, u.z + az)
            {
                offsets[id] = (ax, az);
                break;
            }
        }
    }
    offsets
}
