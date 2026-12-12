use super::*;

pub struct Raider {
    pub kind: u32,
    target_unit: i32,
    target_building: i32,
    pub x: f32,
    pub z: f32,
    pub angle: f32,
    pub hp: f32,
    path: Vec<(f32, f32, bool)>,
    cursor: usize,
    cooldown: f32,
    repath: f32,
    alternate: Option<(bool, usize)>,
    hit: u32,
    attacking: bool,
    raiding_building: bool,
}
pub struct Battle {
    pub enemies: Vec<Raider>,
    pub enabled: bool,
    pub timer: f32,
    pub seed: u32,
    pub alert: f32,
    pub x: f32,
    pub z: f32,
    pub kills: u32,
    pub wave: u32,
    pub units_out: Vec<f32>,
    pub enemies_out: Vec<f32>,
    pub enemy_info: Vec<f32>,
    pub buildings_out: Vec<f32>,
    pub state_out: [f32; 5],
}
impl Battle {
    pub fn new() -> Self {
        Self {
            enemies: Vec::new(),
            enabled: false,
            timer: 25.0,
            seed: 713,
            alert: 0.0,
            x: 0.0,
            z: 0.0,
            kills: 0,
            wave: 0,
            units_out: Vec::new(),
            enemies_out: Vec::new(),
            enemy_info: Vec::new(),
            buildings_out: Vec::new(),
            state_out: [0.0; 5],
        }
    }
}
pub fn max_health(kind: u32) -> f32 {
    match kind {
        1 => 60.0,
        2 => 150.0,
        3 => 70.0,
        _ => 100.0,
    }
}
pub fn attack_range(kind: u32, age: u32) -> f32 {
    if kind == 3 {
        if age > 0 {
            14.0
        } else {
            12.0
        }
    } else {
        1.65
    }
}
pub fn building_health(kind: u32) -> f32 {
    match kind {
        0 => 240.0,
        4 => 600.0,
        5 => 500.0,
        _ => 400.0,
    }
}
pub fn living(s: &Simulation) -> usize {
    s.units.iter().filter(|u| u.hp > 0.0).count()
}
fn alert(s: &mut Simulation, x: f32, z: f32) {
    s.battle.alert = 2.0;
    s.battle.x = x;
    s.battle.z = z;
}
fn spawn_raider(s: &mut Simulation, kind: u32, x: f32, z: f32) -> i32 {
    if s.battle.enemies.iter().filter(|e| e.hp > 0.0).count() >= 6 {
        return -1;
    }
    let p = nearest(&s.blocked, x, z);
    let enemy = Raider {
        kind,
        target_unit: -1,
        target_building: -1,
        x: p.0,
        z: p.1,
        angle: 0.0,
        hp: 110.0,
        path: Vec::new(),
        cursor: 0,
        cooldown: 0.0,
        repath: 0.0,
        alternate: None,
        hit: 0,
        attacking: false,
        raiding_building: false,
    };
    if let Some(i) = s.battle.enemies.iter().position(|e| e.hp <= 0.0) {
        s.battle.enemies[i] = enemy;
        return i as i32;
    }
    if s.battle.enemies.len() >= 6 {
        return -1;
    }
    s.battle.enemies.push(enemy);
    (s.battle.enemies.len() - 1) as i32
}
fn next_random(b: &mut Battle) -> f32 {
    b.seed = b.seed.wrapping_mul(1664525).wrapping_add(1013904223);
    b.seed as f32 / u32::MAX as f32
}
fn spawn_wave(s: &mut Simulation) -> u32 {
    let active = s.battle.enemies.iter().filter(|e| e.hp > 0.0).count();
    if active >= 6 {
        return 0;
    }
    let size = ((s.battle.wave + 2).min(6) as usize).min(6 - active);
    let x = 40.0 + next_random(&mut s.battle) * 7.0;
    let z = -24.0 + next_random(&mut s.battle) * 56.0;
    let mut count = 0;
    for i in 0..size {
        let kind = if i % 2 == 1 { 3 } else { 0 };
        if spawn_raider(s, kind, x + (i % 2) as f32 * 2.0, z + (i / 2) as f32 * 2.4) >= 0 {
            count += 1;
        }
    }
    if count > 0 {
        s.battle.wave += 1;
    }
    count
}
#[no_mangle]
pub extern "C" fn spawn_raid() -> u32 {
    SIM.with(|store| store.borrow_mut().as_mut().map_or(0, spawn_wave))
}
#[no_mangle]
pub extern "C" fn raid_wave() -> u32 {
    SIM.with(|store| store.borrow().as_ref().map_or(0, |s| s.battle.wave))
}
#[derive(Clone, Copy)]
struct RaidTarget {
    id: usize,
    unit: bool,
    position: (f32, f32),
    range: f32,
    needs_clear_path: bool,
}

