use super::*;
#[derive(Clone, Copy)]
pub enum Job {
    None,
    Gather(usize),
    Build(usize),
    Repair(usize),
    Produce(usize, usize),
}
pub struct InterruptedOrder {
    pub(super) job: Job,
    phase: u32,
    pub(super) goals: Vec<(f32, f32)>,
    sites: Vec<usize>,
    pub(super) watch: Option<combat::Watch>,
}
pub(crate) fn remember_order(u: &mut Unit, site: usize) {
    if let Some(order) = &mut u.interrupted {
        if !order.sites.contains(&site) {
            order.sites.push(site);
        }
    } else {
        u.interrupted = Some(InterruptedOrder {
            job: u.job,
            phase: u.phase,
            goals: u.path[u.cursor..]
                .iter()
                .filter(|p| p.2)
                .map(|p| (p.0, p.1))
                .collect(),
            sites: vec![site],
            watch: None,
        });
    }
}
pub(crate) fn remember_combat_order(u: &mut Unit) {
    let return_home = u.interrupted.is_none() && matches!(u.job, Job::None) && u.path.is_empty();
    remember_order(u, usize::MAX);
    if return_home {
        let order = u.interrupted.as_mut().unwrap();
        order.goals.push((u.x, u.z));
        if u.kind != 1 {
            order.watch = Some(combat::Watch::default());
        }
    }
}
pub(crate) fn resume_order(s: &mut Simulation, id: usize) {
    let order = s.units[id].interrupted.take().unwrap();
    s.units[id].job = Job::None;
    s.units[id].phase = 0;
    match order.job {
        Job::Produce(site, slot) => {
            workplaces::resume(s, id, site, slot);
        }
        Job::Gather(node) => {
            if node >= s.resources.len() {
                return;
            }
            if s.units[id].carry > 0.001
                && (order.phase == 4
                    || s.units[id].carry >= 9.999
                    || s.resources[node].remaining <= 0.001)
            {
                s.units[id].suppress_auto_repair = false;
                s.units[id].job = Job::Gather(node);
                if !return_load(s, id) {
                    s.units[id].job = Job::None;
                    s.units[id].phase = 0;
                }
            } else if !travel_to_resource(s, id, node) {
                next_resource(s, id, node);
            }
        }
        Job::Build(building) => {
            if let Some(b) = s.buildings.get(building).filter(|b| b.active) {
                if b.progress >= 1.0 {
                    workers::continue_construction(s, id, building);
                    return;
                }
                if let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) {
                    let u = &mut s.units[id];
                    u.path = path;
                    u.cursor = 0;
                    u.suppress_auto_repair = false;
                    u.job = Job::Build(building);
                    u.phase = 5;
                }
            }
        }
        Job::Repair(building) => {
            if let Some(b) = s
                .buildings
                .get(building)
                .filter(|b| b.active && b.progress >= 1.0)
            {
                if repairs::repairable(b) {
                    repairs::travel_to_repair(s, id, building);
                } else {
                    repairs::continue_repair(s, id, building);
                }
            }
        }
        Job::None => {
            let mut start = (s.units[id].x, s.units[id].z);
            let mut path = Vec::new();
            for goal in order.goals {
                let Some(segment) = route(&s.blocked, start, goal) else {
                    return;
                };
                start = segment.last().map(|p| (p.0, p.1)).unwrap_or(start);
                path.extend(segment);
            }
            let u = &mut s.units[id];
            u.phase = if path.is_empty() { 0 } else { 1 };
            u.path = path;
            u.cursor = 0;
        }
    }
}
#[derive(Clone)]
pub struct Resource {
    pub kind: usize,
    pub x: f32,
    pub z: f32,
    pub radius: f32,
    pub remaining: f32,
    pub cleared: bool,
}
#[derive(Default)]
pub struct Building {
    pub span: u32,
    pub production: workplaces::Production,
    pub rally: Option<(f32, f32)>,
    pub kind: u32,
    pub hp: f32,
    pub x: f32,
    pub z: f32,
    pub progress: f32,
    pub queue: Vec<crate::training::Recruit>,
    pub training: f32,
    pub rotation: f32,
    pub active: bool,
    pub starting: bool,
    pub clearing: bool,
}
// Half extents in building-local space. Only the airport has a longer X axis.
#[derive(Clone, Copy)]
pub(crate) struct SiteSize {
    pub w: f32,
    pub h: f32,
}
impl From<f32> for SiteSize {
    fn from(h: f32) -> Self {
        Self { w: h, h }
    }
}
impl SiteSize {
    pub fn padded(self, p: f32) -> Self {
        Self {
            w: self.w + p,
            h: self.h + p,
        }
    }
    pub(crate) fn pair(self) -> (f32, f32) {
        (self.w, self.h)
    }
    pub(crate) fn bounds(self, angle: f32) -> (f32, f32) {
        let (s, c) = angle.sin_cos();
        (
            self.w * c.abs() + self.h * s.abs(),
            self.w * s.abs() + self.h * c.abs(),
        )
    }
}
pub(crate) fn footprint_size(kind: u32) -> SiteSize {
    let h = half(kind);
    SiteSize {
        w: if kind == AIRPORT { 16. } else { h },
        h,
    }
}
pub(crate) fn ground_size(kind: u32) -> SiteSize {
    footprint_size(kind).padded(clearance(kind) - half(kind))
}

// Inverse of the renderer's rotation around Y, for the actual rotated footprint.
pub(crate) fn inside(
    x: f32,
    z: f32,
    cx: f32,
    cz: f32,
    rotation: f32,
    h: impl Into<SiteSize>,
) -> bool {
    let h = h.into();
    let (sin, cos) = rotation.sin_cos();
    let dx = x - cx;
    let dz = z - cz;
    (dx * cos - dz * sin).abs() < h.w && (dx * sin + dz * cos).abs() < h.h
}
pub fn building_exit(x: f32, z: f32, rotation: f32) -> (f32, f32) {
    (x + rotation.sin() * 7.0, z + rotation.cos() * 7.0)
}
pub(crate) fn clearance(kind: u32) -> f32 {
    // A tower reserves a 6x6 yard but the shaft itself fits one wall section.
    if kind == TRACK || defensive_line(kind) {
        2.0
    } else {
        half(kind) + 0.6
    }
}
pub(crate) fn half(kind: u32) -> f32 {
    if kind == AIRPORT {
        return 8.;
    }
    if matches!(kind, FLAG | STATUE | GARDEN | FOUNTAIN | TORCHBEARER) {
        return 1.;
    }
    if kind == 3 {
        return 6.0;
    }
    if kind == TRACK || fortification(kind) {
        return 2.0;
    }
    if kind == 0 || kind == 5 {
        3.0
    } else {
        4.0
    }
}
pub(crate) fn cost(kind: u32) -> [f32; 2] {
    match kind {
        CLINIC => return [100., 60.],
        DEPOT => return [240., 180.],
        TRACK => return [8., 4.],
        WALL => return [5., 30.],
        GATE => return [40., 60.],
        WORKSHOP => return [160., 100.],
        KEEP => return [220., 300.],
        SAWMILL => return [160., 80.],
        ACADEMY => return [220., 180.],
        TRADING_POST => return [140., 100.],
        POWDER_MILL => return [160., 120.],
        TELEGRAPH => return [140., 90.],
        APARTMENT => return [180., 180.],
        YARD => return [210., 160.],
        WAREHOUSE => return [200., 140.],
        FACTORY => return [240., 180.],
        COAL_MINE => return [180., 120.],
        SMELTER => return [180., 140.],
        FLAG => return [10., 0.],
        STATUE => return [0., 20.],
        GARDEN => return [5., 5.],
        FOUNTAIN => return [10., 40.],
        TORCHBEARER => return [0., 60.],
        WELL => return [180., 120.],
        POWER => return [320., 260.],
        AIRPORT => return [360., 280.],
        RADAR => return [320., 260.],
        ICBM => return [720., 640.],
        ANTI_AIR => return [240., 180.],
        _ => {}
    }
    if kind == workplaces::LODGE {
        return [80.0, 40.0];
    }
    if kind == workplaces::MINE {
        return [160.0, 120.0];
    }
    if kind == 6 {
        return [120.0, 60.0];
    }
    if kind == 5 {
        return [160.0, 100.0];
    }
    if kind == 4 {
        return [120.0, 80.0];
    }
    if kind == 3 {
        return [80.0, 30.0];
    }
    if kind == 2 {
        [100.0, 60.0]
    } else if kind == 0 {
        [40.0, 20.0]
    } else {
        [60.0, 30.0]
    }
}
// The spawn point lies beyond the foundation. Clearing only the footprint
// can leave a recruit permanently queued behind a single tree. A three-unit
// margin covers its navigation cell (half-diagonal sqrt(2)) plus tree radius.
fn ground_exit(kind: u32, x: f32, z: f32, angle: f32) -> Option<(f32, f32)> {
    (producer(kind) && kind != AIRPORT).then(|| building_exit(x, z, angle))
}
fn tree_in_driveway(r: &Resource, kind: u32, exit: Option<(f32, f32)>, angle: f32) -> bool {
    // Tanks and construction trucks need space to turn onto a cross street.
    let w = if matches!(kind, FACTORY | YARD) {
        6.
    } else {
        3.
    };
    r.kind == 0 && exit.is_some_and(|(x, z)| inside(r.x, r.z, x, z, angle, SiteSize { w, h: 3. }))
}

