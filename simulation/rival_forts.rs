//! Grid-aligned defenses around the eastern town. Offsets are relative to the
//! storehouse. The river-facing wall steps inland to leave the bridge clear.
use super::*;
use std::f32::consts::{FRAC_PI_2 as TURN, PI};

pub(super) const MASONRY: u32 = 19;
pub(in crate::combat) const PASSAGE: u32 = 20;
pub(in crate::combat) const LOOKOUT: u32 = 21;
pub(in crate::combat) const CORNER: u32 = 22;

pub(in crate::combat) fn is_defense(kind: u32) -> bool {
    (MASONRY..=CORNER).contains(&kind)
}

struct Piece {
    kind: u32,
    x: f32,
    z: f32,
    angle: f32,
}

fn perimeter() -> Vec<Piece> {
    let mut pieces = Vec::new();
    let mut add = |kind, x: i32, z: i32, angle| {
        pieces.push(Piece {
            kind,
            x: x as f32,
            z: z as f32,
            angle,
        });
    };
    add(LOOKOUT, -24, -22, 0.);
    add(PASSAGE, -20, 2, TURN);
    add(LOOKOUT, -20, 10, 0.);
    for dz in [-2, 6, -6] {
        add(MASONRY, -20, dz, TURN);
    }
    add(CORNER, -20, -10, -TURN);
    add(CORNER, -24, -10, TURN);
    add(CORNER, -20, 14, PI);
    add(CORNER, -24, 14, 0.);
    for dz in [
        -14, 18, -18, 22, -26, -30, -34, -38, -42, -46, -50, -54, -58, 26, 30,
    ] {
        add(MASONRY, -24, dz, TURN);
    }
    for (dz, west, east) in [(-62, 0., -TURN), (34, TURN, PI)] {
        add(CORNER, -24, dz, west);
        add(PASSAGE, -8, dz, 0.);
        for dx in [-20, -16, -12, -4, 0, 4, 8, 12, 16] {
            add(MASONRY, dx, dz, 0.);
        }
        add(CORNER, 20, dz, east);
    }
    for dz in (-58..34).step_by(4) {
        add(MASONRY, 20, dz, TURN);
    }
    pieces
}

// All town plots must fit inside the future wall, including the stepped west face.
pub(in crate::combat) fn clear_of_line(s: &Simulation, x: f32, z: f32, h: f32) -> bool {
    let Some(base) = s.battle.town.home else {
        return true;
    };
    let home = &s.battle.enemies[base];
    let (x, z) = (x - home.x, z - home.z);
    let margin = 2. + h;
    let west = if z > -10. - margin && z < 14. + margin {
        -20.
    } else {
        -24.
    };
    x >= west + margin && x <= 20. - margin && z >= -62. + margin && z <= 34. - margin
}

// If the town is already well stocked, miners can still have work to
// do before the last wall sections can be placed.
pub(super) fn blocked_plots(s: &Simulation, home: usize) -> Vec<usize> {
    let base = &s.battle.enemies[home];
    let pieces = perimeter();
    s.resources
        .iter()
        .enumerate()
        .filter_map(|(id, r)| {
            pieces
                .iter()
                .any(|p| {
                    deposit_overlaps(
                        r,
                        building_kind(p.kind),
                        base.x + p.x,
                        base.z + p.z,
                        p.angle,
                        0,
                    )
                })
                .then_some(id)
        })
        .collect()
}

pub(super) fn planned_count(age: u32) -> usize {
    match age {
        0 => 0,
        1 => perimeter().iter().filter(|p| p.kind == LOOKOUT).count(),
        _ => perimeter().len(),
    }
}

pub(super) fn build(s: &mut Simulation, home: usize) {
    let town = &s.battle.town;
    if town.age == 0 || town.fort_delay > 0. {
        return;
    }
    let base = &s.battle.enemies[home];
    let origin = (base.x, base.z);
    // Keep the west gate and lookouts useful early. Postpone the rest
    // of the perimeter until the next age's stone is accounted for.
    // Industrial cities have a long research runway. Finish the perimeter
    // while metallurgists build the stockpile for electrification.
    let reserve =
        if town.age < 5 && town.research.is_none() && town.age < town.dev_limit.unwrap_or(LAST_AGE)
        {
            age_cost(town.age)[1]
        } else {
            0.
        };
    for p in perimeter() {
        if matches!(p.kind, MASONRY | CORNER) && town.stock[1] < reserve + cost(WALL)[1] {
            continue;
        }
        let role = building_kind(p.kind);
        let (x, z) = (origin.0 + p.x, origin.1 + p.z);
        if !can_build(&town.academy, town.age, role)
            || s.battle.enemies.iter().any(|e| {
                e.hp > 0.
                    && inside(
                        e.x,
                        e.z,
                        x,
                        z,
                        0.,
                        if enemy_structure(e.kind) {
                            clearance(role) + footprint(e.kind)
                        } else {
                            2.35
                        },
                    )
            })
            || s.units.iter().any(|u| site_contains(u, x, z, 0., 2.))
        {
            continue;
        }
        let bill = cost(role);
        if !afford(town, &bill) || !site_geometry(s, role, x, z, p.angle) {
            continue;
        }
        // Never pay for a site the crew can't reach from town.
        let mut future = hostile_grid(s);
        block_site(&mut future, x, z, 0., 2.);
        let door = (origin.0, origin.1 + 5.);
        if raid_route(&future, door, (x, z), |i| {
            let c = center(i);
            ((c.0 - x).hypot(c.1 - z) < 3.55).then_some(c)
        })
        .is_none()
        {
            continue;
        }
        clear_trees(s, role, x, z, p.angle, 0);
        let id = insert_enemy(s, p.kind, (x, z), Task::Site(0.));
        s.battle.enemies[id].angle = p.angle;
        spend(&mut s.battle.town, &bill);
        s.battle.town.fort_delay = if s.battle.town.age >= 5 { 10. } else { 24. };
        rebuild_navigation(s);
        reroute_units(s);
        return;
    }
}