impl RaidTarget {
    fn distance_squared(self, p: (f32, f32)) -> f32 {
        (self.position.0 - p.0).powi(2) + (self.position.1 - p.1).powi(2)
    }

    fn can_hit(self, grid: &Navigation, p: (f32, f32)) -> bool {
        self.distance_squared(p) < self.range * self.range
            && (!self.needs_clear_path || clear_segment(grid, p, self.position))
    }

    fn approach(self, grid: &Navigation, at: usize, reserved: &[(f32, f32)]) -> Option<(f32, f32)> {
        // A 2m cell can straddle attack range. Aim just inside its nearest
        // edge, so even a narrow strip beside a square foundation is usable.
        let (x, z) = center(at);
        let point = (
            self.position.0.clamp(x - 0.96, x + 0.96),
            self.position.1.clamp(z - 0.96, z + 0.96),
        );
        if self.distance_squared(point) >= self.range * self.range {
            return None;
        }
        [point, (x, z), (x, point.1), (point.0, z)]
            .into_iter()
            .find(|&p| {
                self.can_hit(grid, p)
                    && clear_segment(grid, (x, z), p)
                    && reserved
                        .iter()
                        .all(|q| (p.0 - q.0).powi(2) + (p.1 - q.1).powi(2) > 1.30 * 1.30)
            })
    }
}

fn raid_target(
    e: &mut Raider,
    grid: &Navigation,
    units: &[Unit],
    buildings: &[Building],
    reserved: &[(f32, f32)],
) -> Option<RaidTarget> {
    let from = (e.x, e.z);
    let ranged = e.kind == 3;
    let nearby = units.iter().enumerate().filter_map(|(id, u)| {
        (u.hp > 0.0
            && (!u.garrisoned || ranged)
            && (u.x - from.0).hypot(u.z - from.1) < if ranged { 14.0 } else { 9.0 })
        .then_some(RaidTarget {
            id,
            unit: true,
            position: (u.x, u.z),
            range: if ranged { 12.0 } else { 1.5 },
            needs_clear_path: !u.garrisoned,
        })
    });
    let sites = buildings.iter().enumerate().filter_map(|(id, b)| {
        (b.active && b.kind != 3).then_some(RaidTarget {
            id,
            unit: false,
            position: (b.x, b.z),
            range: if ranged { 12.0 } else { half(b.kind) + 1.2 },
            needs_clear_path: false,
        })
    });
    let nearest = |a: &RaidTarget, b: &RaidTarget| {
        a.distance_squared(from)
            .total_cmp(&b.distance_squared(from))
    };
    let preferred = nearby
        .clone()
        .min_by(nearest)
        .or_else(|| sites.clone().min_by(nearest))?;
    if preferred.can_hit(grid, from) {
        e.alternate = None;
        return Some(preferred);
    }
    if e.repath > 0.0 {
        if let Some(key) = e.alternate {
            return nearby.chain(sites).find(|t| (t.unit, t.id) == key);
        }
        return Some(preferred);
    }
    e.repath = 0.7;
    e.alternate = None;
    e.cursor = 0;
    if let Some(path) = raid_route(grid, from, preferred.position, |at| {
        preferred.approach(grid, at, reserved)
    })
    .or_else(|| {
        if reserved.is_empty() {
            return None;
        }
        // A narrow passage may have just one attack position. Keep following
        // the group if every alternative is occupied.
        raid_route(grid, from, preferred.position, |at| {
            preferred.approach(grid, at, &[])
        })
    }) {
        e.path = path;
        return Some(preferred);
    }

    // One extra search covers all alternatives, even if a bridge has been
    // removed or the closest worker is sealed off by buildings.
    e.path.clear();
    let alternatives: Vec<_> = nearby
        .chain(sites)
        .filter(|t| t.unit != preferred.unit || t.id != preferred.id)
        .collect();
    let mut point = from;
    if !alternatives.iter().any(|t| t.can_hit(grid, from)) {
        let next = alternatives.iter().copied().min_by(nearest)?;
        e.path = raid_route(grid, from, next.position, |at| {
            alternatives.iter().find_map(|t| t.approach(grid, at, &[]))
        })?;
        let end = e.path.last()?;
        point = (end.0, end.1);
    }
    let target = alternatives.into_iter().find(|t| t.can_hit(grid, point))?;
    e.alternate = Some((target.unit, target.id));
    Some(target)
}