// Placement may clear trees, never water, ore or other structures. Leave the
// order of resource IDs intact so gatherers can finish carrying their loads.
pub(crate) fn clear_site(s: &mut Simulation, id: usize) -> bool {
    let b = &s.buildings[id];
    let (kind, x, z, angle) = (b.kind, b.x, b.z, b.rotation);
    let mut changed = clear_trees(s, kind, x, z, angle, b.span);
    if let Some(exit) = ground_exit(kind, x, z, angle) {
        for r in &mut s.resources {
            if !r.cleared && tree_in_driveway(r, kind, Some(exit), angle) {
                r.remaining = 0.;
                r.cleared = true;
                changed = true;
            }
        }
    }
    changed
}
pub(crate) fn clear_trees(
    s: &mut Simulation,
    kind: u32,
    x: f32,
    z: f32,
    angle: f32,
    span: u32,
) -> bool {
    let mut changed = false;
    for r in &mut s.resources {
        if r.kind != 0 || r.cleared {
            continue;
        }
        let covered = if kind == 3 {
            bridge_inside(r.x, r.z, x, z, angle, span, 1.85)
        } else {
            inside(r.x, r.z, x, z, angle, ground_size(kind).padded(1.45))
        };
        if covered {
            r.remaining = 0.;
            r.cleared = true;
            changed = true;
        }
    }
    changed
}
pub(crate) fn deposit_overlaps(r: &Resource, kind: u32, x: f32, z: f32, a: f32, span: u32) -> bool {
    if r.kind == 0 || r.remaining <= 0.001 {
        return false;
    }
    let (sn, cs) = a.sin_cos();
    let (dx, dz) = (r.x - x, r.z - z);
    let (w, h) = if kind == 3 {
        (span as f32 * 0.5, 2.4)
    } else {
        footprint_size(kind).pair()
    };
    let u = ((dx * cs - dz * sn).abs() - w).max(0.);
    let v = ((dx * sn + dz * cs).abs() - h).max(0.);
    u * u + v * v < r.radius * r.radius
}

fn block_resource(grid: &mut Navigation, r: &Resource) {
    if r.remaining <= 0.001 {
        return;
    }
    let radius = if r.kind == 0 { 1.45 } else { r.radius + 0.55 };
    let start = cell(r.x - radius, r.z - radius);
    let end = cell(r.x + radius, r.z + radius);
    for gz in start / GRID..=end / GRID {
        for gx in start % GRID..=end % GRID {
            let i = gz * GRID + gx;
            let p = center(i);
            if (p.0 - r.x).powi(2) + (p.1 - r.z).powi(2) < radius * radius {
                grid.tree_only[i] = r.kind == 0 && (!grid[i] || grid.tree_only[i]);
                grid[i] = true;
            }
        }
    }
}
pub(crate) fn rebuild_navigation(s: &mut Simulation) {
    let roads = s.blocked.roads;
    s.blocked = Navigation::new(s.terrain);
    s.blocked.roads = roads;
    // Only the channel is fordable. Keep offshore water in these rows closed.
    for &(west, z) in &s.fords {
        for dz in [-3., -1., 1., 3.] {
            for i in cell(west - 6., z + dz)..=cell(west + 38., z + dz) {
                s.blocked[i] = false;
            }
        }
    }
    for bridge in &s.terrain_bridges {
        s.blocked.add_bridge(*bridge);
    }
    for b in &s.buildings {
        if b.active && b.kind == 3 && b.progress >= 1.0 {
            s.blocked
                .add_bridge(BridgePassage::new(b.x, b.z, b.rotation, 2.57, b.span));
        }
    }
    for r in &s.resources {
        block_resource(&mut s.blocked, r);
    }
    for e in &s.battle.enemies {
        if e.present()
            && enemy_structure(e.kind)
            && crate::combat::settlement::building_kind(e.kind) != TRACK
        {
            block_site(
                &mut s.blocked,
                e.x,
                e.z,
                e.angle,
                crate::combat::settlement::plot_size(e.kind),
            );
        }
    }
    for b in &s.buildings {
        if !b.active
            || b.clearing
            || b.kind == TRACK
            || b.kind == 3
            || (b.kind == GATE && b.progress >= 1.0)
        {
            continue;
        }
        block_site(&mut s.blocked, b.x, b.z, b.rotation, ground_size(b.kind));
    }
}
pub(crate) fn reroute_units(s: &mut Simulation) {
    for u in &mut s.units {
        if airborne(u.kind) || u.path.is_empty() {
            continue;
        }
        let goals: Vec<_> = u.path[u.cursor..]
            .iter()
            .filter(|p| p.2)
            .map(|p| (p.0, p.1))
            .collect();
        let mut result = Vec::new();
        let mut start = (u.x, u.z);
        let mut valid = true;
        for goal in goals {
            if let Some(path) = route(&s.blocked, start, goal) {
                start = path.last().map(|p| (p.0, p.1)).unwrap_or(start);
                result.extend(path);
            } else {
                valid = false;
                break;
            }
        }
        u.path = result;
        u.cursor = 0;
        if !valid {
            u.path.clear();
            u.job = Job::None;
            u.phase = 0;
        }
    }
}
pub(crate) fn access_path(
    s: &Simulation,
    id: usize,
    x: f32,
    z: f32,
    radius: f32,
) -> Option<Vec<(f32, f32, bool)>> {
    if let Some(b) = s
        .buildings
        .iter()
        .find(|b| b.active && (b.x - x).abs() < 0.01 && (b.z - z).abs() < 0.01)
    {
        if b.kind == 3 {
            return work_sites::bank(s, id, x, z, b.rotation, b.span);
        }
        return work_sites::building(s, id, x, z, b.rotation, footprint_size(b.kind), false);
    }
    work_sites::circle(s, id, x, z, radius)
}

