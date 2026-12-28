//! AI towns use Raider IDs for units and structures. Keep a compact set of
//! operating sites so their freight can run on the same railway as humans.
use super::*;

#[derive(Default)]
pub(in crate::combat) struct LocalLines {
    pub active: bool,
    pub trains: rail::Railway,
    pub(in crate::combat) buildings: Vec<Building>,
    by_id: Vec<usize>,
}
impl LocalLines {
    fn site(&mut self, id: usize) -> Option<&mut Building> {
        self.buildings.get_mut(*self.by_id.get(id)?)
    }
    pub fn remove(&mut self, id: usize) {
        if let Some(b) = self.site(id) {
            *b = Building::default();
        }
    }
    fn sync(&mut self, enemies: &[Raider], owner: usize) {
        // A single coastal terminal includes its own crew. It never needs a
        // permanent local assignment or a second set of operating sites.
        let mut terminals = 0;
        let mut track = 0;
        for e in enemies
            .iter()
            .filter(|e| e.owner == owner && e.hp > 0. && e.task == Task::Site(1.))
        {
            if e.kind == TERMINAL {
                terminals += 1;
            }
            if e.kind == RAIL_TILE {
                track += 1;
            }
        }
        self.active = terminals >= 2 && track >= 2;
        if !self.active
            && self.buildings.is_empty()
            && !enemies
                .iter()
                .any(|e| e.owner == owner && e.hp > 0. && e.kind == OIL_SITE)
        {
            return;
        }
        self.by_id.resize(enemies.len(), usize::MAX);
        for b in &mut self.buildings {
            b.active = false;
            b.production.staff = 0;
        }
        for (i, e) in enemies.iter().enumerate() {
            if e.owner != owner
                || e.hp <= 0.
                || e.task != Task::Site(1.)
                || !matches!(
                    e.kind,
                    OUTPOST
                        | STORAGE
                        | TERMINAL
                        | RAIL_TILE
                        | FORESTER
                        | SHAFT
                        | COLLIERY
                        | OIL_SITE
                )
            {
                continue;
            }
            if self.by_id[i] == usize::MAX {
                self.by_id[i] = self.buildings.len();
                self.buildings.push(Building::default());
            }
            let b = &mut self.buildings[self.by_id[i]];
            b.kind = building_kind(e.kind);
            b.active = true;
            b.progress = 1.;
            b.hp = e.hp;
            b.x = e.x;
            b.z = e.z;
            b.rotation = e.angle;
        }
    }
    // A worker who loses a pickup link carries outstanding loads on foot.
    pub fn produce(&mut self, id: usize, worker: &mut Labor, age: u32, cargo: usize) {
        if let Some(b) = self.site(id) {
            let p = &mut b.production;
            if p.station.is_none() && p.stored > 0 {
                let (load, _) = p.pickup(1);
                worker.cargo = if load == 0 {
                    0
                } else if load == workplaces::COAL_LOAD {
                    5
                } else {
                    RAW + load - workplaces::MINE_CARGO
                };
                worker.amount = WORKER_LOAD;
                worker.goal = None;
                return;
            }
            if worker.progress >= 1. && p.station.is_some() {
                let load = if cargo == 0 {
                    0
                } else if cargo == 5 {
                    workplaces::COAL_LOAD
                } else {
                    workplaces::MINE_CARGO + cargo - RAW
                };
                worker.progress = if p.store(load, age) { 0. } else { 1. };
                return;
            }
        }
        if worker.progress >= 1. {
            worker.cargo = cargo;
            worker.progress = 0.;
            worker.amount = WORKER_LOAD;
            worker.goal = None;
        }
    }
}

// Keep enemy engines separate from commandable units. Only render poses
// leave the simulation, with the same seven-value stride as local trains.
#[no_mangle]
pub extern "C" fn rival_rail_len(team: usize) -> usize {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .filter(|s| team <= s.battle.others.len())
            .map_or(0, |s| {
                let t = s.battle.realm(team);
                if t.defeated {
                    0
                } else {
                    t.local.trains.output.len()
                }
            })
    })
}
#[no_mangle]
pub extern "C" fn rival_rail_ptr(team: usize, tanker: u32) -> *const f32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .filter(|s| team <= s.battle.others.len())
            .map_or(std::ptr::null(), |s| {
                let r = &s.battle.realm(team).local.trains;
                if tanker == 1 {
                    r.tankers.as_ptr()
                } else {
                    r.output.as_ptr()
                }
            })
    })
}

pub(super) fn prepare(s: &mut Simulation) {
    let b = &mut s.battle;
    if b.town.age >= 5 {
        b.town.local.sync(&b.enemies, b.active);
    }
}

pub(super) fn advance(s: &mut Simulation, dt: f32) {
    let t = &mut s.battle.town;
    let local = &mut t.local;
    let sites = &s.battle.enemies;
    let owner = s.battle.active;
    if local.active {
        for e in sites.iter().filter(|e| e.owner == owner && e.hp > 0.) {
            if let Task::Labor(Labor {
                goal: Some(JobSite::Work(id)),
                working: true,
                ..
            }) = e.task
            {
                if let Some(b) = local.site(id) {
                    if b.kind == DEPOT {
                        b.production.staff = (b.production.staff + 1).min(2);
                    }
                }
            }
        }
    }
    t.energy.update(
        t.age,
        t.academy.knows(academy::GRID_CONTROL),
        sites
            .iter()
            .enumerate()
            .filter(|(_, e)| {
                e.owner == owner && e.hp > 0. && e.task == Task::Site(1.) && enemy_structure(e.kind)
            })
            .map(|(i, e)| {
                let kind = building_kind(e.kind);
                if kind != WELL {
                    return (kind, e.hp, 0., None);
                }
                let rate = energy::output(&s.water, &t.academy, e.x, e.z, e.angle);
                let extra = local.site(i).and_then(|b| energy::pump(b, rate, dt));
                (kind, e.hp, rate, extra)
            }),
        dt,
    );
    if !local.buildings.is_empty() {
        rail::operate(
            &mut rail::Network {
                rail: &mut local.trains,
                stock: &mut t.stock,
                buildings: &mut local.buildings,
                units: &[],
                energy: &mut t.energy,
                academy: &t.academy,
                age: t.age,
            },
            dt,
        );
    }
}
