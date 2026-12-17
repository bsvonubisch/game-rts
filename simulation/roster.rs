use super::*;

pub const SPEAR: u32 = 4;
pub const HEALER: u32 = 5;
pub const CART: u32 = 6;
pub const RAM: u32 = 7;
pub const KNIGHT: u32 = 8;
pub const TREBUCHET: u32 = 9;
pub const ENGINEER: u32 = 10;
pub const CANNON: u32 = 11;
pub const RESEARCHER: u32 = 12;
pub const TRACTOR: u32 = 13;
pub const BUILDER: u32 = 14;
pub const CARRIAGE: u32 = 15;
pub const HEAVY: u32 = 16;
pub const SCOUT: u32 = 17;
pub const DRONE: u32 = 18;
pub const RPG: u32 = 19;
pub const PLANE: u32 = 20;
pub const HELICOPTER: u32 = 21;
pub const FLAK_TEAM: u32 = 22;
pub const LAST_UNIT: u32 = FLAK_TEAM;
pub fn transport_vehicle(kind: u32) -> bool {
    matches!(kind, CARRIAGE | HELICOPTER)
}
pub fn hauler(kind: u32) -> bool {
    matches!(kind, CART | TRACTOR)
}
pub fn machine(kind: u32) -> bool {
    matches!(kind, TRACTOR | BUILDER | CARRIAGE | HEAVY) || airborne(kind)
}

pub const POWDER: usize = 4;
pub const SULFUR: usize = 5;
pub const METAL: usize = 6;
pub const COAL: usize = 7;
pub const STOCK_COUNT: usize = 8;
// The raider roster has its own IDs, independent of player recruitment.
pub const OUTPOST: u32 = 8;
pub fn siege(kind: u32, age: u32) -> bool {
    matches!(kind, RAM | TREBUCHET | CANNON) || (kind == HEAVY && age < 6)
}

pub const CLINIC: u32 = 9;
pub const WALL: u32 = 10;
pub const GATE: u32 = 11;
pub const WORKSHOP: u32 = 12;
pub const KEEP: u32 = 13;
pub const SAWMILL: u32 = 14;
pub const ACADEMY: u32 = 15;
pub const TRADING_POST: u32 = 16;
pub const POWDER_MILL: u32 = 17;
pub const SMELTER: u32 = 18;
pub const FLAG: u32 = 19;
pub const STATUE: u32 = 20;
pub const GARDEN: u32 = 21;
pub const FACTORY: u32 = 22;
pub const COAL_MINE: u32 = 23;
pub const TELEGRAPH: u32 = 24;
pub const APARTMENT: u32 = 25;
pub const YARD: u32 = 26;
pub const WAREHOUSE: u32 = 27;
pub const DEPOT: u32 = 28;
pub const TRACK: u32 = 29;
pub const FOUNTAIN: u32 = 30;
pub const TORCHBEARER: u32 = 31;
pub const POWER: u32 = 32;
pub const AIRPORT: u32 = 33;
pub const RADAR: u32 = 34;
pub const ICBM: u32 = 35;
pub const ANTI_AIR: u32 = 36;
pub const WELL: u32 = 37;
pub const LAST_BUILDING: u32 = WELL;
pub fn airborne(kind: u32) -> bool {
    matches!(kind, DRONE | PLANE | HELICOPTER)
}
pub const STATUE_BRONZE: f32 = 30.;