fn travel_to_resource(s: &mut Simulation, id: usize, node: usize) -> bool {
    let Some(r) = s.resources.get(node) else {
        return false;
    };
    if r.remaining <= 0.001 || !resource_unlocked(r.kind, s.age) {
        return false;
    }
    let Some(path) = access_path(s, id, r.x, r.z, r.radius) else {
        return false;
    };
    let u = &mut s.units[id];
    u.path = path;
    u.cursor = 0;
    u.suppress_auto_repair = false;
    u.job = Job::Gather(node);
    u.phase = 2;
    true
}
pub(crate) fn construction_time(kind: u32) -> f32 {
    match kind {
        TRACK => 2.,
        WALL => 5.,
        FLAG | STATUE | GARDEN | FOUNTAIN | TORCHBEARER => 4.,
        KEEP => 30.,
        _ => 18.,
    }
}
pub(crate) fn harvest_rate(academy: &academy::Academy, kind: usize) -> f32 {
    let skill = if kind == 0 {
        academy::FORESTRY
    } else {
        academy::PROSPECTING
    };
    if academy.knows(skill) {
        5.
    } else {
        4.
    }
}
pub(crate) const WORKER_LOAD: f32 = 10.;
pub(crate) fn resource_unlocked(kind: usize, age: u32) -> bool {
    match kind {
        0 | 1 => true,
        2 => age >= 1,
        3 => age >= 2,
        4 => age >= 4,
        5 => age >= 5,
        _ => false,
    }
}
pub(crate) fn deposit_cargo(s: &mut Simulation, id: usize) {
    let u = &mut s.units[id];
    if u.carry <= 0.0 {
        return;
    }
    if u.cargo >= workplaces::MINE_CARGO {
        for (stock, amount) in s
            .stock
            .iter_mut()
            .zip(workplaces::MINE_LOADS[u.cargo - workplaces::MINE_CARGO])
        {
            *stock += amount * u.carry / 10.0;
        }
    } else {
        s.stock[raw_stock(u.cargo)] += delivered(u.carry);
    }
    u.carry = 0.;
}
// Map nodes use 4 and 5 for sulfur and coal. The stockpile has separate
// slots for their refined products and for mixed cargo from staffed mines.
pub(crate) fn raw_stock(kind: usize) -> usize {
    match kind {
        4 => SULFUR,
        5 => COAL,
        _ => kind,
    }
}
pub(crate) fn delivered(amount: f32) -> f32 {
    // Fractional ticks can leave a full load a few millionths short.
    if (amount - amount.round()).abs() < 0.0001 {
        amount.round()
    } else {
        amount
    }
}

