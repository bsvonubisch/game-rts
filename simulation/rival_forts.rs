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

// The last 22 units of the outer district stay available for the long runway.
pub(super) const OUTER_WALL: i32 = 106;
// In Modern, convert selected wall sections to towers. The tower occupies
// the same cell block, so nobody has to path through a temporary gap.
const MODERN_POSTS: [(i32, i32); 8] = [
    (-24, -46),
    (-24, 30),
    (-16, -62),
    (20, -34),
    (20, 18),
    (-24, 54),
    (-24, 82),
    (20, 78),
];
pub(super) fn planned_towers(age: u32) -> usize {
    match age {
        0 => 0,
        LAST_AGE => 2 + MODERN_POSTS.len(),
        _ => 2,
    }
}
struct Piece {
    kind: u32,
    x: f32,
    z: f32,
    angle: f32,
}

fn perimeter(expanded: bool, districts: i32) -> Vec<Piece> {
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
    // The existing gate connects both districts. Leave the old wall in
    // place so a growing town never has to demolish its own defenses.
    if expanded {
        for z in (38..OUTER_WALL).step_by(4) {
            add(MASONRY, -24, z, TURN);
            add(MASONRY, 20, z, TURN);
        }
        add(CORNER, -24, OUTER_WALL, TURN);
        for x in (-20..20).step_by(4) {
            add(if x == -8 { PASSAGE } else { MASONRY }, x, OUTER_WALL, 0.);
        }
        add(CORNER, 20, OUTER_WALL, PI);
    }
    for d in 1..=districts {
        let back = -62 - d * 40;
        for i in 1..10 {
            add(
                if i == 4 { LOOKOUT } else { MASONRY },
                -24,
                back + i * 4,
                TURN,
            );
            add(
                if i == 7 { LOOKOUT } else { MASONRY },
                20,
                back + i * 4,
                TURN,
            );
        }
        add(CORNER, -24, back, 0.);
        for x in (-20..20).step_by(4) {
            add(if x == -8 { PASSAGE } else { MASONRY }, x, back, 0.);
        }
        add(CORNER, 20, back, -TURN);
    }
    pieces
}

// All town plots must fit inside the future wall, including the stepped west face.
pub(in crate::combat) fn clear_of_line(s: &Simulation, x: f32, z: f32, size: SiteSize) -> bool {
    if s.battle.town.custom_perimeter {
        let (ox, oz) = s.battle.town.origin;
        return (x - ox).abs() + size.w <= 72. && (z - oz).abs() + size.h <= 72.;
    }
    if s.battle.town.home.is_none() {
        return true;
    };
    let (ox, oz) = s.battle.town.origin;
    let (x, z) = (x - ox, z - oz);
    let margin = 2. + size.h;
    let side = 2. + size.w;
    let west = if z > -10. - margin && z < 14. + margin {
        -20.
    } else {
        -24.
    };
    if z < -62. {
        return x >= west + side
            && x <= 20. - side
            && (1..=s.battle.town.districts).any(|d| {
                let back = -62. - d as f32 * 40.;
                z >= back + margin && z <= back + 40. - margin
            });
    }
    x >= west + side
        && x <= 20. - side
        && z >= -62. + margin
        && (z <= 34. - margin
            || (s.battle.town.expanded
                && z >= 34. + margin
                && z <= OUTER_WALL as f32 - margin
                && (size.w > 8. || z + size.h <= OUTER_WALL as f32 - 22.)))
}

// If the town is already well stocked, miners can still have work to
// do before the last wall sections can be placed.
pub(super) fn blocked_plots(s: &Simulation) -> Vec<usize> {
    let (x, z) = s.battle.town.origin;
    let pieces = perimeter(s.battle.town.expanded, s.battle.town.districts);
    s.resources
        .iter()
        .enumerate()
        .filter_map(|(id, r)| {
            pieces
                .iter()
                .any(|p| deposit_overlaps(r, building_kind(p.kind), x + p.x, z + p.z, p.angle, 0))
                .then_some(id)
        })
        .collect()
}

pub(super) fn planned_count(age: u32) -> usize {
    match age {
        0 => 0,
        1 => perimeter(false, 0)
            .iter()
            .filter(|p| p.kind == LOOKOUT)
            .count(),
        _ => perimeter(false, 0).len(),
    }
}

