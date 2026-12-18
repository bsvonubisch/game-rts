//! A separate operating reserve keeps oil out of legacy trade and cargo IDs.
//! Compute each grid once per town per tick, never once per training slot.
use super::*;

pub const STORAGE_LIMIT: f32 = 240.;
#[derive(Default)]
pub struct Grid {
    pub(super) oil: f32,
    supply: f32,
    load: f32,
    extraction: f32,
    burn: f32,
    leaks: f32,
    stations: u32,
}

fn demand(kind: u32) -> f32 {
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

impl Grid {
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
        tech: &academy::Academy,
        water: &[bool],
        sites: impl Iterator<Item = (u32, f32, f32, f32, f32)>,
        dt: f32,
    ) {
        if age < 5 {
            return;
        }
        self.stations = 0;
        self.load = 0.;
        self.extraction = 0.;
        self.leaks = 0.;
        for (k, x, z, rotation, hp) in sites {
            if k == WELL {
                if hp < building_health(k) * 0.5 {
                    self.leaks += 1.;
                } else if tech.knows(academy::OFFSHORE) && offshore(water, x, z, rotation) {
                    self.extraction += 2.4;
                } else {
                    self.extraction += 1.2;
                }
            }
            if age >= 6 {
                self.load += demand(k);
                if k == POWER {
                    self.stations += 1;
                }
            }
        }
        let stations = self.stations as f32;
        // The small steam turbine gives useful base output even without oil.
        // Consume only what is needed to cover the deficit.
        let base = 24. * stations;
        let required = ((self.load - base) / 36.).clamp(0., stations);
        let available = (self.oil / dt.max(0.001) + self.extraction - self.leaks).max(0.);
        self.burn = required.min(available);
        self.oil =
            (self.oil + dt * (self.extraction - self.burn - self.leaks)).clamp(0., STORAGE_LIMIT);
        self.supply = base + 36. * stations.min(available);
    }
    pub fn factor(&self, kind: u32, tech: &academy::Academy) -> f32 {
        if self.load <= 0. {
            return 1.;
        }
        let supply = self.coverage();
        match kind {
            FACTORY | YARD | AIRPORT => 0.65 + supply * (grid_bonus(tech) - 0.65),
            SMELTER | POWDER_MILL | ACADEMY => 0.65 + 0.35 * supply,
            _ => 1.,
        }
    }
}

pub fn advance(s: &mut Simulation, dt: f32) {
    if s.age < 5 {
        return;
    }
    s.energy.update(
        s.age,
        &s.academy,
        &s.water,
        s.buildings
            .iter()
            .filter(|b| b.active && b.hp > 0. && b.progress >= 1.)
            .map(|b| (b.kind, b.x, b.z, b.rotation, b.hp)),
        dt,
    );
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
            _ => 0.,
        }
    })
}