pub(crate) fn return_load(s: &mut Simulation, id: usize) -> bool {
    let u = &s.units[id];
    let mut depots: Vec<_> = s
        .buildings
        .iter()
        .filter(|b| b.active && matches!(b.kind, 1 | WAREHOUSE) && b.progress >= 1.0)
        .map(|b| (b.x, b.z, b.rotation))
        .collect();
    depots.sort_by(|a, b| {
        (u.x - a.0)
            .hypot(u.z - a.1)
            .total_cmp(&(u.x - b.0).hypot(u.z - b.1))
    });
    if depots.is_empty() && u.kind == 1 {
        if let Some(point) = recovery::drop_point(s) {
            if let Some(path) = route(&s.blocked, (u.x, u.z), point) {
                s.units[id].path = path;
                s.units[id].cursor = 0;
                s.units[id].phase = 4;
                return true;
            }
        }
    }
    let has_depot = !depots.is_empty();
    for (x, z, rotation) in depots {
        if let Some(path) = work_sites::building(s, id, x, z, rotation, 4.0, true) {
            s.units[id].path = path;
            s.units[id].cursor = 0;
            s.units[id].phase = 4;
            return true;
        }
    }
    s.units[id].phase = 4;
    has_depot
}
fn next_resource(s: &mut Simulation, id: usize, node: usize) -> bool {
    if travel_to_resource(s, id, node) {
        return true;
    }
    let Some(r) = s.resources.get(node) else {
        return false;
    };
    let kind = r.kind;
    let x = r.x;
    let z = r.z;
    let mut nodes: Vec<_> = s
        .resources
        .iter()
        .enumerate()
        .filter(|(_, r)| {
            r.kind == kind
                && r.remaining > 0.001
                && s.vision.known(r.x, r.z)
                && (r.x - x).hypot(r.z - z) <= workers::FOLLOW_UP_RADIUS
        })
        .map(|(i, r)| ((r.x - x).hypot(r.z - z), i))
        .collect();
    nodes.sort_by(|a, b| a.0.total_cmp(&b.0));
    for (_, other) in nodes {
        if travel_to_resource(s, id, other) {
            return true;
        }
    }
    s.units[id].job = Job::None;
    s.units[id].phase = 0;
    false
}
pub fn advance_economy(s: &mut Simulation, dt: f32) {
    workplaces::update_mills(s);
    repairs::service(s, dt);
    let mut navigation_changed = false;
    // Reserve the site immediately, but only close navigation once occupants have walked out.
    for building in 0..s.buildings.len() {
        let b = &s.buildings[building];
        if !b.active || !b.clearing {
            continue;
        }
        let (x, z, rotation, h) = (b.x, b.z, b.rotation, ground_size(b.kind));
        let occupants: Vec<_> = s
            .units
            .iter()
            .enumerate()
            .filter(|(_, u)| site_contains(u, x, z, rotation, h))
            .map(|(id, _)| id)
            .collect();
        if occupants.is_empty() {
            s.buildings[building].clearing = false;
            navigation_changed = true;
        } else {
            let mut future = s.blocked;
            block_site(&mut future, x, z, rotation, h);
            for id in occupants {
                // A stop order or a new order into the reserved site must not strand a unit.
                let needs_exit = s.units[id]
                    .path
                    .last()
                    .is_none_or(|p| !free(&future, p.0, p.1));
                if needs_exit {
                    if let Some(path) = clearing_path(s, &future, id, x, z, rotation, h) {
                        let u = &mut s.units[id];
                        if !matches!(u.job,Job::Build(i) if i==building) {
                            remember_order(u, building);
                        }
                        u.path = path;
                        u.cursor = 0;
                        if !matches!(u.job,Job::Build(i) if i==building) {
                            u.job = Job::None;
                            u.phase = 1;
                        }
                    }
                }
            }
        }
    }
    if navigation_changed {
        rebuild_navigation(s);
        reroute_units(s);
        navigation_changed = false;
    }
    for id in 0..s.units.len() {
        if s.units[id].hp <= 0.0 || s.units[id].fighting {
            continue;
        }
        if let Job::Repair(building) = s.units[id].job {
            if s.units[id].interrupted.is_none() {
                repairs::advance_repair(s, id, building, dt);
                continue;
            }
        }
        if !s.units[id].path.is_empty() {
            continue;
        }
        if let Some(order) = &s.units[id].interrupted {
            if order.sites.iter().any(|&site| {
                s.buildings
                    .get(site)
                    .is_some_and(|b| b.active && b.clearing)
            }) {
                continue;
            }
            resume_order(s, id);
            continue;
        }
        match s.units[id].job {
            Job::None => {
                if !hauler(s.units[id].kind) || s.units[id].phase != 4 {
                    s.units[id].phase = 0;
                }
            }
            Job::Produce(site, slot) => workplaces::advance(s, id, site, slot, dt),
            Job::Gather(node) => {
                if s.units[id].phase == 4 {
                    if !work_sites::at_entrance(s, id) {
                        return_load(s, id);
                        continue;
                    }
                    deposit_cargo(s, id);
                    next_resource(s, id, node);
                    continue;
                }
                if s.units[id].phase == 2 {
                    s.units[id].phase = 3;
                }
                if s.units[id].phase == 3 {
                    let r = &s.resources[node];
                    let reach = if r.kind == 0 { 2.75 } else { r.radius + 2.2 };
                    if (s.units[id].x - r.x).hypot(s.units[id].z - r.z) > reach {
                        // A foundation may have cleared the target while the worker was on the way.
                        next_resource(s, id, node);
                        continue;
                    }
                    let r = &mut s.resources[node];
                    let rate = harvest_rate(&s.academy, r.kind);
                    let amount = (dt * rate)
                        .min(WORKER_LOAD - s.units[id].carry)
                        .min(r.remaining)
                        .max(0.0);
                    r.remaining -= amount;
                    if amount > 0.0 && r.remaining <= 0.001 {
                        r.remaining = 0.0;
                        r.cleared = r.kind == 0;
                        navigation_changed = true;
                    }
                    s.units[id].carry += amount;
                    s.units[id].cargo = if r.kind == 5 {
                        workplaces::COAL_LOAD
                    } else {
                        r.kind
                    };
                    s.units[id].angle = (r.x - s.units[id].x).atan2(r.z - s.units[id].z);
                    if s.units[id].carry >= WORKER_LOAD - 0.001 || r.remaining <= 0.001 {
                        if s.units[id].carry > 0.001 {
                            if !return_load(s, id) {
                                s.units[id].job = Job::None;
                                s.units[id].phase = 0;
                            }
                        } else {
                            next_resource(s, id, node);
                        }
                    }
                }
            }
            Job::Build(building) => {
                if s.buildings[building].active
                    && s.buildings[building].progress < 1.0
                    && !s.buildings[building].clearing
                    && !work_sites::near_building(s, id, building)
                {
                    let b = &s.buildings[building];
                    if let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) {
                        s.units[id].path = path;
                        s.units[id].cursor = 0;
                        s.units[id].phase = 5;
                    }
                    continue;
                }
                let b = &mut s.buildings[building];
                if b.clearing {
                    continue;
                }
                if !b.active || b.progress >= 1.0 {
                    if b.active {
                        workers::continue_construction(s, id, building);
                    } else {
                        s.units[id].job = Job::None;
                        s.units[id].phase = 0;
                    }
                    continue;
                }
                s.units[id].phase = 6;
                s.units[id].angle = (b.x - s.units[id].x).atan2(b.z - s.units[id].z);
                b.progress = (b.progress
                    + dt * if b.production.yard { 1.5 } else { 1. }
                        * if s.units[id].kind == BUILDER
                            || s.units.iter().any(|u| {
                                u.kind == BUILDER
                                    && u.hp > 0.
                                    && u.path.is_empty()
                                    && (u.x - b.x).hypot(u.z - b.z) <= repairs::BUILD_BOOST_RADIUS
                            })
                        {
                            2.
                        } else {
                            1.
                        }
                        * if s.academy.knows(academy::MASONRY) {
                            1.25
                        } else {
                            1.
                        }
                        / construction_time(b.kind))
                .min(1.0);
                if b.kind == 4 && b.progress >= 1.0 {
                    s.hall_completed = true;
                }
                if matches!(b.kind, 3 | GATE) && b.progress >= 1.0 {
                    navigation_changed = true;
                }
            }
            Job::Repair(_) => {} // Handled before the travel check, including invalidated targets.
        }
    }
    if navigation_changed {
        rebuild_navigation(s);
        reroute_units(s);
    }
}
pub fn snapshot_economy(s: &mut Simulation) {
    s.rally_output.clear();
    for b in &s.buildings {
        let p = if b.active { b.rally } else { None };
        s.rally_output
            .extend_from_slice(&p.map_or([0.0, 0.0, 0.0], |(x, z)| [1.0, x, z]));
    }
    s.details.clear();
    for u in &s.units {
        s.details.extend_from_slice(&[
            u.kind as f32,
            if u.kind == PLANE {
                airfield::display_phase(u)
            } else if u.kind == HELICOPTER && u.flight.returning {
                31.
            } else if u.hidden && u.hp > 0. {
                27.
            } else {
                u.phase as f32
            },
            u.carry,
            // Builders carry no cargo. Keep their home available while the
            // job target in the next field changes to a damaged building.
            // Returning aircraft reuse the cargo fields for lift and cooldown.
            if airfield::limited(u.kind) {
                u.flight.lift
            } else if u.kind == BUILDER {
                if u.suppress_auto_repair {
                    -2.
                } else {
                    u.assignment.map_or(-1., |i| i as f32)
                }
            } else {
                u.cargo as f32
            },
            match u.job {
                Job::None if airfield::limited(u.kind) => u.cooldown,
                Job::None if u.kind == RESEARCHER => {
                    academy::station(s, u).map_or(-1., |i| i as f32)
                }
                Job::None => u.assignment.map_or(-1., |i| i as f32),
                Job::Produce(site, _) => -2.0 - site as f32,
                Job::Gather(i) | Job::Build(i) | Job::Repair(i) => i as f32,
            },
        ]);
    }
    s.resource_output.clear();
    s.resource_output
        .extend(s.resources.iter().map(|r| r.remaining));
    s.growth_output.clear();
    s.growth_output.extend(s.resources.iter().map(|r| {
        if r.cleared {
            -1.0
        } else if r.remaining > 0.001 {
            1.0
        } else {
            0.0
        }
    }));
    s.building_output.clear();
    s.rotation_output.clear();
    s.building_flags.clear();
    s.training_output.clear();
    s.training_ids.clear();
    for b in &s.buildings {
        s.building_flags.push(
            (if b.starting { 1 } else { 0 })
                | (if b.clearing { 2 } else { 0 })
                | (if b.production.yard { 4 } else { 0 }),
        );
        s.rotation_output.push(b.rotation);
        s.building_output.extend_from_slice(&[
            b.kind as f32,
            b.x,
            b.z,
            if b.active { b.progress } else { -1.0 },
        ]);
        s.training_output
            .extend_from_slice(&[b.queue.len() as f32, b.training]);
        for i in 0..5 {
            s.training_ids.push(b.queue.get(i).map_or(0, |r| r.id));
            s.training_output
                .push(b.queue.get(i).map_or(-1.0, |r| r.kind as f32));
        }
    }
}
#[no_mangle]
pub extern "C" fn spawn_worker(x: f32, z: f32) -> i32 {
    spawn_kind(1, x, z)
}
#[no_mangle]
pub extern "C" fn add_resource(kind: u32, x: f32, z: f32, radius: f32, amount: f32) -> i32 {
    if kind > 5
        || ![x, z, radius, amount].iter().all(|v| v.is_finite())
        || radius < 0.0
        || amount <= 0.0
    {
        return -1;
    }
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return -1;
        };
        s.resources.push(Resource {
            kind: kind as usize,
            x,
            z,
            radius,
            remaining: amount,
            cleared: false,
        });
        block_resource(&mut s.blocked, s.resources.last().unwrap());
        (s.resources.len() - 1) as i32
    })
}
#[no_mangle]
pub extern "C" fn gather(id: u32, node: u32) -> u32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        let id = id as usize;
        let node = node as usize;
        if id >= s.units.len()
            || (s.units[id].kind != 1 || s.units[id].hp <= 0.0)
            || node >= s.resources.len()
            || s.resources[node].remaining <= 0.001
            || !s.vision.known(s.resources[node].x, s.resources[node].z)
            || !resource_unlocked(s.resources[node].kind, s.age)
        {
            return 0;
        }
        if s.units[id].carry > 0.001 {
            if !return_load(s, id) {
                return 0;
            }
            s.units[id].job = Job::Gather(node);
            s.units[id].interrupted = None;
            s.units[id].after_construction = None;
            s.units[id].fighting = false;
            s.units[id].target = -1;
            s.units[id].grace = 3.0;
            return 1;
        }
        let accepted = travel_to_resource(s, id, node);
        if accepted {
            s.units[id].interrupted = None;
            s.units[id].after_construction = None;
            s.units[id].fighting = false;
            s.units[id].target = -1;
            s.units[id].grace = 3.0;
        }
        accepted as u32
    })
}
pub(crate) fn placement(
    s: &Simulation,
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    span: u32,
) -> bool {
    s.vision.known(x, z) && unlocked(s, kind) && placement_geometry(s, kind, x, z, rotation, span)
}
pub(crate) fn placement_geometry(
    s: &Simulation,
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    span: u32,
) -> bool {
    if matches!(kind, 4 | ICBM) && s.buildings.iter().any(|b| b.active && b.kind == kind) {
        return false;
    }
    if kind == workplaces::MINE && s.age < 2 {
        return false;
    }
    if kind > LAST_BUILDING || !x.is_finite() || !z.is_finite() || !rotation.is_finite() {
        return false;
    }
    if kind == 3 {
        return bridge_placement(s, x, z, rotation, span);
    }
    plot_clear(s, kind, x, z, rotation, true)
}

