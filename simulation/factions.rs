//! Run the same town planner for each side. IDs are global and never
//! renumbered, including tower slots, passenger links and selected targets.
use super::*;

pub(super) struct Rival {
    pub(super) town: Town,
    start: (f32, f32),
    timer: f32,
    wave: u32,
    seed: u32,
}
pub(super) fn sides(b: &Battle) -> Vec<u8> {
    b.enemies
        .iter()
        .map(|e| (e.owner as u8 + 1) | ((b.realm(e.owner).age as u8) << 2))
        .collect()
}

#[no_mangle]
pub extern "C" fn add_rival(x: f32, z: f32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else { return 0 };
        let b = &mut s.battle;
        if b.others.len() >= 2
            || b.town.home.is_some()
            || !x.is_finite()
            || !z.is_finite()
            || x.abs() > EDGE
            || z.abs() > EDGE
        {
            return 0;
        }
        let team = b.others.len() + 1;
        b.others.push(Rival {
            town: Town::default(),
            start: (x, z),
            timer: 120. + team as f32 * 11.,
            wave: 0,
            seed: b.seed.wrapping_add(team as u32 * 0x5bc13421),
        });
        team as u32 + 1
    })
}

pub(super) fn activate(s: &mut Simulation, team: usize) {
    let b = &mut s.battle;
    if b.active == team {
        return;
    }
    for id in [b.active, team] {
        if id == 0 {
            continue;
        }
        let r = &mut b.others[id - 1];
        std::mem::swap(&mut b.town, &mut r.town);
        std::mem::swap(&mut s.rival_start, &mut r.start);
        std::mem::swap(&mut b.timer, &mut r.timer);
        std::mem::swap(&mut b.wave, &mut r.wave);
        std::mem::swap(&mut b.seed, &mut r.seed);
    }
    b.active = team;
}

impl Battle {
    pub(super) fn realm(&self, id: usize) -> &Town {
        if id == self.active {
            &self.town
        } else {
            &self.others[if id == 0 { self.active - 1 } else { id - 1 }].town
        }
    }
    // A town's economy, recruiting, garrisons and orders work on its own
    // living roster. Preserve other factions' footprints on the common grid.
    pub(super) fn own_roster(&mut self, enter: bool) {
        if self.others.is_empty() {
            return;
        }
        for e in &mut self.enemies {
            if e.owner != self.active {
                if enter {
                    e.off_turn = e.hp;
                    e.hp = 0.
                } else {
                    e.hp = e.off_turn;
                    e.off_turn = 0.
                }
            }
        }
    }
}

impl Raider {
    pub(crate) fn present(&self) -> bool {
        self.hp > 0. || self.off_turn > 0.
    }
}

// Pick a different living opponent per expedition. The first cycle also
// includes AI vs AI when the player never leaves their starting position.
pub(super) fn opponent(s: &Simulation) -> usize {
    opponent_for(s, s.battle.wave)
}
pub(super) fn opponent_for(s: &Simulation, wave: u32) -> usize {
    let count = s.battle.others.len() + 2;
    let me = s.battle.active + 1;
    for offset in 0..count - 1 {
        let target = (me + 1 + (wave as usize + offset) % (count - 1)) % count;
        if if target == 0 {
            s.buildings.iter().any(|b| b.active && b.kind != 3)
        } else {
            !s.battle.realm(target - 1).defeated
        } {
            return target;
        }
    }
    0
}

#[derive(Clone, Copy)]
pub(super) struct Contact {
    pub id: usize,
    pub side: usize,
    pub role: u32,
    pub position: (f32, f32),
    pub tower: bool,
}
#[derive(Default)]
pub(super) struct Contacts {
    pub units: Vec<Contact>,
    pub sites: Vec<Contact>,
}
impl Contacts {
    pub fn collect(b: &Battle) -> Self {
        let mut view = Self::default();
        if b.others.is_empty() || !b.enabled {
            return view;
        }
        for (id, e) in b.enemies.iter().enumerate() {
            if e.hp <= 0. || e.owner == b.active || e.hidden || matches!(e.task, Task::Passenger(_))
            {
                continue;
            }
            let site = enemy_structure(e.kind);
            let role = if site {
                settlement::building_kind(e.kind)
            } else {
                settlement::roster(e.kind, b.realm(e.owner).age)
            };
            let item = Contact {
                id,
                side: e.owner + 1,
                role,
                position: (e.x, e.z),
                tower: e.on_tower(),
            };
            if site {
                view.sites.push(item)
            } else {
                view.units.push(item)
            }
        }
        view
    }
    pub fn get(&self, goal: RaidTarget, s: &Simulation) -> Option<Contact> {
        if goal.unit {
            self.units.get(goal.id.checked_sub(s.units.len())?).copied()
        } else {
            self.sites
                .get(goal.id.checked_sub(s.buildings.len())?)
                .copied()
        }
    }
}
#[no_mangle]
pub extern "C" fn rival_sides_ptr() -> *const u8 {
    SIM.with(|v| {
        v.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.battle.sides.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn rival_status(team: usize) -> i32 {
    SIM.with(|v| {
        v.borrow()
            .as_ref()
            .filter(|s| team <= s.battle.others.len())
            .map_or(-1, |s| {
                let t = s.battle.realm(team);
                if t.defeated || t.home.is_none() {
                    -1
                } else {
                    t.age as i32
                }
            })
    })
}
#[no_mangle]
pub extern "C" fn rival_hits(side: usize, target: usize) -> u32 {
    SIM.with(|v| {
        v.borrow().as_ref().map_or(0, |s| {
            s.battle
                .hits
                .get(side)
                .and_then(|row| row.get(target))
                .copied()
                .unwrap_or(0)
        })
    })
}
