use super::*;

pub struct Raider {
    pub x: f32,
    pub z: f32,
    pub angle: f32,
    pub hp: f32,
    path: Vec<(f32, f32, bool)>,
    cursor: usize,
    cooldown: f32,
    repath: f32,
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
    pub units_out: Vec<f32>,
    pub enemies_out: Vec<f32>,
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
            units_out: Vec::new(),
            enemies_out: Vec::new(),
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
pub fn building_health(kind: u32) -> f32 {
    match kind {
        0 => 240.0,
        4 => 600.0,
        _ => 400.0,
    }
}
pub fn living(s: &Simulation) -> usize {
    s.units.iter().filter(|u| u.hp > 0.0).count()
}
fn alert(s: &mut Simulation, x: f32, z: f32) {
    s.battle.alert = 7.0;
    s.battle.x = x;
    s.battle.z = z;
}
fn spawn_raider(s: &mut Simulation, x: f32, z: f32) -> i32 {
    let p = nearest(&s.blocked, x, z);
    let enemy = Raider {
        x: p.0,
        z: p.1,
        angle: 0.0,
        hp: 110.0,
        path: Vec::new(),
        cursor: 0,
        cooldown: 0.0,
        repath: 0.0,
        hit: 0,
        attacking: false,
        raiding_building: false,
    };
    if let Some(i) = s.battle.enemies.iter().position(|e| e.hp <= 0.0) {
        s.battle.enemies[i] = enemy;
        return i as i32;
    }
    if s.battle.enemies.len() >= 8 {
        return -1;
    }
    s.battle.enemies.push(enemy);
    (s.battle.enemies.len() - 1) as i32
}
fn next_random(b: &mut Battle) -> f32 {
    b.seed = b.seed.wrapping_mul(1664525).wrapping_add(1013904223);
    b.seed as f32 / u32::MAX as f32
}
fn move_raider(e: &mut Raider, grid: &[bool; CELLS], dt: f32) {
    let mut travel = dt * 3.4;
    while travel > 0.0 && e.cursor < e.path.len() {
        let p = e.path[e.cursor];
        let dx = p.0 - e.x;
        let dz = p.1 - e.z;
        let d = dx.hypot(dz);
        if d < 0.08 {
            e.cursor += 1;
            continue;
        }
        let amount = travel.min(d);
        let x = e.x + dx / d * amount;
        let z = e.z + dz / d * amount;
        if !free(grid, x, z) {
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
            if s.battle.enemies.iter().filter(|e| e.hp > 0.0).count() < 3 {
                let x = 40.0 + next_random(&mut s.battle) * 9.0;
                let z = -28.0 + next_random(&mut s.battle) * 66.0;
                spawn_raider(s, x, z);
            }
        }
    }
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
        let forced = (u.target >= 0)
            .then_some(u.target as usize)
            .filter(|i| s.battle.enemies.get(*i).is_some_and(|e| e.hp > 0.0));
        let target = forced.or_else(|| {
            s.battle
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| {
                    e.hp > 0.0
                        && ((e.x - u.x).hypot(e.z - u.z) < if u.kind == 1 { 1.8 } else { 10.0 }
                            || (u.kind != 1 && e.raiding_building))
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
                if u.interrupted.is_some() {
                    resume_order(s, id);
                }
            }
            let u = &mut s.units[id];
            if u.recover_in <= 0.0 {
                u.hp = (u.hp + dt).min(max_health(u.kind));
            }
            continue;
        };
        s.units[id].recover_in = 8.0;
        if !s.units[id].fighting {
            let u = &mut s.units[id];
            remember_order(u, usize::MAX);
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
        let range = if u.kind == 3 {
            if s.age > 0 {
                10.0
            } else {
                8.0
            }
        } else {
            1.65
        };
        u.phase = 7;
        u.angle = dx.atan2(dz);
        if distance <= range && clear_segment(&s.blocked, (u.x, u.z), (ex, ez)) {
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
        } else if u.repath <= 0.0 {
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
        let unit = s
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| u.hp > 0.0 && (u.x - ex).hypot(u.z - ez) < 9.0)
            .min_by(|(_, a), (_, b)| {
                (a.x - ex)
                    .hypot(a.z - ez)
                    .total_cmp(&(b.x - ex).hypot(b.z - ez))
            })
            .map(|(i, u)| (i, u.x, u.z));
        let building = s
            .buildings
            .iter()
            .enumerate()
            .filter(|(_, b)| b.active && b.kind != 3)
            .min_by(|(_, a), (_, b)| {
                (a.x - ex)
                    .hypot(a.z - ez)
                    .total_cmp(&(b.x - ex).hypot(b.z - ez))
            })
            .map(|(i, b)| (i, b.x, b.z, half(b.kind) + 1.2));
        let Some((target, x, z, range)) = unit.map(|(i, x, z)| (i, x, z, 1.5)).or_else(|| building)
        else {
            continue;
        };
        let distance = (x - ex).hypot(z - ez);
        let close =
            distance < range && (unit.is_none() || clear_segment(&s.blocked, (ex, ez), (x, z)));
        if close {
            e.path.clear();
            e.cursor = 0;
            e.angle = (x - ex).atan2(z - ez);
            e.attacking = true;
            e.raiding_building = unit.is_none();
            if e.cooldown <= 0.0 {
                e.cooldown = 1.2;
                e.hit = e.hit.wrapping_add(1);
                if unit.is_some() {
                    damage_unit(s, target, 9.0);
                } else {
                    s.buildings[target].hp = (s.buildings[target].hp - 12.0).max(0.0);
                    alert(s, x, z);
                    if s.buildings[target].hp <= 0.0 {
                        let b = &mut s.buildings[target];
                        b.active = false;
                        b.queue.clear();
                        b.training = 0.0;
                        if s.research_hall == Some(target) {
                            s.research_hall = None;
                            s.research_time = 0.0;
                        }
                        destroyed = true;
                    }
                }
            }
        } else {
            if e.repath <= 0.0 {
                e.repath = 0.7;
                let d = distance.max(0.01);
                let goal = (
                    x + (ex - x) / d * (range - 0.3),
                    z + (ez - z) / d * (range - 0.3),
                );
                if let Some(path) = route(&s.blocked, (ex, ez), goal) {
                    e.path = path;
                    e.cursor = 0;
                }
            }
            move_raider(&mut s.battle.enemies[id], &s.blocked, dt);
        }
    }
    if destroyed {
        rebuild_navigation(s);
        reroute_units(s);
    }
}
pub fn snapshot_combat(s: &mut Simulation) {
    s.battle.units_out.clear();
    for u in &s.units {
        s.battle.units_out.extend_from_slice(&[
            u.hp,
            max_health(u.kind),
            u.last_enemy as f32,
            u.shot as f32,
        ]);
    }
    s.battle.enemies_out.clear();
    for e in &s.battle.enemies {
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
    if !x.is_finite() || !z.is_finite() {
        return -1;
    }
    SIM.with(|s| {
        s.borrow_mut()
            .as_mut()
            .map_or(-1, |s| spawn_raider(s, x, z))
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
        u.grace = 0.0;
        1
    })
}