// The last section of a fitted run can share a seam with the next
// defensive footprint. Mirror masonryJoint in src/game/walls.ts.
fn masonry_joint(kind: u32, x: f32, z: f32, rotation: f32, b: &Building) -> bool {
    if kind != WALL && b.kind != WALL {
        return false;
    }
    let anchor = if kind == WALL { b.kind } else { kind };
    if !matches!(anchor, WALL | GATE | TOWER | KEEP) {
        return false;
    }
    let (sn, cs) = if kind == WALL { rotation } else { b.rotation }.sin_cos();
    let u = ((b.x - x) * cs - (b.z - z) * sn).abs();
    let v = ((b.x - x) * sn + (b.z - z) * cs).abs();
    if anchor == WALL
        && u.min(v) >= 1.99
        && u.max(v) <= 4.01
        && (rotation - b.rotation).cos().abs() < 0.01
    {
        return true;
    }
    if anchor == KEEP && (5.99..=6.06).contains(&u.max(v)) {
        return true;
    }
    let length = u.max(v) - if anchor == KEEP { 2. } else { 0. };
    u.min(v) < 0.55 && length >= if anchor == GATE { 3. } else { 1.99 } && length <= 4.06
}

// Ownership checks such as the single government hall apply to one town only.
pub(crate) fn site_geometry(s: &Simulation, kind: u32, x: f32, z: f32, rotation: f32) -> bool {
    // The autonomous planner picks a plot with an existing open exit.
    // Only explicit build and move orders also clear the marked driveway.
    plot_clear(s, kind, x, z, rotation, false)
}
fn plot_clear(
    s: &Simulation,
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    clear_exit_trees: bool,
) -> bool {
    for b in &s.buildings {
        if b.active && producer(b.kind) && b.kind != AIRPORT {
            let p = building_exit(b.x, b.z, b.rotation);
            if inside(p.0, p.1, x, z, rotation, footprint_size(kind).padded(1.4)) {
                return false;
            }
        }
    }
    if s.resources
        .iter()
        .any(|r| deposit_overlaps(r, kind, x, z, rotation, 0))
    {
        return false;
    }
    let h = ground_size(kind);
    let mut seams = Vec::new();
    for b in &s.buildings {
        if b.active && masonry_joint(kind, x, z, rotation, b) {
            seams.push(b);
            continue;
        }
        let joined = kind == TRACK && b.kind == TRACK
            || defensive_line(kind)
                && defensive_line(b.kind)
                && (fortification(kind) || fortification(b.kind));
        let padding = if joined { -0.005 } else { 0.1 };
        if b.active && b.kind == 3 {
            if rectangles_overlap(
                x,
                z,
                rotation,
                footprint_size(kind).padded(padding).pair(),
                b.x,
                b.z,
                b.rotation,
                (b.span as f32 * 0.5 + 0.1, 2.6),
            ) {
                return false;
            }
            continue;
        }
        if b.active
            && rectangles_overlap(
                x,
                z,
                rotation,
                if joined {
                    SiteSize::from(2.)
                } else {
                    footprint_size(kind)
                }
                .padded(padding)
                .pair(),
                b.x,
                b.z,
                b.rotation,
                if joined {
                    SiteSize::from(2.)
                } else {
                    footprint_size(b.kind)
                }
                .padded(padding)
                .pair(),
            )
        {
            return false;
        }
    }
    let (ex, ez) = footprint_size(kind)
        .padded((clearance(kind) - half(kind)).max(0.))
        .bounds(rotation);
    if x.abs() + ex >= BUILD_LIMIT || z.abs() + ez >= BUILD_LIMIT {
        return false;
    }
    for i in site_cells(x, z, rotation, h) {
        let p = center(i);
        if (s.terrain[i]
            || (s.blocked[i]
                && !s.blocked.tree_only[i]
                && !seams
                    .iter()
                    .any(|b| covers_cell(p, b.x, b.z, b.rotation, ground_size(b.kind)))))
            && covers_cell(p, x, z, rotation, h)
        {
            return false;
        }
    }
    if let Some((ex, ez)) = ground_exit(kind, x, z, rotation) {
        let driveway = clear_exit_trees
            && s.blocked.tree_only[cell(ex, ez)]
            && ex.abs() < EDGE
            && ez.abs() < EDGE
            && s.blocked.on_ground(ex, ez)
            && s.blocked.off_rails(ex, ez);
        if !free(&s.blocked, ex, ez) && !driveway {
            return false;
        }
    }
    true
}
pub(crate) fn rectangles_overlap(
    x: f32,
    z: f32,
    a: f32,
    ha: (f32, f32),
    bx: f32,
    bz: f32,
    b: f32,
    hb: (f32, f32),
) -> bool {
    for angle in [
        a,
        a + std::f32::consts::FRAC_PI_2,
        b,
        b + std::f32::consts::FRAC_PI_2,
    ] {
        let distance = ((x - bx) * angle.cos() - (z - bz) * angle.sin()).abs();
        let ra = ha.0 * (a - angle).cos().abs() + ha.1 * (a - angle).sin().abs();
        let rb = hb.0 * (b - angle).cos().abs() + hb.1 * (b - angle).sin().abs();
        if distance >= ra + rb {
            return false;
        }
    }
    true
}
// Use a consistent side of grid boundaries. Otherwise two adjoining sections
// on an odd grid coordinate both exclude the cell on their shared edge.
fn covers_cell(p: (f32, f32), x: f32, z: f32, rotation: f32, h: SiteSize) -> bool {
    if h.h != 2. {
        return inside(p.0, p.1, x, z, rotation, h);
    }
    let (sn, cs) = rotation.sin_cos();
    let tie = |v: f32, d: f32| {
        if (v.abs() - 2.).abs() < 0.0001 {
            v * d < 0.
        } else {
            v.abs() < 2.
        }
    };
    tie(
        (p.0 - x) * cs - (p.1 - z) * sn,
        if cs.abs() > 0.5 { cs } else { -sn },
    ) && tie(
        (p.0 - x) * sn + (p.1 - z) * cs,
        if sn.abs() > 0.5 { sn } else { cs },
    )
}
// Restrict both placement and navigation rebuilds to the rotated footprint's
// bounding box. covers_cell still decides all edge and seam ties.
pub(crate) fn site_cells(
    x: f32,
    z: f32,
    rotation: f32,
    h: impl Into<SiteSize>,
) -> impl Iterator<Item = usize> {
    let h = h.into();
    let (ex, ez) = h.padded(0.001).bounds(rotation);
    let start = cell(x - ex, z - ez);
    let end = cell(x + ex, z + ez);
    (start / GRID..=end / GRID)
        .flat_map(move |row| (row * GRID + start % GRID)..=(row * GRID + end % GRID))
}
pub(crate) fn block_site(
    grid: &mut Navigation,
    x: f32,
    z: f32,
    rotation: f32,
    h: impl Into<SiteSize>,
) {
    let h = h.into();
    for i in site_cells(x, z, rotation, h) {
        let p = center(i);
        if covers_cell(p, x, z, rotation, h) {
            grid.tree_only[i] = false;
            grid[i] = true;
        }
    }
}
pub(crate) fn site_contains(
    u: &Unit,
    x: f32,
    z: f32,
    rotation: f32,
    h: impl Into<SiteSize>,
) -> bool {
    let h = h.into();
    if !u.on_ground() {
        return false;
    }
    let p = center(cell(u.x, u.z));
    inside(u.x, u.z, x, z, rotation, h.padded(0.5)) || covers_cell(p, x, z, rotation, h)
}
pub(crate) fn clearing_path(
    s: &Simulation,
    future: &Navigation,
    id: usize,
    x: f32,
    z: f32,
    rotation: f32,
    h: impl Into<SiteSize>,
) -> Option<Vec<(f32, f32, bool)>> {
    let h = h.into();
    let u = &s.units[id];
    let mut candidates: Vec<_> = (0..CELLS)
        .filter(|&i| !future[i])
        .map(center)
        .filter(|p| {
            !inside(p.0, p.1, x, z, rotation, h.padded(0.5))
                && !s.buildings.iter().any(|b| {
                    b.active
                        && b.clearing
                        && inside(
                            p.0,
                            p.1,
                            b.x,
                            b.z,
                            b.rotation,
                            footprint_size(b.kind).padded(1.1),
                        )
                })
                && (p.0 - x).hypot(p.1 - z) <= h.w.max(h.h) + 6.0
                && !s.units.iter().enumerate().any(|(other, v)| {
                    other != id && v.on_ground() && (v.x - p.0).hypot(v.z - p.1) < 1.5
                })
        })
        .collect();
    candidates.sort_by(|a, b| {
        (u.x - a.0)
            .hypot(u.z - a.1)
            .total_cmp(&(u.x - b.0).hypot(u.z - b.1))
    });
    for p in candidates {
        if let Some(path) = route(&s.blocked, (u.x, u.z), p) {
            return Some(path);
        }
    }
    None
}
#[no_mangle]
pub extern "C" fn can_place(kind: u32, x: f32, z: f32) -> u32 {
    can_place_rotated(kind, x, z, 0.0, 0)
}
#[no_mangle]
pub extern "C" fn can_place_rotated(kind: u32, x: f32, z: f32, rotation: f32, span: u32) -> u32 {
    let span = site_span(kind, span);
    SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .is_some_and(|s| placement(s, kind, x, z, rotation, span)) as u32
    })
}
#[no_mangle]
pub extern "C" fn build(id: u32, kind: u32, x: f32, z: f32) -> i32 {
    build_rotated(id, kind, x, z, 0.0, 0)
}
#[no_mangle]
pub extern "C" fn build_rotated(
    id: u32,
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    span: u32,
) -> i32 {
    let span = site_span(kind, span);
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return -1;
        };
        let id = id as usize;
        if !unlocked(s, kind) {
            return -1;
        }
        if id >= s.units.len() || !matches!(s.units[id].kind, 1 | BUILDER) || s.units[id].hp <= 0.0
        {
            return -2;
        }
        if matches!(kind, 4 | ICBM) && s.buildings.iter().any(|b| b.active && b.kind == kind) {
            return if kind == ICBM { -11 } else { -9 };
        }
        let c = cost(kind);
        if s.stock[0] + 0.001 < c[0]
            || s.stock[1] + 0.001 < c[1]
            || (kind == STATUE && s.stock[2] < STATUE_BRONZE)
        {
            return -3;
        }
        if !placement(s, kind, x, z, rotation, span) {
            return -4;
        }
        if s.buildings.iter().filter(|b| b.active).count() >= MAX_BUILDINGS {
            return -6;
        }
        if kind == 3 {
            return build_bridge(s, id, x, z, rotation, span);
        }
        let previous_gather = match s.units[id].job {
            job @ (Job::Gather(_) | Job::Produce(_, _)) => Some(job),
            _ => s.units[id].after_construction,
        };
        let old = s.blocked;
        let h = ground_size(kind);
        let mut future = old;
        block_site(&mut future, x, z, rotation, h);
        let mut exits = Vec::new();
        for unit in 0..s.units.len() {
            if site_contains(&s.units[unit], x, z, rotation, h) {
                let Some(path) = clearing_path(s, &future, unit, x, z, rotation, h) else {
                    return -8;
                };
                exits.push((unit, path));
            }
        }
        let clearing = !exits.is_empty();
        s.blocked = future;
        let builder_path = exits
            .iter()
            .find(|(unit, _)| *unit == id)
            .map(|(_, path)| path.clone())
            .or_else(|| work_sites::building(s, id, x, z, rotation, footprint_size(kind), false));
        let Some(path) = builder_path else {
            s.blocked = old;
            return -5;
        };
        if clearing {
            s.blocked = old;
        }
        s.stock[0] = (s.stock[0] - c[0]).max(0.0);
        s.stock[1] = (s.stock[1] - c[1]).max(0.0);
        if kind == STATUE {
            s.stock[2] -= STATUE_BRONZE;
        }
        let index = s
            .buildings
            .iter()
            .position(|b| !b.active)
            .unwrap_or(s.buildings.len());
        let building = Building {
            span: 0,
            production: Default::default(),
            rally: None,
            kind,
            x,
            z,
            progress: 0.0,
            hp: building_health(kind),
            queue: Vec::new(),
            training: 0.0,
            rotation: rotation.rem_euclid(std::f32::consts::TAU),
            active: true,
            starting: false,
            clearing,
        };
        if index == s.buildings.len() {
            s.buildings.push(building);
        } else {
            s.buildings[index] = building;
        }
        if clear_site(s, index) {
            rebuild_navigation(s);
        }
        // Move occupants out at normal speed. Their cargo is retained.
        for (unit, path) in exits {
            let u = &mut s.units[unit];
            remember_order(u, index);
            u.path = path;
            u.cursor = 0;
            u.job = Job::None;
            u.phase = 1;
        }
        // Re-route in-flight orders around the new foundation before assigning its builder.
        for u in &mut s.units {
            if airborne(u.kind) {
                continue;
            }
            if let Some(last) = u.path.last().copied() {
                if let Some(p) = route(&s.blocked, (u.x, u.z), (last.0, last.1)) {
                    u.path = p;
                    u.cursor = 0;
                } else {
                    u.path.clear();
                    u.job = Job::None;
                    u.phase = 0;
                }
            }
        }
        let u = &mut s.units[id];
        if matches!(u.job, Job::Gather(_) | Job::Produce(_, _)) {
            u.after_construction = Some(u.job);
        }
        u.interrupted = None;
        u.fighting = false;
        u.target = -1;
        u.grace = 3.0;
        u.path = path;
        u.cursor = 0;
        u.suppress_auto_repair = false;
        u.repair_post = None;
        u.job = Job::Build(index);
        u.phase = 5;
        u.after_construction = previous_gather;
        index as i32
    })
}
#[no_mangle]
pub extern "C" fn assign_build(id: u32, building: u32) -> u32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        let id = id as usize;
        let index = building as usize;
        if id >= s.units.len() || !matches!(s.units[id].kind, 1 | BUILDER) || s.units[id].hp <= 0.0
        {
            return 0;
        }
        let Some(b) = s.buildings.get(index) else {
            return 0;
        };
        if !b.active || b.progress >= 1.0 {
            return 0;
        }
        if b.clearing && site_contains(&s.units[id], b.x, b.z, b.rotation, ground_size(b.kind)) {
            let u = &mut s.units[id];
            if matches!(u.job, Job::Gather(_) | Job::Produce(_, _)) {
                u.after_construction = Some(u.job);
            }
            u.interrupted = None;
            u.fighting = false;
            u.target = -1;
            u.grace = 3.0;
            u.suppress_auto_repair = false;
            u.repair_post = None;
            u.job = Job::Build(index);
            u.phase = 5;
            return 1;
        }
        let Some(path) = access_path(s, id, b.x, b.z, half(b.kind) + 0.6) else {
            return 0;
        };
        let u = &mut s.units[id];
        if matches!(u.job, Job::Gather(_) | Job::Produce(_, _)) {
            u.after_construction = Some(u.job);
        }
        u.interrupted = None;
        u.fighting = false;
        u.target = -1;
        u.grace = 3.0;
        u.path = path;
        u.cursor = 0;
        u.suppress_auto_repair = false;
        u.repair_post = None;
        u.job = Job::Build(index);
        u.phase = 5;
        1
    })
}
#[no_mangle]
pub extern "C" fn stock(kind: u32) -> f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(0.0, |s| *s.stock.get(kind as usize).unwrap_or(&0.0))
    })
}
#[no_mangle]
pub extern "C" fn details_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.details.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn resources_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.resource_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn buildings_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.building_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn rotations_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.rotation_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn building_flags_ptr() -> *const u8 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.building_flags.as_ptr())
    })
}
// Scenario setup uses exactly the same structures, navigation and production as construction.
#[no_mangle]
pub extern "C" fn add_starting_building(
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    span: u32,
) -> i32 {
    let span = site_span(kind, span);
    insert_site(kind, x, z, rotation, 1.0, 1.0, false, span)
}

