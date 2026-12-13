use super::*;

fn choose(
    s: &Simulation,
    id: usize,
    points: Vec<(f32, f32, f32)>,
) -> Option<Vec<(f32, f32, bool)>> {
    let u = s.units.get(id)?;
    let mut candidates: Vec<_> = points
        .into_iter()
        .filter(|(x, z, _)| {
            free(&s.blocked, *x, *z)
                && !s.units.iter().enumerate().any(|(i, v)| {
                    if i == id || v.hp <= 0.0 || v.garrisoned {
                        return false;
                    }
                    let p = v.path.last().map_or((v.x, v.z), |p| (p.0, p.1));
                    (p.0 - x).hypot(p.1 - z) < traffic::spacing(u.kind, v.kind) + 0.15
                })
        })
        .collect();
    candidates.sort_by(|a, b| {
        (a.2 * 8.0 + (u.x - a.0).hypot(u.z - a.1) * 0.15)
            .total_cmp(&(b.2 * 8.0 + (u.x - b.0).hypot(u.z - b.1) * 0.15))
    });
    for (x, z, _) in candidates {
        if let Some(path) = route(&s.blocked, (u.x, u.z), (x, z)) {
            return Some(path);
        }
    }
    None
}
pub fn bank(
    s: &Simulation,
    id: usize,
    x: f32,
    z: f32,
    angle: f32,
    span: u32,
) -> Option<Vec<(f32, f32, bool)>> {
    let (sn, cs) = angle.sin_cos();
    let mut spots = Vec::new();
    for side in [-1., 1.] {
        for layer in 0..5 {
            let offset = 1.0 + layer as f32 * 0.35;
            let along = side * (span as f32 * 0.5 + offset);
            for j in -4..=4 {
                let lateral = j as f32 * 0.5;
                spots.push((
                    x + along * cs + lateral * sn,
                    z - along * sn + lateral * cs,
                    offset,
                ));
            }
        }
    }
    choose(s, id, spots)
}
pub fn circle(
    s: &Simulation,
    id: usize,
    x: f32,
    z: f32,
    radius: f32,
) -> Option<Vec<(f32, f32, bool)>> {
    let tree = s
        .resources
        .iter()
        .any(|r| r.kind == 0 && (r.x - x).abs() < 0.01 && (r.z - z).abs() < 0.01);
    let near = if tree { 1.05 } else { radius + 0.5 };
    let mut points = Vec::new();
    for ring in 0..7 {
        let r = near + ring as f32 * 0.25;
        for i in 0..48 {
            let a = i as f32 * std::f32::consts::TAU / 48.0;
            points.push((x + a.sin() * r, z + a.cos() * r, r - near));
        }
    }
    choose(s, id, points)
}
pub fn building(
    s: &Simulation,
    id: usize,
    x: f32,
    z: f32,
    rotation: f32,
    size: impl Into<SiteSize>,
    entrance: bool,
) -> Option<Vec<(f32, f32, bool)>> {
    let (sn, cs) = rotation.sin_cos();
    let mut points = Vec::new();
    let size = size.into();
    let h = size.h;
    let extra = size.w - h;
    for layer in 0..7 {
        let d = h + 0.65 + layer as f32 * 0.25;
        let limit = if entrance { h - 0.65 } else { size.w };
        for i in 0..=((limit * 4.0) as usize) {
            let p = -limit + i as f32 * 0.5;
            for side in 0..(if entrance { 1 } else { 4 }) {
                if side >= 2 && p.abs() > h {
                    continue;
                }
                let (lx, lz) = match side {
                    0 => (p, d),
                    1 => (p, -d),
                    2 => (d + extra, p),
                    _ => (-d - extra, p),
                };
                points.push((
                    x + lx * cs + lz * sn,
                    z - lx * sn + lz * cs,
                    layer as f32 * 0.25 + if entrance { p.abs() * 0.06 } else { 0.0 },
                ));
            }
        }
    }
    choose(s, id, points)
}
pub fn at_entrance(s: &Simulation, id: usize) -> bool {
    let u = &s.units[id];
    if u.kind == 1 && recovery::drop_point(s).is_some_and(|(x, z)| (u.x - x).hypot(u.z - z) < 2.5) {
        return true;
    }
    s.buildings.iter().any(|b| {
        if !b.active || !matches!(b.kind, 1 | WAREHOUSE) || b.progress < 1.0 {
            return false;
        }
        let (sn, cs) = b.rotation.sin_cos();
        let dx = u.x - b.x;
        let dz = u.z - b.z;
        let lateral = dx * cs - dz * sn;
        let forward = dx * sn + dz * cs;
        lateral.abs() <= 3.8 && forward >= 4.45 && forward <= 6.4
    })
}
pub fn near_building(s: &Simulation, id: usize, index: usize) -> bool {
    let b = &s.buildings[index];
    let u = &s.units[id];
    if b.kind == 3 {
        let (sn, cs) = b.rotation.sin_cos();
        let (dx, dz) = (u.x - b.x, u.z - b.z);
        return ((dx * cs - dz * sn).abs() - b.span as f32 * 0.5).abs() <= 2.8
            && (dx * sn + dz * cs).abs() <= 2.6;
    }
    let (sn, cs) = b.rotation.sin_cos();
    let dx = u.x - b.x;
    let dz = u.z - b.z;
    let x = (dx * cs - dz * sn).abs();
    let z = (dx * sn + dz * cs).abs();
    let size = footprint_size(b.kind);
    let edge = (x - size.w).max(z - size.h);
    (0.35..=2.3).contains(&edge)
}
