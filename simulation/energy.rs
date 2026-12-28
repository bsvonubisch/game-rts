//! A separate operating reserve keeps oil out of legacy trade and cargo IDs.
//! Compute each grid once per town per tick, never once per training slot.
use super::*;

pub const STORAGE_LIMIT: f32 = 240.;
pub const ENGINE_FUEL: f32 = 6.;
const BUFFER: f32 = 36.;
const BOOST_COST: f32 = 0.8;
const INDUSTRY: usize = 1;
const PROCESS: usize = 2;
const RAIL: usize = 3;
const COAL_FIRST: usize = 4;
fn sector(kind: u32) -> usize {
    match kind {
        FACTORY | YARD | AIRPORT => INDUSTRY,
        SMELTER | POWDER_MILL | ACADEMY => PROCESS,
        DEPOT => RAIL,
        _ => 0, // defensive services can fall back to emergency generators
    }
}
pub const LEAK_THRESHOLD: f32 = 0.5;
#[derive(Default)]
pub struct Grid {
    pub(super) oil: f32,
    pub(crate) crane: bool,
    supply: f32,
    load: f32,
    extraction: f32,
    burn: f32,
    leaks: f32,
    stations: u32,
    pub(super) rail_rate: f32,
    pub(super) in_transit: f32,
    pub(super) delivered: f32,
    steam_used: f32,
    pub(super) connected: u32,
    pub(super) policy: usize,
    loads: [f32; 4],
    pub(super) boosting: bool,
}

#[no_mangle]
pub extern "C" fn grid_demand(kind: u32) -> f32 {
    match kind {
        DEPOT => 2.,
        FACTORY => 12.,
        YARD => 6.,
        AIRPORT => 16.,
        RADAR => 6.,
        ICBM => 10.,
        ANTI_AIR => 3.,
        SMELTER | POWDER_MILL | ACADEMY => 4.,
        _ => 0.,
    }
}
// The service yard is on dry ground. Its rear platform needs open water
// under all four feet, with the same two-unit sampling as the map.
pub fn offshore(water: &[bool], x: f32, z: f32, a: f32) -> bool {
    let (sn, cs) = a.sin_cos();
    [-3., 0., 3.].iter().all(|&u| {
        [-19., -16., -13.].iter().all(|&v| {
            let (px, pz) = (x + u * cs + v * sn, z - u * sn + v * cs);
            px.abs() <= EDGE && pz.abs() <= EDGE && water[cell(px, pz)]
        })
    })
}

// The site can send half the oil straight to town. A staffed line collects
// the second half in batches. A full holding tank stops only that pump.
pub fn output(water: &[bool], tech: &academy::Academy, x: f32, z: f32, angle: f32) -> f32 {
    if tech.knows(academy::OFFSHORE) && offshore(water, x, z, angle) {
        1.2
    } else {
        0.6
    }
}