#[no_mangle]
pub extern "C" fn restore_building(
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    progress: f32,
    health: f32,
    span: u32,
) -> i32 {
    insert_site(
        kind,
        x,
        z,
        rotation,
        progress,
        health,
        true,
        site_span(kind, span),
    )
}

pub(crate) fn clear_restored_site(
    s: &mut Simulation,
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    span: u32,
) {
    let exit = ground_exit(kind, x, z, rotation);
    for r in &mut s.resources {
        let covered = if kind == 3 {
            bridge_inside(r.x, r.z, x, z, rotation, span, r.radius)
        } else {
            inside(
                r.x,
                r.z,
                x,
                z,
                rotation,
                footprint_size(kind).padded(0.6 + r.radius),
            )
        };
        if covered || tree_in_driveway(r, kind, exit, rotation) {
            r.remaining = 0.0;
            r.cleared = true;
        }
    }
}

fn insert_site(
    kind: u32,
    x: f32,
    z: f32,
    rotation: f32,
    progress: f32,
    health: f32,
    restored: bool,
    span: u32,
) -> i32 {
    if kind == 3 && !valid_span(span, x, z, rotation) {
        return -1;
    }
    let limit = if !restored {
        HALF_MAP - 8.
    } else if fortification(kind) {
        HALF_MAP - 4.
    } else {
        HALF_MAP - 5.
    };
    if kind > LAST_BUILDING
        || ![x, z, rotation].iter().all(|v| v.is_finite())
        || x.abs() > limit
        || z.abs() > limit
        || !(0.0..=1.0).contains(&progress)
        || !(0.0..=1.0).contains(&health)
        || health == 0.0
    {
        return -1;
    }
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return -1;
        };
        if (restored || kind == workplaces::MINE || kind >= CLINIC) && s.age < building_age(kind) {
            return -1;
        }
        if matches!(kind, 4 | ICBM) && s.buildings.iter().any(|b| b.active && b.kind == kind) {
            return -9;
        }
        if s.buildings.len() >= MAX_BUILDINGS {
            return -1;
        }
        // A saved foundation can occupy land cleared during the previous match.
        // Keep resource IDs intact, including deposits hidden beneath that site.
        if restored {
            clear_restored_site(s, kind, x, z, rotation, span);
        }
        let id = s.buildings.len();
        if kind == 4 && progress >= 1.0 {
            s.hall_completed = true;
        }
        s.buildings.push(Building {
            span,
            production: Default::default(),
            rally: None,
            kind,
            x,
            z,
            rotation,
            progress,
            hp: building_health(kind) * health,
            queue: Vec::new(),
            training: 0.0,
            active: true,
            starting: progress >= 1.0,
            clearing: false,
        });
        rebuild_navigation(s);
        id as i32
    })
}
#[no_mangle]
pub extern "C" fn demolish(building: u32) -> u32 {
    SIM.with(|store| {
        let mut borrow = store.borrow_mut();
        let Some(s) = borrow.as_mut() else {
            return 0;
        };
        let index = building as usize;
        if s.buildings
            .get(index)
            .is_some_and(|b| b.active && b.kind == 1 && b.progress >= 1.0)
            && s.buildings
                .iter()
                .filter(|b| b.active && b.kind == 1 && b.progress >= 1.0)
                .count()
                <= 1
        {
            return 2;
        }
        if let Some(b) = s.buildings.get(index) {
            if b.active
                && b.kind == 3
                && b.progress >= 1.0
                && s.units.iter().any(|u| {
                    u.on_ground() && bridge_inside(u.x, u.z, b.x, b.z, b.rotation, b.span, 0.8)
                })
            {
                return 3;
            }
            if b.active
                && b.kind == 3
                && b.progress >= 1.0
                && s.battle.enemies.iter().any(|e| {
                    e.hp > 0.0 && bridge_inside(e.x, e.z, b.x, b.z, b.rotation, b.span, 0.8)
                })
            {
                return 3;
            }
        }
        if s.research_hall == Some(index) {
            for (i, amount) in age_cost(s.age).iter().enumerate() {
                s.stock[i] += amount;
            }
            s.research_hall = None;
            s.research_time = 0.0;
        }
        let Some(b) = s.buildings.get_mut(index) else {
            return 0;
        };
        if !b.active {
            return 0;
        }
        for recruit in b.queue.drain(..) {
            for i in 0..STOCK_COUNT {
                s.stock[i] += recruit.paid[i];
            }
        }
        b.training = 0.0;
        b.active = false;
        s.freight.remove(index, &mut s.stock);
        workplaces::release(s, index);
        for u in &mut s.units {
            if u.interrupted.as_ref().is_some_and(
                |order| matches!(order.job,Job::Build(id)|Job::Repair(id) if id==index),
            ) {
                u.interrupted = None;
            }
            if matches!(u.job,Job::Build(id)|Job::Repair(id) if id==index) {
                u.job = Job::None;
                u.phase = 0;
                u.path.clear();
                u.cursor = 0;
            }
        }
        rebuild_navigation(s);
        towers::release_invalid(s);
        reroute_units(s);
        // Re-target all in-flight deliveries; never credit cargo at a removed depot.
        for id in 0..s.units.len() {
            if s.units[id].phase == 4 {
                s.units[id].path.clear();
                s.units[id].cursor = 0;
                if !return_load(s, id) {
                    s.units[id].job = Job::None;
                    s.units[id].phase = 0;
                }
            }
        }
        1
    })
}
#[no_mangle]
pub extern "C" fn resource_count() -> u32 {
    SIM.with(|s| s.borrow().as_ref().map_or(0, |s| s.resources.len() as u32))
}
#[no_mangle]
pub extern "C" fn building_count() -> u32 {
    SIM.with(|s| s.borrow().as_ref().map_or(0, |s| s.buildings.len() as u32))
}
#[no_mangle]
pub extern "C" fn growth_ptr() -> *const f32 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.growth_output.as_ptr())
    })
}
#[no_mangle]
pub extern "C" fn tree_cells_ptr() -> *const u8 {
    SIM.with(|s| {
        s.borrow().as_ref().map_or(std::ptr::null(), |s| {
            s.blocked.tree_only.as_ptr() as *const u8
        })
    })
}
#[no_mangle]
pub extern "C" fn navigation_ptr() -> *const u8 {
    SIM.with(|s| {
        s.borrow()
            .as_ref()
            .map_or(std::ptr::null(), |s| s.blocked.as_ptr() as *const u8)
    })
}