pub const TOWER: u32 = 5;
pub fn defensive_line(kind: u32) -> bool {
    kind == TOWER || fortification(kind)
}
pub fn fortification(kind: u32) -> bool {
    matches!(kind, WALL | GATE)
}
pub fn producer(kind: u32) -> bool {
    matches!(
        kind,
        1 | 2 | 6 | CLINIC | WORKSHOP | KEEP | ACADEMY | FACTORY | YARD | AIRPORT
    )
}
pub fn building_age(kind: u32) -> u32 {
    match kind {
        5 | 6 | CLINIC | ACADEMY | FLAG | STATUE | GARDEN => 1,
        workplaces::MINE | WALL | GATE | WORKSHOP => 2,
        KEEP | SAWMILL => 3,
        TRADING_POST | POWDER_MILL | SMELTER => 4,
        POWER | AIRPORT | ICBM | ANTI_AIR => 6,
        FACTORY..=TORCHBEARER | RADAR | WELL => 5,
        _ => 0,
    }
}
pub fn can_build(academy: &academy::Academy, age: u32, kind: u32) -> bool {
    kind <= LAST_BUILDING
        && academy.knows(match kind {
            WELL => academy::DRILLING,
            DEPOT | TRACK => academy::RAIL,
            TELEGRAPH => academy::TELEGRAPH,
            APARTMENT => academy::URBAN,
            YARD => academy::CIVIL,
            _ => 0,
        })
        && (kind != FACTORY || academy.knows(academy::STEAM))
        && (kind != TRADING_POST || academy.completed & academy::CHARTER != 0)
        && age >= building_age(kind)
}
pub fn unlocked(s: &Simulation, kind: u32) -> bool {
    can_build(&s.academy, s.age, kind)
        && (kind != workplaces::LODGE
            || s.age > 0
            || s.hall_completed
            || s.buildings
                .iter()
                .any(|b| b.active && b.kind == 4 && b.progress >= 1.0))
}
#[no_mangle]
pub extern "C" fn unlocks() -> u32 {
    unlock_word(0)
}
#[no_mangle]
pub extern "C" fn unlock_word(word: u32) -> u32 {
    if word > LAST_BUILDING / 32 {
        return 0;
    }
    let start = word * 32;
    SIM.with(|store| {
        store.borrow().as_ref().map_or(0, |s| {
            (start..=LAST_BUILDING.min(start + 31))
                .filter(|k| unlocked(s, *k))
                .fold(0, |mask, k| mask | (1 << (k % 32)))
        })
    })
}
pub fn unit_age(kind: u32) -> u32 {
    match kind {
        2 | SPEAR | HEALER | RESEARCHER => 1,
        CART | RAM => 2,
        KNIGHT | TREBUCHET => 3,
        ENGINEER | CANNON => 4,
        TRACTOR..=SCOUT => 5,
        DRONE | RPG | PLANE | HELICOPTER | FLAK_TEAM => 6,
        _ => 0,
    }
}
pub fn trains(building: u32, kind: u32, age: u32) -> bool {
    if kind == HEAVY && age >= 6 {
        return building == FACTORY;
    }
    matches!(
        (building, kind),
        (1, 1)
            | (2, 0 | 3 | SPEAR | RPG | FLAK_TEAM)
            | (6, 2 | CART)
            | (CLINIC, HEALER)
            | (WORKSHOP, RAM | TREBUCHET | CANNON | HEAVY)
            | (ACADEMY, ENGINEER | RESEARCHER)
            | (AIRPORT, DRONE | PLANE | HELICOPTER)
            | (KEEP, KNIGHT)
            | (6, SCOUT)
            | (FACTORY, TRACTOR | CARRIAGE)
            | (YARD, BUILDER)
    )
}
// Both armies get the same non-stacking escort bonus while marching.
pub fn march_speed(kind: u32, age: u32, x: f32, z: f32, carriers: &[(f32, f32)]) -> f32 {
    if age >= 6
        && matches!(kind, 3 | SPEAR | HEALER | ENGINEER | RPG | FLAK_TEAM)
        && carriers
            .iter()
            .any(|&(cx, cz)| (cx - x).powi(2) + (cz - z).powi(2) <= 64.)
    {
        return speed(CARRIAGE, age);
    }
    speed(kind, age)
}
fn speed(kind: u32, age: u32) -> f32 {
    match kind {
        2 => 8.0,
        SPEAR => 4.55,
        CART => 6.5,
        TRACTOR => 8.,
        BUILDER => 4.,
        CARRIAGE => 5.9,
        HEAVY if age >= 6 => 5.2,
        HEAVY => 2.7,
        SCOUT => 10.,
        DRONE => 15.,
        PLANE => 23.,
        HELICOPTER => 12.,
        RAM => 2.8,
        KNIGHT => 6.15,
        TREBUCHET => 2.3,
        CANNON if age >= 6 => 5.6,
        CANNON => 3.2,
        ENGINEER => 5.6,
        _ => 5.2,
    }
}
pub fn duration(kind: u32) -> f32 {
    match kind {
        2 | CART => 14.0,
        HEALER => 12.0,
        RAM => 18.0,
        KNIGHT => 18.,
        TREBUCHET => 24.,
        ENGINEER => 12.,
        RESEARCHER => 10.,
        CANNON => 26.,
        TRACTOR => 18.,
        BUILDER => 18.,
        HEAVY => 36.,
        CARRIAGE => 26.,
        SCOUT => 12.,
        DRONE => 15.,
        PLANE => 38.,
        HELICOPTER => 28.,
        RPG => 18.,
        FLAK_TEAM => 21.,
        SPEAR => 10.0,
        _ => 8.0,
    }
}