impl Grid {
    pub fn unload(&mut self, amount: f32) {
        self.delivered += amount;
        self.oil = (self.oil + amount).min(STORAGE_LIMIT);
    }
    pub fn fuel(&mut self, amount: f32) {
        self.oil -= amount;
        self.steam_used += amount;
    }
    pub fn oil_first(&self, price: f32, coal_available: bool) -> bool {
        self.oil >= price && (self.policy != COAL_FIRST || !coal_available)
    }
    // Reserve capacity for exactly one circuit. Other circuits share the
    // remainder proportionally. Emergency backup never creates extra MW.
    fn share(&self, group: usize) -> f32 {
        if self.policy == 0 || self.policy > RAIL || self.loads[self.policy] == 0. {
            return self.coverage();
        }
        let priority = self.loads[self.policy];
        if group == self.policy {
            (self.supply / priority).min(1.)
        } else if self.load > priority {
            ((self.supply - priority) / (self.load - priority)).clamp(0., 1.)
        } else {
            self.coverage()
        }
    }
    fn boost(&self, group: usize) -> f32 {
        if self.boosting && self.policy == group {
            1.2
        } else {
            1.
        }
    }
    pub fn traction(&self) -> f32 {
        self.share(RAIL)
    }
    pub fn express(&self) -> bool {
        self.boosting && self.policy == RAIL
    }
    pub fn coverage(&self) -> f32 {
        if self.load > 0. {
            (self.supply / self.load).min(1.)
        } else if self.supply > 0. {
            1.
        } else {
            0.
        }
    }
    pub fn update(
        &mut self,
        age: u32,
        grid_control: bool,
        sites: impl Iterator<Item = (u32, f32, f32, Option<f32>)>,
        dt: f32,
    ) {
        if age < 5 {
            return;
        }
        if age >= 6 && self.policy == COAL_FIRST {
            self.policy = 0;
        }
        self.loads = [0.; 4];
        self.stations = 0;
        self.load = 0.;
        self.extraction = 0.;
        self.leaks = 0.;
        self.rail_rate = 0.;
        self.connected = 0;
        for (k, hp, rate, pump) in sites {
            if k == WELL {
                if hp < building_health(k) * LEAK_THRESHOLD {
                    self.leaks += 1.;
                } else {
                    self.extraction += rate;
                    if let Some(extra) = pump {
                        self.connected += 1;
                        self.rail_rate += extra;
                    }
                }
            }
            if age >= 6 {
                self.load += grid_demand(k);
                self.loads[sector(k)] += grid_demand(k);
                if k == POWER {
                    self.stations += 1;
                }
            }
        }
        if age >= 6 && self.crane {
            self.load += 4.;
            self.loads[RAIL] += 4.;
        }
        let stations = self.stations as f32;
        // The small steam turbine gives useful base output even without oil.
        // Consume only what is needed to cover the deficit.
        let base = 24. * stations;
        let required = ((self.load - base) / 36.).clamp(0., stations);
        let available = (self.oil / dt.max(0.001) + self.extraction - self.leaks).max(0.);
        // A wide on/off gap avoids flicker as individual tankers arrive.
        // Never burn the last fuel on overtime while the town needs power.
        self.boosting = age >= 6
            && grid_control
            && self.policy != 0
            && self.loads[self.policy] > 0.
            && self.load <= 60. * stations
            && self.oil >= if self.boosting { 12. } else { 48. };
        self.burn = required.min(available) + if self.boosting { BOOST_COST } else { 0. };
        self.oil =
            (self.oil + dt * (self.extraction - self.burn - self.leaks)).clamp(0., STORAGE_LIMIT);
        self.supply = base + 36. * stations.min(available);
    }
    pub fn factor(&self, kind: u32, tech: &academy::Academy) -> f32 {
        if self.load <= 0. {
            return 1.;
        }
        let group = sector(kind);
        let supply = self.share(group);
        self.boost(group)
            * match kind {
                FACTORY | YARD | AIRPORT => 0.65 + supply * (grid_bonus(tech) - 0.65),
                SMELTER | POWDER_MILL | ACADEMY => 0.65 + 0.35 * supply,
                _ => 1.,
            }
    }
}

pub fn pump(b: &mut Building, rate: f32, dt: f32) -> Option<f32> {
    if b.hp < building_health(WELL) * LEAK_THRESHOLD {
        return None;
    }
    (b.production.station.is_some() || b.production.harbor).then(|| {
        let amount = rate.min((BUFFER - b.production.oil_tank).max(0.) / dt.max(0.001));
        b.production.oil_tank += amount * dt;
        amount
    })
}
pub fn advance(s: &mut Simulation, dt: f32) {
    if s.age < 5 {
        return;
    }
    s.energy.update(
        s.age,
        s.academy.knows(academy::GRID_CONTROL),
        s.buildings
            .iter_mut()
            .filter(|b| b.active && b.hp > 0. && b.progress >= 1.)
            .map(|b| {
                if b.kind != WELL || b.hp < building_health(WELL) * LEAK_THRESHOLD {
                    return (b.kind, b.hp, 0., None);
                }
                let rate = output(&s.water, &s.academy, b.x, b.z, b.rotation);
                let extra = pump(b, rate, dt);
                (b.kind, b.hp, rate, extra)
            }),
        dt,
    );
}
#[no_mangle]
pub extern "C" fn grid_policy(mode: u32) -> i32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        if !matches!((s.age, mode), (5, 0 | 4) | (6, 0..=3)) {
            return 0;
        }
        if s.energy.policy != mode as usize {
            s.energy.boosting = false;
        }
        s.energy.policy = mode as usize;
        1
    })
}
#[no_mangle]
pub extern "C" fn grid_info(field: u32) -> f32 {
    SIM.with(|store| {
        let b = store.borrow();
        let Some(s) = b.as_ref() else { return 0. };
        let g = &s.energy;
        match field {
            0 => g.oil,
            1 => g.supply,
            2 => g.load,
            3 => g.extraction,
            4 => g.burn,
            5 => g.leaks,
            6 => g.stations as f32,
            7 => g.factor(FACTORY, &s.academy),
            8 => g.factor(SMELTER, &s.academy),
            9 => g.rail_rate,
            10 => g.delivered,
            11 => g.steam_used,
            12 => g.in_transit,
            13 => g.connected as f32,
            14 => g.policy as f32,
            15..=18 => g.loads[(field - 15) as usize],
            19 => g.traction(),
            20 => g.boosting as u8 as f32,
            21 => g.share(0),
            22 => g.share(INDUSTRY),
            23 => g.share(PROCESS),
            _ => 0.,
        }
    })
}