// Explicit prototype developer actions; validate all inputs at the simulation boundary.
const DEV_STOCK_LIMIT: f32 = 1_000_000.;

// Bulk grants include later goods without unlocking their production or use.
#[no_mangle]
pub extern "C" fn dev_grant_all() {
    SIM.with(|store| {
        if let Some(s) = store.borrow_mut().as_mut() {
            for amount in &mut s.stock {
                *amount = (*amount + 10_000.).min(DEV_STOCK_LIMIT).max(*amount);
            }
        }
    })
}
#[no_mangle]
pub extern "C" fn dev_grant(kind: u32, amount: f32) -> u32 {
    if kind as usize >= STOCK_COUNT || !amount.is_finite() || amount <= 0.0 || amount > 10000.0 {
        return 0;
    }
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else {
            return 0;
        };
        if (kind as usize >= POWDER && s.age < 4) || (kind as usize == COAL && s.age < 5) {
            return 0;
        }
        s.stock[kind as usize] = (s.stock[kind as usize] + amount).min(DEV_STOCK_LIMIT);
        1
    })
}
#[no_mangle]
pub extern "C" fn dev_spawn(kind: u32, x: f32, z: f32) -> i32 {
    if SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .is_some_and(|s| airfield::full(s, kind))
    }) {
        return -8;
    }
    if kind > LAST_UNIT || !x.is_finite() || !z.is_finite() {
        return -1;
    }
    if SIM.with(|store| {
        store
            .borrow()
            .as_ref()
            .is_some_and(|s| reserved_population(s) >= housing_capacity(s))
    }) {
        return -2;
    }
    let point = SIM.with(|store| {
        let b = store.borrow();
        let s = b.as_ref()?;
        if !academy::unit_unlocked(s, kind) {
            return None;
        }
        let queued: usize = s
            .buildings
            .iter()
            .filter(|b| b.active)
            .map(|b| b.queue.len())
            .sum();
        if living(s) + queued >= MAX_UNITS {
            return None;
        }
        let mut best = None;
        let mut distance = f32::INFINITY;
        for i in 0..CELLS {
            if !airborne(kind) && s.blocked[i] {
                continue;
            }
            let p = center(i);
            let d = (x - p.0).hypot(z - p.1);
            if d < distance
                && !s.units.iter().any(|u| {
                    u.hp > 0.
                        && !u.garrisoned
                        && airborne(kind) == airborne(u.kind)
                        && (u.x - p.0).hypot(u.z - p.1) < 1.6
                })
            {
                distance = d;
                best = Some(p);
            }
        }
        best
    });
    let Some(p) = point else {
        return -1;
    };
    spawn_kind(kind, p.0, p.1)
}

