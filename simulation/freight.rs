//! One off-island timetable per town. Local working trains live in rail.rs.
//! Once a train leaves, its cargo and price are immutable until arrival or loss.
use super::*;
use workplaces::{IMPORTS, LOTS};

const MAX_LOTS: u32 = 10;
const PERIOD: f32 = 60.;
const LINK: [f32; 2] = [120., 60.];

#[derive(Default, Clone, Copy)]
pub struct Contract {
    pub site: usize,
    pub from: usize,
    pub to: usize,
    pub reserve: u32,
    pub running: bool,
    pub feeder: bool,
}

#[derive(Default)]
pub struct Service {
    pub contract: Option<Contract>,
    wait: f32,
    lots: u32,
    progress: f32,
    recent: Option<(f32, Contract, u32)>,
    delivered: u32,
    status: u32,
    travel: f32,
    oil_fired: bool,
}

impl Service {
    pub fn remove(&mut self, site: usize, stock: &mut [f32; STOCK_COUNT]) {
        if let Some(c) = self.contract.filter(|c| c.site == site) {
            stock[c.from] += LOTS[c.from] * self.lots as f32;
            self.lots = 0;
            self.progress = 0.;
            self.contract = None;
            self.status = 0;
        }
    }

    pub fn install(&mut self, c: Contract, stock: &mut [f32; STOCK_COUNT], preset: bool) -> i32 {
        if self.lots > 0 {
            return -2;
        }
        if self.contract.is_none_or(|old| old.site != c.site) {
            if !preset {
                if stock[0] < LINK[0] || stock[1] < LINK[1] {
                    return -1;
                }
                stock[0] -= LINK[0];
                stock[1] -= LINK[1];
            }
            self.wait = self.wait.max(if preset { 8. } else { 4. });
        }
        self.contract = Some(c);
        self.status = if c.running { 1 } else { 2 };
        1
    }

    pub fn advance(
        &mut self,
        stock: &mut [f32; STOCK_COUNT],
        age: u32,
        grid: &mut energy::Grid,
        obstruction: u32,
        dt: f32,
    ) {
        self.wait = (self.wait - dt).max(0.);
        if let Some((time, _, _)) = &mut self.recent {
            *time -= dt;
            if *time <= 0. {
                self.recent = None;
            }
        }
        let Some(c) = self.contract else { return };
        let oil_fired = age == 5
            && if self.lots > 0 {
                self.oil_fired
            } else {
                grid.oil_first(
                    8.,
                    stock[COAL]
                        >= if c.from == COAL {
                            2. + c.reserve as f32 + LOTS[COAL]
                        } else {
                            2.
                        },
                )
            };
        self.travel = if age < 6 {
            if oil_fired {
                20.
            } else {
                24.
            }
        } else {
            if grid.express() {
                15.
            } else {
                30. - grid.traction() * 12.
            }
        };
        if obstruction != 0 {
            self.status = obstruction;
            return;
        }
        if self.lots > 0 {
            self.status = 7;
            self.progress += dt / self.travel;
            if self.progress >= 1. {
                stock[c.to] += IMPORTS[c.to] * self.lots as f32;
                self.recent = Some((PERIOD, c, self.lots));
                self.delivered += self.lots;
                self.lots = 0;
                self.progress = 0.;
                self.status = if c.running { 1 } else { 2 };
            }
            return;
        }
        if !c.running {
            self.status = 2;
            return;
        }
        if self.wait > 0. {
            self.status = 1;
            return;
        }
        let coal = if age == 5 && !oil_fired { 2. } else { 0. };
        if stock[COAL] < coal {
            self.status = 4;
            return;
        }
        let overhead = if c.from == COAL { coal } else { 0. };
        let surplus = stock[c.from] - c.reserve as f32 - overhead;
        let lots = ((surplus / LOTS[c.from]) as u32).min(if grid.express() {
            MAX_LOTS + 2
        } else {
            MAX_LOTS
        });
        if lots == 0 {
            self.status = 3;
            return;
        }
        stock[c.from] -= lots as f32 * LOTS[c.from];
        stock[COAL] -= coal;
        self.oil_fired = oil_fired;
        if oil_fired {
            grid.fuel(8.);
        }
        self.lots = lots;
        self.status = 7;
        self.wait = PERIOD;
    }