impl Raider {
    pub(crate) fn on_tower(&self) -> bool {
        matches!(self.task, Task::Tower(_, _))
    }

    fn station(&self) -> Option<(usize, usize)> {
        match self.task {
            Task::ToTower(id, slot) | Task::Tower(id, slot) => Some((id, slot)),
            _ => None,
        }
    }
}

pub(super) fn release(s: &mut Simulation, torn_down: usize) {
    for e in &mut s.battle.enemies {
        let Some((id, slot)) = e.station() else {
            continue;
        };
        if e.hp <= 0. || (id != torn_down && Some(torn_down) != s.battle.town.home) {
            continue;
        }
        if e.on_tower() {
            let (dx, dz) = towers::platform(TOWER, slot);
            (e.x, e.z) = nearest(&s.blocked, e.x + dx * 2., e.z + dz * 2.);
        }
        e.assign(Task::Forming);
    }
}

pub(super) fn crew(t: &Town) -> u32 {
    if t.age == 0 {
        return 0;
    }
    t.opening_crew.map_or(t.age.min(4), |(limit, _)| limit)
}

// Reserve actual archers before they start walking. A fallen archer frees
// one slot. The training yard replaces them through its normal paid queue.
pub(super) fn garrison(s: &mut Simulation, grid: &Navigation, dt: f32) {
    let age = s.battle.town.age;
    let slots = crew(&s.battle.town);
    let army = &mut s.battle.enemies;
    for id in 0..army.len() {
        if army[id].kind != LOOKOUT || army[id].hp <= 0. || army[id].task != Task::Site(1.) {
            continue;
        }
        let (x, z) = (army[id].x, army[id].z);
        let mut occupied = [false; 4];
        for e in army.iter().filter(|e| e.hp > 0.) {
            if let Some((tower, slot)) = e.station() {
                if tower == id {
                    occupied[slot] = true;
                }
            }
        }
        for (slot, &filled) in occupied.iter().take(slots as usize).enumerate() {
            if filled {
                continue;
            }
            let Some(recruit) = army
                .iter_mut()
                .filter(|e| e.kind == 3 && e.waiting())
                .min_by(|a, b| {
                    (a.x - x)
                        .hypot(a.z - z)
                        .total_cmp(&(b.x - x).hypot(b.z - z))
                })
            else {
                break;
            };
            recruit.assign(Task::ToTower(id, slot));
        }
    }
    for i in 0..army.len() {
        let Task::ToTower(id, slot) = army[i].task else {
            continue;
        };
        let (x, z) = (army[id].x, army[id].z);
        let e = &mut army[i];
        if e.hp <= 0. {
            continue;
        }
        if (e.x - x).hypot(e.z - z) <= 4.5 {
            let (dx, dz) = towers::platform(TOWER, slot);
            e.assign(Task::Tower(id, slot));
            (e.x, e.z) = (x + dx, z + dz);
            e.angle = dx.atan2(dz);
            continue;
        }
        e.repath -= dt;
        if e.repath <= 0. {
            e.path = raid_route(grid, (e.x, e.z), (x, z), |i| {
                let p = center(i);
                ((p.0 - x).hypot(p.1 - z) <= 4.5).then_some(p)
            })
            .unwrap_or_default();
            e.cursor = 0;
            e.repath = 1.;
        }
        move_raider(e, grid, dt, age);
    }
}

// The shared navigation map blocks enemy gates. Only the owner's copy
// opens the four cells of a finished passage.
pub(in crate::combat) fn open_gates(s: &Simulation, grid: &mut Navigation) {
    for e in &s.battle.enemies {
        if e.hp > 0. && e.kind == PASSAGE && e.task == Task::Site(1.) {
            for dx in [-1., 1.] {
                for dz in [-1., 1.] {
                    grid[cell(e.x + dx, e.z + dz)] = false;
                }
            }
        }
    }
}