// Bridges are walkable terrain overlays, never solid building obstacles.
fn site_span(kind: u32, span: u32) -> u32 {
    if kind != 3 {
        0
    } else if span == 0 {
        12
    } else {
        span
    }
}
fn valid_span(span: u32, x: f32, z: f32, a: f32) -> bool {
    let (sn, cs) = a.sin_cos();
    let h = span as f32 * 0.5;
    (12..=44).contains(&span)
        && span % 2 == 0
        && x.abs() + cs.abs() * h + sn.abs() * 2.6 < BUILD_LIMIT
        && z.abs() + sn.abs() * h + cs.abs() * 2.6 < BUILD_LIMIT
}
pub(crate) fn bridge_inside(px: f32, pz: f32, x: f32, z: f32, a: f32, span: u32, pad: f32) -> bool {
    let dx = px - x;
    let dz = pz - z;
    let (sn, cs) = a.sin_cos();
    (dx * cs - dz * sn).abs() < span as f32 * 0.5 + pad && (dx * sn + dz * cs).abs() < 2.4 + pad
}
fn bridge_placement(s: &Simulation, x: f32, z: f32, a: f32, span: u32) -> bool {
    let h = span as f32 * 0.5;
    if s.fords
        .iter()
        .any(|&(_, row)| (row - z).abs() < 7. + h * a.sin().abs())
        || !valid_span(span, x, z, a)
        || s.resources
            .iter()
            .any(|r| deposit_overlaps(r, 3, x, z, a, span))
    {
        return false;
    }
    if s.terrain_bridges
        .iter()
        .any(|b| (b.x - x).hypot(b.z - z) < 12.0)
    {
        return false;
    }
    let (sn, cs) = a.sin_cos();
    if !s.terrain[cell(x, z)] {
        return false;
    }
    // Both full-width abutments must be on reachable, unobstructed land.
    for side in [-1.0, 1.0] {
        for lateral in [-2.0, 0.0, 2.0] {
            let px = x + side * h * cs + lateral * sn;
            let pz = z - side * h * sn + lateral * cs;
            if (!free(&s.blocked, px, pz) && !s.blocked.tree_only[cell(px, pz)])
                || s.terrain[cell(px, pz)]
            {
                return false;
            }
        }
    }
    for i in 0..CELLS {
        let p = center(i);
        if bridge_inside(p.0, p.1, x, z, a, span, 0.35)
            && s.blocked[i]
            && !s.blocked.tree_only[i]
            && !s.terrain[i]
        {
            return false;
        }
    }
    for b in &s.buildings {
        if !b.active {
            continue;
        }
        if producer(b.kind) {
            let p = building_exit(b.x, b.z, b.rotation);
            if bridge_inside(p.0, p.1, x, z, a, span, 1.4) {
                return false;
            }
        }
        let size = if b.kind == 3 {
            (b.span as f32 * 0.5 + 0.1, 2.6)
        } else {
            footprint_size(b.kind).padded(0.1).pair()
        };
        if rectangles_overlap(x, z, a, (h + 0.1, 2.6), b.x, b.z, b.rotation, size) {
            return false;
        }
    }
    true
}
fn build_bridge(s: &mut Simulation, id: usize, x: f32, z: f32, a: f32, span: u32) -> i32 {
    let Some(path) = work_sites::bank(s, id, x, z, a, span) else {
        return -5;
    };
    let index = s
        .buildings
        .iter()
        .position(|b| !b.active)
        .unwrap_or(s.buildings.len());
    let b = Building {
        span,
        production: Default::default(),
        rally: None,
        kind: 3,
        x,
        z,
        rotation: a.rem_euclid(std::f32::consts::TAU),
        progress: 0.0,
        hp: building_health(3),
        queue: Vec::new(),
        training: 0.0,
        active: true,
        starting: false,
        clearing: false,
    };
    if index == s.buildings.len() {
        s.buildings.push(b);
    } else {
        s.buildings[index] = b;
    }
    if clear_site(s, index) {
        rebuild_navigation(s);
    }
    s.stock[0] -= 80.0;
    s.stock[1] -= 30.0;
    let u = &mut s.units[id];
    u.interrupted = None;
    u.path = path;
    u.cursor = 0;
    u.suppress_auto_repair = false;
    if matches!(u.job, Job::Gather(_) | Job::Produce(_, _)) {
        u.after_construction = Some(u.job);
    }
    u.job = Job::Build(index);
    u.phase = 5;
    index as i32
}

pub(crate) fn resume_gathering(s: &mut Simulation, id: usize) -> bool {
    let node = match s.units[id].after_construction.take() {
        Some(Job::Produce(site, slot)) => return workplaces::resume(s, id, site, slot),
        Some(Job::Gather(node)) => node,
        _ => return false,
    };
    if node >= s.resources.len() {
        return false;
    }
    s.units[id].job = Job::Gather(node);
    if s.units[id].carry > 0.001 {
        return_load(s, id);
    } else {
        next_resource(s, id, node);
    }
    true
}