    // One fixed report per town, separate from the per-building rail report.
    pub fn report(&self) -> [f32; 17] {
        let c = self.contract.unwrap_or_default();
        let (_, last, n) = self.recent.unwrap_or_default();
        [
            if self.contract.is_none() {
                -1.
            } else {
                c.site as f32
            },
            c.from as f32,
            c.to as f32,
            c.reserve as f32,
            c.running as u8 as f32,
            self.status as f32,
            self.lots as f32,
            self.progress,
            self.wait,
            self.travel,
            self.delivered as f32,
            c.feeder as u8 as f32,
            last.from as f32,
            last.to as f32,
            LOTS[last.from] * n as f32,
            IMPORTS[last.to] * n as f32,
            self.recent.map_or(0., |r| r.0),
        ]
    }
}

fn feeder(s: &Simulation, b: &Building) -> Option<bool> {
    s.buildings
        .iter()
        .filter(|r| r.active && r.kind == TRACK && (r.x - b.x).hypot(r.z - b.z) <= 10.)
        .map(|r| r.progress >= 1. && r.hp >= building_health(TRACK) * 0.5)
        .max()
}
pub fn advance(s: &mut Simulation, dt: f32) {
    if s.age < 5 {
        return;
    }
    let mut obstruction = 0;
    if let Some(c) = s.freight.contract {
        let b = &s.buildings[c.site];
        if !b.active || b.kind != DEPOT {
            s.freight.remove(c.site, &mut s.stock);
        } else if b.hp < building_health(DEPOT) * 0.5 || b.progress < 1. {
            obstruction = 5;
        } else if c.feeder && feeder(s, b) != Some(true) {
            obstruction = 6;
        }
    }
    s.freight
        .advance(&mut s.stock, s.age, &mut s.energy, obstruction, dt);
}

#[no_mangle]
pub extern "C" fn freight_order(site: u32, from: u32, to: u32, reserve: u32, mode: u32) -> i32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let site = site as usize;
        if s.age < 5 || !s.academy.knows(academy::RAIL) || mode > 4 {
            return 0;
        }
        let Some(b) = s
            .buildings
            .get(site)
            .filter(|b| b.active && b.kind == DEPOT && b.progress >= 1. && b.hp > 0.)
        else {
            return 0;
        };
        if mode == 1 || mode == 2 {
            let Some(c) = s.freight.contract.as_mut().filter(|c| c.site == site) else {
                return 0;
            };
            c.running = mode == 2;
            return 1;
        }
        if from == to
            || from as usize >= STOCK_COUNT
            || to as usize >= STOCK_COUNT
            || reserve > 999999
        {
            return 0;
        }
        // Restore modes are only called by the layout loader, never network orders.
        if mode >= 3 && s.duel {
            return 0;
        }
        let feeder = if let Some(c) = s.freight.contract.filter(|c| c.site == site) {
            c.feeder
        } else {
            feeder(s, b).is_some()
        };
        let contract = Contract {
            site,
            from: from as usize,
            to: to as usize,
            reserve,
            running: match mode {
                0 => s
                    .freight
                    .contract
                    .is_none_or(|old| old.site != site || old.running),
                _ => mode != 4,
            },
            feeder,
        };
        s.freight.install(contract, &mut s.stock, mode >= 3)
    })
}
#[no_mangle]
pub extern "C" fn freight_info(field: u32) -> f32 {
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .and_then(|s| s.freight.report().get(field as usize).copied())
            .unwrap_or_default()
    })
}