fn move_raider(e: &mut Raider, grid: &Navigation, dt: f32) {
    let mut travel = dt * 3.4;
    while travel > 0.0 && e.cursor < e.path.len() {
        let p = e.path[e.cursor];
        let dx = p.0 - e.x;
        let dz = p.1 - e.z;
        let d = dx.hypot(dz);
        // Do not stop just outside attack range by skipping the final few cm.
        if d < 0.001 {
            e.cursor += 1;
            continue;
        }
        let amount = travel.min(d);
        let x = e.x + dx / d * amount;
        let z = e.z + dz / d * amount;
        if !valid_step(grid, (e.x, e.z), (x, z)) {
            e.path.clear();
            e.cursor = 0;
            break;
        }
        e.x = x;
        e.z = z;
        e.angle = dx.atan2(dz);
        travel -= amount;
        if amount >= d {
            e.cursor += 1;
        }
    }
    if e.cursor >= e.path.len() {
        e.path.clear();
        e.cursor = 0;
    }
}
fn damage_unit(s: &mut Simulation, id: usize, amount: f32) {
    let u = &mut s.units[id];
    u.hp = (u.hp - amount).max(0.0);
    u.recover_in = 8.0;
    let p = (u.x, u.z);
    if u.hp <= 0.0 {
        u.path.clear();
        u.cursor = 0;
        u.job = Job::None;
        u.phase = 0;
        u.interrupted = None;
        u.fighting = false;
        u.target = -1;
        u.garrison = None;
        u.garrisoned = false;
        u.x = 1000.0;
        u.z = 1000.0;
    }
    alert(s, p.0, p.1);
}
pub fn advance_combat(s: &mut Simulation, dt: f32) {
    s.battle.alert = (s.battle.alert - dt).max(0.0);
    if s.battle.enabled {
        s.battle.timer -= dt;
        if s.battle.timer <= 0.0 {
            s.battle.timer = 35.0 + next_random(&mut s.battle) * 20.0;
            spawn_wave(s);
        }
    }
    // Help actual nearby fights, rather than relaying pursuit across the whole map.
    let engagements: Vec<_> = s
        .units
        .iter()
        .filter_map(|u| {
            if u.hp <= 0.0 || !u.fighting || u.last_enemy < 0 {
                return None;
            }
            let enemy = u.last_enemy as usize;
            let e = s.battle.enemies.get(enemy)?;
            (e.hp > 0.0
                && (e.x - u.x).hypot(e.z - u.z)
                    <= attack_range(u.kind, s.age) + if u.garrisoned { 4.1 } else { 0.1 }
                && (u.garrisoned || clear_segment(&s.blocked, (u.x, u.z), (e.x, e.z))))
            .then_some((enemy, u.x, u.z))
        })
        .collect();
    for id in 0..s.units.len() {
        if s.units[id].hp <= 0.0 {
            continue;
        }
        s.units[id].cooldown = (s.units[id].cooldown - dt).max(0.0);
        s.units[id].recover_in = (s.units[id].recover_in - dt).max(0.0);
        s.units[id].grace = (s.units[id].grace - dt).max(0.0);
        s.units[id].repath = (s.units[id].repath - dt).max(0.0);
        if s.units[id].grace > 0.0 {
            continue;
        }
        let u = &s.units[id];
        let forced = (u.target >= 0).then_some(u.target as usize).filter(|i| {
            s.battle.enemies.get(*i).is_some_and(|e| {
                e.hp > 0.0
                    && (!u.garrisoned
                        || (e.x - u.x).hypot(e.z - u.z) <= attack_range(u.kind, s.age) + 4.0)
            })
        });
        let target = forced.or_else(|| {
            s.battle
                .enemies
                .iter()
                .enumerate()
                .filter(|(enemy, e)| {
                    if u.garrisoned {
                        return e.hp > 0.0
                            && (e.x - u.x).hypot(e.z - u.z) <= attack_range(u.kind, s.age) + 4.0;
                    }
                    e.hp > 0.0
                        && ((e.x - u.x).hypot(e.z - u.z)
                            < if u.kind == 1 {
                                1.8
                            } else if u.kind == 3 {
                                attack_range(u.kind, s.age) + 2.0
                            } else {
                                10.0
                            }
                            || (u.kind != 1
                                && (e.raiding_building
                                    || engagements.iter().any(|(target, x, z)| {
                                        target == enemy && (*x - u.x).hypot(*z - u.z) < 18.0
                                    }))))
                })
                .min_by(|(_, a), (_, b)| {
                    (a.x - u.x)
                        .hypot(a.z - u.z)
                        .total_cmp(&(b.x - u.x).hypot(b.z - u.z))
                })
                .map(|(i, _)| i)
        });
        let Some(enemy) = target else {
            if s.units[id].fighting {
                let u = &mut s.units[id];
                u.fighting = false;
                u.target = -1;
                u.path.clear();
                u.cursor = 0;
                if u.interrupted.is_some() && !u.garrisoned {
                    resume_order(s, id);
                }
            }
            let u = &mut s.units[id];
            if u.garrisoned {
                u.phase = 10;
            }
            if u.recover_in <= 0.0 {
                u.hp = (u.hp + dt).min(max_health(u.kind));
            }
            continue;
        };
        s.units[id].recover_in = 8.0;
        // Warn at engagement, before the first hit (or a ranged volley ends it).
        if (s.units[id].x - s.battle.enemies[enemy].x)
            .hypot(s.units[id].z - s.battle.enemies[enemy].z)
            <= 18.0
        {
            alert(s, s.units[id].x, s.units[id].z);
        }
        if !s.units[id].fighting {
            let u = &mut s.units[id];
            if !u.garrisoned {
                remember_combat_order(u);
            }
            u.job = Job::None;
            u.path.clear();
            u.cursor = 0;
            u.fighting = true;
        }
        let e = &s.battle.enemies[enemy];
        let (ex, ez) = (e.x, e.z);
        let u = &mut s.units[id];
        let dx = ex - u.x;
        let dz = ez - u.z;
        let distance = dx.hypot(dz);
        let range = attack_range(u.kind, s.age) + if u.garrisoned { 4.0 } else { 0.0 };
        u.phase = 7;
        u.angle = dx.atan2(dz);
        if distance <= range && (u.garrisoned || clear_segment(&s.blocked, (u.x, u.z), (ex, ez))) {
            u.path.clear();
            u.cursor = 0;
            if u.cooldown <= 0.0 {
                u.cooldown = if u.kind == 3 {
                    if s.age > 0 {
                        1.6
                    } else {
                        1.25
                    }
                } else {
                    1.0
                };
                u.shot = u.shot.wrapping_add(1);
                u.last_enemy = enemy as i32;
                let damage = match u.kind {
                    1 => 4.0,
                    2 => 18.0,
                    3 => {
                        if s.age > 0 {
                            22.0
                        } else {
                            14.0
                        }
                    }
                    _ => 12.0,
                };
                let e = &mut s.battle.enemies[enemy];
                e.hp = (e.hp - damage).max(0.0);
                if e.hp == 0.0 {
                    s.battle.kills += 1;
                }
            }
        } else if !u.garrisoned && u.repath <= 0.0 {
            u.repath = 0.5;
            let d = distance.max(0.01);
            let back = if clear_segment(&s.blocked, (u.x, u.z), (ex, ez)) {
                range * 0.8
            } else {
                0.0
            };
            if let Some(path) = route(
                &s.blocked,
                (u.x, u.z),
                (ex - dx / d * back, ez - dz / d * back),
            ) {
                u.path = path;
                u.cursor = 0;
            }
        }
    }
    let mut destroyed = false;
    let mut reserved = [(0.0, 0.0); 6];
    let mut count = 0;
    for id in 0..s.battle.enemies.len() {
        if s.battle.enemies[id].hp <= 0.0 {
            continue;
        }
        let e = &mut s.battle.enemies[id];
        e.cooldown = (e.cooldown - dt).max(0.0);
        e.repath = (e.repath - dt).max(0.0);
        e.attacking = false;
        e.raiding_building = false;
        let (ex, ez) = (e.x, e.z);
        let ranged = e.kind == 3;
        let Some(goal) = raid_target(e, &s.blocked, &s.units, &s.buildings, &reserved[..count])
        else {
            e.path.clear();
            e.cursor = 0;
            continue;
        };
        let (x, z) = goal.position;
        let target = goal.id;
        if goal.distance_squared((ex, ez)) <= (goal.range + 4.0).powi(2) {
            alert(s, x, z);
        }
        let e = &mut s.battle.enemies[id];
        if goal.can_hit(&s.blocked, (ex, ez)) {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - ex).atan2(z - ez);
            e.attacking = true;
            e.raiding_building = !goal.unit;
            if e.cooldown <= 0.0 {
                e.cooldown = if ranged { 1.25 } else { 1.2 };
                e.hit = e.hit.wrapping_add(1);
                e.target_unit = if goal.unit { target as i32 } else { -1 };
                e.target_building = if goal.unit { -1 } else { target as i32 };
                if goal.unit {
                    damage_unit(s, target, if ranged { 14.0 } else { 9.0 });
                } else {
                    s.buildings[target].hp = (s.buildings[target].hp - 12.0).max(0.0);
                    alert(s, x, z);
                    if s.buildings[target].hp <= 0.0 {
                        let b = &mut s.buildings[target];
                        b.active = false;
                        b.queue.clear();
                        b.training = 0.0;
                        workplaces::release(s, target);
                        if s.research_hall == Some(target) {
                            s.research_hall = None;
                            s.research_time = 0.0;
                        }
                        destroyed = true;
                    }
                }
            }
        } else {
            move_raider(e, &s.blocked, dt);
        }
        let e = &s.battle.enemies[id];
        reserved[count] = e.path.last().map_or((e.x, e.z), |p| (p.0, p.1));
        count += 1;
    }
    if s.battle.enemies.iter().all(|e| e.hp <= 0.0) {
        s.battle.alert = 0.0;
    }
    if destroyed {
        rebuild_navigation(s);
        towers::release_invalid(s);
        reroute_units(s);
    }
}
pub fn snapshot_combat(s: &mut Simulation) {
    s.battle.units_out.clear();
    s.healing_output.clear();
    for u in &s.units {
        s.healing_output.push(
            (u.hp > 0.0
                && u.hp < max_health(u.kind)
                && u.recover_in <= 0.0
                && u.grace <= 0.0
                && !u.fighting) as u8,
        );
        s.battle.units_out.extend_from_slice(&[
            u.hp,
            max_health(u.kind),
            u.last_enemy as f32,
            u.shot as f32,
        ]);
    }
    s.battle.enemies_out.clear();
    s.battle.enemy_info.clear();
    for e in &s.battle.enemies {
        s.battle.enemy_info.extend_from_slice(&[
            e.kind as f32,
            e.target_unit as f32,
            e.target_building as f32,
        ]);
        s.battle.enemies_out.extend_from_slice(&[
            e.x,
            e.z,
            e.angle,
            e.hp,
            110.0,
            if e.path.is_empty() { 0.0 } else { 1.0 },
            e.hit as f32,
            if e.attacking { 1.0 } else { 0.0 },
        ]);
    }
    s.battle.buildings_out.clear();
    for b in &s.buildings {
        s.battle
            .buildings_out
            .extend_from_slice(&[b.hp, building_health(b.kind)]);
    }
    s.battle.state_out = [
        s.battle.alert,
        s.battle.x,
        s.battle.z,
        if s.battle.enabled { 1.0 } else { 0.0 },
        s.battle.kills as f32,
    ];
}
#[no_mangle]
pub extern "C" fn enable_raids(value: u32) {
    SIM.with(|s| {
        if let Some(s) = s.borrow_mut().as_mut() {
            s.battle.enabled = value != 0;
        }
    });
}
#[no_mangle]
pub extern "C" fn spawn_enemy(x: f32, z: f32) -> i32 {
    spawn_enemy_kind(0, x, z)
}
#[no_mangle]
pub extern "C" fn spawn_enemy_kind(kind: u32, x: f32, z: f32) -> i32 {
    if ![0, 3].contains(&kind) || !x.is_finite() || !z.is_finite() {
        return -1;
    }
    SIM.with(|s| {
        s.borrow_mut()
            .as_mut()
            .map_or(-1, |s| spawn_raider(s, kind, x, z))
    })
}
#[no_mangle]
pub extern "C" fn enemy_info_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.enemy_info.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn enemy_count() -> u32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(0, |s| s.battle.enemies.len() as u32)
    })
}
#[no_mangle]
pub extern "C" fn unit_combat_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.units_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn enemies_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.enemies_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn building_health_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.buildings_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn battle_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.state_out.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn attack_enemy(id: u32, enemy: u32) -> u32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        if !s
            .battle
            .enemies
            .get(enemy as usize)
            .is_some_and(|e| e.hp > 0.0)
        {
            return 0;
        }
        let Some(u) = s
            .units
            .get_mut(id as usize)
            .filter(|u| u.hp > 0.0 && u.kind != 1)
        else {
            return 0;
        };
        u.target = enemy as i32;
        if !u.garrisoned {
            u.garrison = None;
        }
        u.grace = 0.0;
        1
    })
}