// Preserve the original footprint and facing even for off-grid layouts.
pub(super) fn restore(s: &mut Simulation, home: usize, kind: u32, x: f32, z: f32, angle: f32) -> bool {
    let role = building_kind(kind);
    let bill = cost(role);
    let h = clearance(role);
    if !afford(&s.battle.town, &bill)
        || !site_geometry(s, role, x, z, angle)
        || s.units.iter().any(|u| site_contains(u, x, z, angle, h))
        || s.battle.enemies.iter().any(|e| {
            e.present() && !enemy_structure(e.kind) && inside(e.x, e.z, x, z, angle, h + 0.35)
        })
    {
        return false;
    }
    let base = &s.battle.enemies[home];
    let mut future = hostile_grid(s);
    block_site(&mut future, x, z, angle, h);
    if raid_route(&future, (base.x, base.z + 5.), (x, z), |i| {
        let c = center(i);
        ((c.0 - x).hypot(c.1 - z) < h + 1.55).then_some(c)
    }).is_none() {
        return false;
    }
    clear_trees(s, role, x, z, angle, 0);
    let id = insert_enemy(s, kind, (x, z), Task::Site(0.));
    s.battle.enemies[id].angle = angle;
    spend(&mut s.battle.town, &bill);
    rebuild_navigation(s);
    reroute_units(s);
    true
}

pub(super) fn build(s: &mut Simulation, home: usize) -> bool {
    let town = &s.battle.town;
    if town.custom_perimeter || town.age == 0 || town.fort_delay > 0. {
        return false;
    }
    let base = &s.battle.enemies[home];
    let origin = town.origin;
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
    // The scenario opens with housing in the annex. Finish its walls in play.
    let mut pieces = perimeter(
        town.expanded,
        if town.dev_limit.is_some() {
            0
        } else {
            town.districts
        },
    );
    if town.age == LAST_AGE {
        for p in &mut pieces {
            if p.kind == MASONRY && MODERN_POSTS.contains(&(p.x as i32, p.z as i32)) {
                p.kind = LOOKOUT;
                p.angle = 0.;
            }
        }
        // Fill a gap in tower coverage before extending the next wall.
        pieces.sort_by_key(|p| p.kind != LOOKOUT);
    }
    for p in pieces {
        if matches!(p.kind, MASONRY | CORNER) && town.stock[1] < reserve + cost(WALL)[1] {
            continue;
        }
        // Keep enough stone for the district's actual businesses. Otherwise
        // every delivered load buys another wall section and growth stalls.
        if p.z > 34.
            && p.kind != LOOKOUT
            && town.stock[1] < reserve + 300. + cost(building_kind(p.kind))[1]
        {
            continue;
        }
        let role = building_kind(p.kind);
        let (x, z) = (origin.0 + p.x, origin.1 + p.z);
        if p.kind == LOOKOUT && town.age == LAST_AGE && afford(town, &cost(TOWER)) {
            if let Some(wall) = s.battle.enemies.iter().position(|e| {
                e.hp > 0. && e.kind == MASONRY && e.x == x && e.z == z && e.task == Task::Site(1.)
            }) {
                let e = &mut s.battle.enemies[wall];
                e.kind = LOOKOUT;
                e.task = Task::Site(0.);
                e.angle = 0.;
                e.hp = enemy_hp(LOOKOUT, e.task, LAST_AGE);
                spend(&mut s.battle.town, &cost(TOWER));
                s.battle.town.fort_delay = 10.;
                return true;
            }
        }
        if !can_build(&town.academy, town.age, role)
            || s.battle.enemies.iter().any(|e| {
                e.present()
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
        let door = (base.x, base.z + 5.);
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
        return true;
    }
    false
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
        if e.owner != s.battle.active
            || e.hp <= 0.
            || (id != torn_down && Some(torn_down) != s.battle.town.home)
        {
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
    // Most ticks every post is occupied. No new assignment is possible
    // without an available recruit. Keep walking existing assignments below.
    let mut available = army.iter().filter(|e| e.kind == 3 && e.waiting()).count();
    for id in 0..army.len() {
        if available == 0 {
            break;
        }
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
            available -= 1;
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
