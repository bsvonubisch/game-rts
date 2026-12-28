//! Water has its own connected grid. A beach pairs a safe hull center with a
//! walkable landing. Never send a land navigation request to a water tile.
use super::*;
#[path = "convoy.rs"]
mod cargo;
#[path = "fleet_combat.rs"]
mod engagement;
pub(super) fn resolve(source: &mut Simulation, other: &mut Simulation) {
    engagement::resolve(source, other)
}
type Point = (f32, f32);
fn dist(a: Point, b: Point) -> f32 {
    (a.0 - b.0).hypot(a.1 - b.1)
}
pub(super) const HOST: usize = 8192;
const DOCK: [f32; 2] = [100., 40.];
#[derive(Clone, Copy, Default)]
struct Beach {
    land: Point,
    sea: Point,
    region: usize,
}
#[derive(Default)]
struct Chart {
    cells: Vec<usize>,
    beaches: Vec<Beach>,
    points: Vec<f32>,
}
fn neighbors(i: usize) -> [usize; 4] {
    [i - 1, i + 1, i - GRID, i + GRID]
}
impl Chart {
    fn new(water: &[bool]) -> Self {
        let mut cells = vec![0; CELLS];
        for i in GRID + 1..CELLS - GRID - 1 {
            if i % GRID == 0 || i % GRID == GRID - 1 {
                continue;
            }
            if [i - GRID, i, i + GRID]
                .iter()
                .all(|&j| water[j - 1] && water[j] && water[j + 1])
            {
                cells[i] = usize::MAX;
            }
        }
        let mut id = 0;
        let mut beaches = vec![];
        let mut points = vec![];
        for i in 0..CELLS {
            if cells[i] != usize::MAX {
                continue;
            }
            id += 1;
            cells[i] = id;
            let mut open = vec![i];
            let mut cursor = 0;
            while cursor < open.len() {
                let k = open[cursor];
                cursor += 1;
                for j in neighbors(k) {
                    if cells[j] == usize::MAX {
                        cells[j] = id;
                        open.push(j);
                    }
                }
            }
            if open.len() < 16 {
                continue;
            }
            for k in open {
                let sea = center(k);
                for j in neighbors(k) {
                    if cells[j] != 0 {
                        continue;
                    }
                    let d = j as isize - k as isize;
                    let Some(l) = k.checked_add_signed(2 * d).filter(|&l| l < CELLS) else {
                        continue;
                    };
                    if water[l] || dist(sea, center(l)) > 4.1 {
                        continue;
                    }
                    // Step inland beyond the beach lip to give infantry room to form up.
                    let land = (
                        sea.0 + (center(l).0 - sea.0) * 1.5,
                        sea.1 + (center(l).1 - sea.1) * 1.5,
                    );
                    if land.0.abs() >= EDGE || land.1.abs() >= EDGE || water[cell(land.0, land.1)] {
                        continue;
                    }
                    beaches.push(Beach {
                        land,
                        sea,
                        region: id,
                    });
                    points.extend([land.0, land.1, sea.0, sea.1, id as f32]);
                }
            }
        }
        Self {
            cells,
            beaches,
            points,
        }
    }
    fn landing(&self, grid: &Navigation, goal: Point, region: usize, max: f32) -> Option<Beach> {
        let mut best = None;
        let mut limit = max;
        for b in &self.beaches {
            if region != 0 && b.region != region {
                continue;
            }
            let d = dist(b.land, goal);
            if d <= limit && usable(grid, *b) {
                limit = d;
                best = Some(*b)
            }
        }
        best
    }
    // The outermost water cells and shallows are visible but too narrow
    // for a hull. Snap those clicks a short distance into the same channel.
    fn sail_target(
        &self,
        water: &[bool],
        grid: &Navigation,
        region: usize,
        p: Point,
    ) -> Option<Point> {
        let i = cell(p.0, p.1);
        if !water[i] || !clear_water(grid, p) {
            return None;
        }
        if self.cells[i] == region {
            return Some(p);
        }
        if self.cells[i] != 0 {
            return None;
        }
        let mut closest = None;
        let mut limit = 4.5;
        let c = center(i);
        for dz in -2..=2 {
            for dx in -2..=2 {
                let next = cell(c.0 + 2. * dx as f32, c.1 + 2. * dz as f32);
                let q = center(next);
                let d = dist(q, p);
                if d < limit
                    && self.cells[next] == region
                    && clear_water(grid, q)
                    && (1..=4).all(|n| {
                        let t = n as f32 / 5.;
                        water[cell(p.0 + (q.0 - p.0) * t, p.1 + (q.1 - p.1) * t)]
                    })
                {
                    limit = d;
                    closest = Some(q)
                }
            }
        }
        closest
    }
    fn course(&self, grid: &Navigation, a: Point, b: Point) -> Option<Vec<Point>> {
        let start = cell(a.0, a.1);
        let end = cell(b.0, b.1);
        let region = *self.cells.get(start)?;
        if region == 0 || self.cells[end] != region {
            return None;
        }
        let mut parent = vec![usize::MAX; CELLS];
        let mut open = vec![start];
        parent[start] = start;
        let mut cursor = 0;
        while cursor < open.len() {
            let k = open[cursor];
            cursor += 1;
            if k == end {
                break;
            }
            for j in neighbors(k) {
                if parent[j] == usize::MAX
                    && self.cells[j] == region
                    && clear_water(grid, center(j))
                {
                    parent[j] = k;
                    open.push(j);
                }
            }
        }
        if parent[end] == usize::MAX {
            return None;
        }
        // Pull straight runs tight, checking the same hull clearance as the search.
        let mut path = vec![b];
        let mut i = end;
        while i != start {
            i = parent[i];
            path.push(center(i));
        }
        let mut pos = a;
        let mut out = vec![];

        while !path.is_empty() {
            let mut next = path.len() - 1;
            while next > 0 {
                let target = path[next - 1];
                let n = dist(pos, target).ceil().max(1.) as usize;
                if !(1..=n).all(|j| {
                    let f = j as f32 / n as f32;
                    let p = (
                        pos.0 + (target.0 - pos.0) * f,
                        pos.1 + (target.1 - pos.1) * f,
                    );
                    self.cells[cell(p.0, p.1)] == region && clear_water(grid, p)
                }) {
                    break;
                }
                next -= 1;
            }
            pos = path[next];
            out.push(pos);
            path.truncate(next);
        }
        out.reverse();
        Some(out)
    }
}
fn clear_water(grid: &Navigation, p: Point) -> bool {
    !grid.bridges().iter().any(|b| {
        let (dx, dz) = (p.0 - b.x, p.1 - b.z);
        (dx * b.cos - dz * b.sin).abs() < b.rail_end + 2.
            && (dz * b.cos + dx * b.sin).abs() < b.width * 0.5 + 2.5
    })
}
fn usable(grid: &Navigation, b: Beach) -> bool {
    free(grid, b.land.0, b.land.1) && clear_water(grid, b.sea) && clear_water(grid, b.land)
}
#[derive(Clone, Default)]
struct Boat {
    pos: Point,
    angle: f32,
    path: Vec<Point>,
    hp: f32,
}
impl Boat {
    fn launch(b: Beach) -> Self {
        Self {
            pos: b.sea,
            angle: (b.sea.0 - b.land.0).atan2(b.sea.1 - b.land.1),
            path: vec![],
            hp: 1.,
        }
    }
    fn sail(&mut self, chart: &Chart, grid: &Navigation, goal: Point) -> bool {
        if let Some(path) = chart.course(grid, self.pos, goal) {
            self.path = path;
            true
        } else {
            false
        }
    }
    fn advance(&mut self, grid: &Navigation, speed: f32, dt: f32) -> bool {
        let Some(&next) = self.path.last() else {
            return false;
        };
        let delta = dist(next, self.pos);
        let f = (speed * dt / delta.max(0.001)).min(1.);
        let x = next.0 - self.pos.0;
        let z = next.1 - self.pos.1;
        let p = (self.pos.0 + x * f, self.pos.1 + z * f);
        if !clear_water(grid, p) && clear_water(grid, self.pos) {
            self.path.clear();
            return false;
        }
        if delta > 0.01 {
            self.angle = x.atan2(z)
        }
        self.pos = p;
        if delta <= speed * dt {
            self.pos = next;
            self.path.pop();
        }
        self.path.is_empty()
    }
}
#[derive(Clone, Default)]
struct Fleet {
    cargo: Option<cargo::Convoy>,
    escort: Option<engagement::Escort>,
    replacements: f32,
    aggro: f32,
    deck_reload: f32,
    wrecks: [(f32, Point); 3],
    trade_timer: f32,
    home: Option<Beach>,
    boat: Boat,
    beach: Option<Beach>,
    target: Option<Beach>,
    boarding: Vec<usize>,
    seats: Vec<usize>,
    delay: f32,
    auto: bool,
    repeat: bool,
    voyages: usize,
    objective: usize,
    age: u32,
}
#[derive(Default)]
pub(crate) struct Navy {
    chart: Chart,
    fleets: [Fleet; 4],
    volley: f32,
    pending: Vec<(usize, f32)>,
    pub(super) report: Vec<f32>,
}
pub(super) fn has_port(s: &Simulation, index: usize) -> bool {
    s.navy.fleets[index + 1].home.is_some()
}
fn capacity(age: u32) -> usize {
    [0, 4, 6, 8, 8, 10, 12][age.min(6) as usize]
}
fn space(kind: u32, age: u32) -> usize {
    if airborne(kind) || kind == CART || kind == TRACTOR {
        return 99;
    }
    if matches!(
        kind,
        0 | 1 | 3 | SPEAR | RPG | HEALER | ENGINEER | RESEARCHER
    ) {
        1
    } else if kind == 2 && age >= 3 {
        4
    } else if age >= 6 {
        6
    } else {
        99
    }
}
fn territory(p: Point, origin: Point) -> bool {
    dist(p, origin) < 130.
}
fn charge(stock: &mut [f32], cost: [f32; 2]) -> bool {
    if stock[0] < cost[0] || stock[1] < cost[1] {
        return false;
    }
    stock[0] -= cost[0];
    stock[1] -= cost[1];
    true
}
impl Fleet {
    fn found(&mut self, b: Beach, age: u32) {
        self.age = age;
        self.home = Some(b);
        self.boat = Boat::launch(b);
        self.beach = Some(b);
    }
    fn go(&mut self, c: &Chart, g: &Navigation, b: Beach) -> bool {
        if !self.boat.sail(c, g, b.sea) {
            return false;
        }
        self.target = Some(b);
        true
    }
    fn load(&self, s: &Simulation) -> usize {
        self.boarding
            .iter()
            .chain(&self.seats)
            .filter_map(|&id| s.units.get(id))
            .map(|u| space(u.kind, s.age))
            .sum()
    }
    fn row(&self, side: usize, out: &mut Vec<f32>, s: &Simulation) {
        let Some(b) = self.home else { return };
        let visible = |p: Point| side == 0 || s.vision.visible(p.0, p.1);
        let port = visible(b.land);
        let ship = visible(self.boat.pos);
        if !port && !ship {
            return;
        }
        let pos = if ship { self.boat.pos } else { (0., 0.) };
        let location = if port { b } else { Beach::default() };
        let passengers = if side == 0 {
            self.load(s)
        } else {
            self.seats.len()
        };
        let dest = if side == 0 {
            self.target.unwrap_or_default().land
        } else {
            (0., 0.)
        };
        out.extend([
            side as f32,
            self.age as f32,
            location.land.0,
            location.land.1,
            location.sea.0,
            location.sea.1,
            pos.0,
            pos.1,
            if ship { self.boat.angle } else { 0. },
            if ship { self.boat.hp } else { -1. },
            if ship { passengers as f32 } else { 0. },
            capacity(self.age) as f32,
            if side == 0 {
                self.boarding.len() as f32
            } else {
                0.
            },
            (ship && !self.boat.path.is_empty()) as u8 as f32,
            (ship && self.beach.is_some()) as u8 as f32,
            (side == 0 && self.repeat) as u8 as f32,
            if side == 0 || ship {
                self.voyages as f32
            } else {
                0.
            },
            dest.0,
            dest.1,
            location.region as f32,
        ]);
    }
}
fn chart(s: &mut Simulation) {
    if s.navy.chart.cells.is_empty() {
        s.navy.chart = Chart::new(&s.water)
    }
}
#[no_mangle]
pub extern "C" fn shore_count() -> usize {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let s = b.as_mut().unwrap();
        chart(s);
        s.navy.chart.points.len()
    })
}
#[no_mangle]
pub extern "C" fn shore_ptr() -> *const f32 {
    SIM.with(|store| store.borrow().as_ref().unwrap().navy.chart.points.as_ptr())
}
#[no_mangle]
pub extern "C" fn navy_count() -> usize {
    SIM.with(|store| store.borrow().as_ref().unwrap().navy.report.len())
}
#[no_mangle]
pub extern "C" fn navy_ptr() -> *const f32 {
    SIM.with(|store| store.borrow().as_ref().unwrap().navy.report.as_ptr())
}
pub(crate) fn snapshot(s: &mut Simulation) {
    let mut report = std::mem::take(&mut s.navy.report);
    report.clear();
    if let Some(b) = s.navy.fleets[0].home {
        let p = s.navy.fleets[0].boat.pos;
        s.vision.reveal(b.land.0, b.land.1, 20.);
        if s.navy.fleets[0].boat.hp > 0. {
            s.vision.reveal(p.0, p.1, 22.);
        }
    }
    if let Some(c) = &s.navy.fleets[0].cargo {
        s.vision.reveal(c.stop.land.0, c.stop.land.1, 18.);
        if c.boat.hp > 0. {
            s.vision.reveal(c.boat.pos.0, c.boat.pos.1, 16.)
        }
    }
    engagement::reveal(s);
    for (i, f) in s.navy.fleets.iter().enumerate() {
        f.row(i, &mut report, s)
    }
    for (i, f) in s.navy.fleets.iter().enumerate() {
        if let Some(c) = &f.cargo {
            c.row(i, f.age, &mut report, s)
        }
    }
    engagement::snapshot(s, &mut report);
    s.navy.report = report;
}
pub(super) fn project(view: &mut Simulation, own: &Simulation) {
    view.navy.fleets[1].clone_from(&own.navy.fleets[0]);
}
fn home(s: &Simulation) -> Point {
    s.buildings
        .iter()
        .find(|b| b.active && b.kind == 1)
        .map(|b| (b.x, b.z))
        .unwrap_or_default()
}
fn default_dock(
    chart: &Chart,
    grid: &Navigation,
    origin: Point,
    sites: &[Building],
) -> Option<Beach> {
    let sources: Vec<_> = sites
        .iter()
        .filter(|b| {
            b.active
                && b.kind == DEPOT
                && b.progress >= 1.
                && !sites.iter().any(|a| {
                    a.active
                        && matches!(a.kind, 1 | WAREHOUSE)
                        && dist((a.x, a.z), (b.x, b.z)) <= 18.
                })
        })
        .map(|b| (b.x, b.z))
        .collect();
    chart
        .beaches
        .iter()
        .filter(|b| territory(b.land, origin) && usable(grid, **b))
        .min_by_key(|b| {
            let terminal = sources
                .iter()
                .map(|&site| dist(site, b.land))
                .fold(50., f32::min);
            ((dist(b.land, origin) + dist(b.land, (0., 0.)) * 0.38 + terminal * 18.) * 10.) as i32
        })
        .copied()
}
fn embark(s: &mut Simulation, id: usize) -> i32 {
    let f = &s.navy.fleets[0];
    let Some(b) = f.beach else { return -5 };
    if !f.boat.path.is_empty() || f.boat.hp <= 0. {
        return -5;
    }
    let Some(u) = s.units.get(id) else { return -6 };
    if u.garrisoned
        || u.hp <= 0.
        || u.carrier.is_some()
        || u.garrison.is_some()
        || f.boarding.contains(&id)
        || s.units.iter().any(|v| v.carrier == Some(id))
        || space(u.kind, s.age) > capacity(s.age)
    {
        return -6;
    }
    if f.load(s) + space(u.kind, s.age) > capacity(s.age) {
        return -7;
    }
    let Some(path) = route(&s.blocked, (u.x, u.z), b.land) else {
        return -8;
    };
    let u = &mut s.units[id];
    transport::reset(u);
    u.path = path;
    u.phase = 1;
    u.grace = 45.;
    u.move_order = Some(Default::default());
    s.navy.fleets[0].boarding.push(id);
    1
}
#[no_mangle]
pub extern "C" fn navy_order(action: u32, id: usize, x: f32, z: f32) -> i32 {
    SIM.with(|store| {
        let mut b = store.borrow_mut();
        let Some(s) = b.as_mut() else { return -1 };
        if s.age < 1 {
            return -1;
        }
        let sailing = matches!(action, 6 | 16 | 17 | 22);
        if !x.is_finite() || !z.is_finite() || x.abs() > HALF_MAP || z.abs() > HALF_MAP {
            return if sailing { -9 } else { -1 };
        }
        chart(s);
        let goal = if sailing {
            let Some(base) = s.navy.fleets[0].home else {
                return -1;
            };
            let Some(p) = s
                .navy
                .chart
                .sail_target(&s.water, &s.blocked, base.region, (x, z))
            else {
                return -9;
            };
            p
        } else {
            (x, z)
        };
        if matches!(action, 10 | 13 | 14 | 22 | 23) {
            return cargo::order(s, action, goal);
        }
        if action >= 15 {
            return engagement::order(s, action, goal);
        }
        if action == 2 {
            return embark(s, id);
        }
        let origin = home(s);
        let c = &s.navy.chart;
        let f = &mut s.navy.fleets[0];
        let g = &s.blocked;
        if action == 0 || action == 1 {
            if f.home.is_some() {
                return -2;
            }
            let Some(dock) = (if action == 0 {
                default_dock(c, g, origin, &s.buildings)
            } else {
                c.landing(g, (x, z), 0, 9.)
            }) else {
                return -3;
            };
            if !territory(dock.land, origin)
                || s.navy
                    .fleets
                    .iter()
                    .skip(1)
                    .filter_map(|other| other.home)
                    .any(|b| dist(b.land, dock.land) < 10.)
            {
                return -3;
            }
            if !charge(&mut s.stock, DOCK) {
                return -4;
            }
            s.navy.fleets[0].found(dock, s.age);
            return 1;
        }
        let Some(base) = f.home else { return -1 };
        if action == 8 {
            if !f.seats.is_empty() || !f.boarding.is_empty() {
                return -11;
            }
            if f.cargo.as_ref().is_some_and(|c| !c.idle()) {
                return -14;
            }
            *f = Fleet::default();
            s.energy.crane = false;
            for b in s.buildings.iter_mut().filter(|b| b.kind == WELL) {
                b.production.harbor = false;
            }
            return 1;
        }
        if f.boat.hp <= 0. {
            return -1;
        }
        match action {
            3 | 4 | 5 => {
                let Some(landing) = (match action {
                    4 => Some(base),
                    5 => f.beach,
                    _ => c.landing(g, (x, z), base.region, 12.),
                }) else {
                    return -3;
                };
                if !usable(g, landing) || !f.go(c, g, landing) {
                    return -9;
                }
                f.auto = action != 4;
                1
            }
            6 => {
                if !f.boarding.is_empty() {
                    return -10;
                }
                if !f.boat.sail(c, g, goal) {
                    return -9;
                }
                f.target = None;
                f.auto = false;
                f.repeat = false;
                1
            }
            7 => {
                for i in f.boarding.drain(..) {
                    if let Some(u) = s.units.get_mut(i) {
                        if !u.garrisoned {
                            transport::reset(u);
                        }
                    }
                }
                f.boat.path.clear();
                f.target = None;
                f.auto = false;
                f.repeat = false;
                1
            }
            9 => {
                f.repeat = !f.repeat;
                1
            }
            _ => -1,
        }
    })
}
fn exit(g: &Navigation, b: Beach, occupied: &[Point]) -> Option<Point> {
    let p = b.land;
    for radius in [0., 2.2, 4.4, 6.6] {
        for i in 0..16 {
            let a = (i * 5) as f32 * std::f32::consts::PI / 8.;
            let q = (p.0 + a.sin() * radius, p.1 + a.cos() * radius);
            if free(g, q.0, q.1)
                && clear_segment(g, p, q)
                && !occupied.iter().any(|&other| dist(q, other) < 1.65)
            {
                return Some(q);
            }
        }
    }
    None
}
fn crowd(s: &Simulation) -> Vec<Point> {
    s.units
        .iter()
        .filter(|u| u.hp > 0. && !u.garrisoned && !airborne(u.kind))
        .map(|u| (u.x, u.z))
        .chain(
            s.battle
                .enemies
                .iter()
                .filter(|e| e.present() && !e.airborne() && !matches!(e.task, Task::Passenger(_)))
                .map(|e| (e.x, e.z)),
        )
        .collect()
}
fn travel(f: &mut Fleet, grid: &Navigation, dt: f32) -> bool {
    if f.boat.path.is_empty() || !f.boarding.is_empty() {
        return false;
    }
    f.beach = None;
    if f.boat.advance(grid, 7. + f.age as f32 * 0.9, dt) {
        f.beach = f.target.take();
        if let Some(b) = f.beach {
            f.boat.angle = (b.land.0 - b.sea.0).atan2(b.land.1 - b.sea.1)
        }
        return f.beach.is_some();
    }
    false
}
pub(crate) fn advance(s: &mut Simulation, dt: f32) {
    let mut f = std::mem::take(&mut s.navy.fleets[0]);
    if let Some(base) = f.home {
        f.age = s.age;
        if let Some(b) = f.beach {
            f.boarding.retain(|&id| {
                let u = &mut s.units[id];
                if u.hp <= 0.
                    || u.garrisoned
                    || !matches!(u.job, Job::None)
                    || u.carrier.is_some()
                    || u.garrison.is_some()
                {
                    return false;
                }
                if dist((u.x, u.z), b.land) < 3.2 && clear_segment(&s.blocked, (u.x, u.z), b.land) {
                    transport::reset(u);
                    u.garrisoned = true;
                    u.hidden = true;
                    u.phase = 10;
                    f.seats.push(id);
                    return false;
                }
                u.path
                    .last()
                    .is_some_and(|p| dist((p.0, p.1), b.land) < 3.5)
            });
        }
        travel(&mut f, &s.blocked, dt);
        f.seats.retain(|&id| s.units[id].at_sea());
        for &i in &f.seats {
            (s.units[i].x, s.units[i].z) = f.boat.pos;
        }
        if f.auto && f.boat.path.is_empty() {
            if let Some(b) = f.beach {
                f.auto = false;
                let mut occupied = crowd(s);
                let start = f.seats.len();
                f.seats.retain(|&i| {
                    let Some(p) = exit(&s.blocked, b, &occupied) else {
                        return true;
                    };
                    let u = &mut s.units[i];
                    transport::reset(u);
                    u.hidden = false;
                    (u.x, u.z) = p;
                    u.angle = f.boat.angle;
                    occupied.push(p);
                    false
                });
                if start > f.seats.len() {
                    f.voyages += 1
                }
                if f.repeat && f.seats.is_empty() && b.sea != base.sea {
                    f.go(&s.navy.chart, &s.blocked, base);
                }
            }
        }
    }
    s.navy.fleets[0] = f;
    cargo::update(s, 0, dt);
    engagement::advance(s, dt);
}
pub(super) fn rival(s: &mut Simulation, g: &Navigation, dt: f32) {
    let side = s.battle.active + 1;
    let town = &s.battle.town;
    let Some(h) = town.home else { return };
    // Only island scenarios with a prepared water chart support naval orders.
    if s.navy.chart.beaches.is_empty() || town.age < 1 || town.defeated {
        return;
    }
    let origin = (s.battle.enemies[h].x, s.battle.enemies[h].z);
    let age = town.age;
    if s.navy.fleets[side].home.is_none() {
        s.navy.fleets[side].delay -= dt;
        if s.navy.fleets[side].delay > 0. {
            return;
        }
        s.navy.fleets[side].delay = 11.;
        if town.stock[0] < DOCK[0] + 210. || town.stock[1] < DOCK[1] + 125. {
            return;
        }
        if let Some(b) = default_dock(&s.navy.chart, g, origin, &s.battle.town.local.buildings) {
            if charge(&mut s.battle.town.stock, DOCK) {
                s.navy.fleets[side].found(b, age);
            }
        }
        return;
    }
    let mut f = std::mem::take(&mut s.navy.fleets[side]);
    f.age = age;
    let base = f.home.unwrap();
    engagement::equip(s, &mut f, dt);
    if f.boat.hp <= 0. {
        s.navy.fleets[side] = f;
        cargo::update(s, side, dt);
        return;
    }
    let host = HOST + side;
    f.delay -= dt;
    if !s.battle.enabled {
        for i in f.boarding.drain(..) {
            let e = &mut s.battle.enemies[i];
            if e.task == Task::Boarding(host) {
                e.assign(Task::Returning)
            }
        }
        if f.beach.map(|b| b.sea) != Some(base.sea)
            && f.target.map(|b| b.sea) != Some(base.sea)
            && f.delay <= 0.
        {
            f.go(&s.navy.chart, g, base);
            f.delay = 8.;
        }
    } else if f.delay <= 0. && f.boat.path.is_empty() && f.seats.is_empty() && f.boarding.is_empty()
    {
        f.delay = 2.;
        if f.beach.map(|b| b.sea) != Some(base.sea) {
            f.go(&s.navy.chart, g, base);
        } else {
            let objective = factions::opponent_for(s, f.voyages as u32);
            let goal = if objective == 0 {
                home(s)
            } else {
                s.battle.realm(objective - 1).origin
            };
            let offset = if f.voyages % 2 == 0 { 16. } else { -16. };
            if let Some(target) = s
                .navy
                .chart
                .landing(g, (goal.0, goal.1 + offset), base.region, 150.)
                .filter(|b| dist(b.land, base.land) > 18.)
            {
                if f.go(&s.navy.chart, g, target) {
                    f.objective = objective;
                    for (i, e) in s.battle.enemies.iter_mut().enumerate() {
                        if e.hp <= 0.
                            || e.owner + 1 != side
                            || e.task != Task::Raid
                            || !matches!(e.kind, 0 | 3 | 2)
                            || dist(origin, (e.x, e.z)) > 65.
                            || space(settlement::roster(e.kind, age), age) != 1
                        {
                            continue;
                        }
                        if let Some(path) = route(g, (e.x, e.z), base.land) {
                            e.assign(Task::Boarding(host));
                            e.path = path;
                            f.boarding.push(i);
                            if f.boarding.len() >= capacity(age).min(2 + age as usize) {
                                break;
                            }
                        }
                    }
                    if f.boarding.is_empty() {
                        f.boat.path.clear();
                        f.target = None;
                    } else {
                        f.delay = 40.;
                    }
                }
            }
        }
    }
    f.boarding.retain(|&i| {
        let e = &mut s.battle.enemies[i];
        if e.hp <= 0. || e.task != Task::Boarding(host) {
            return false;
        }
        move_raider(e, g, dt, age);
        if dist((e.x, e.z), base.land) < 3.4 {
            e.assign(Task::Passenger(host));
            e.hidden = true;
            f.seats.push(i);
            return false;
        }
        if e.path.is_empty() || f.delay <= 0. {
            e.assign(Task::Forming);
            return false;
        }
        true
    });
    let arrived = travel(&mut f, g, dt);
    f.seats.retain(|&i| {
        let e = &mut s.battle.enemies[i];
        if e.hp <= 0. || e.task != Task::Passenger(host) {
            return false;
        }
        (e.x, e.z) = f.boat.pos;
        true
    });
    if let Some(b) = f
        .beach
        .filter(|_| !f.seats.is_empty() && (arrived || f.boat.path.is_empty() && f.delay <= 0.))
    {
        let mut occupied = crowd(s);
        let n = f.seats.len();
        f.seats.retain(|&i| {
            let Some(p) = exit(g, b, &occupied) else {
                return true;
            };
            let e = &mut s.battle.enemies[i];
            e.hidden = false;
            (e.x, e.z) = p;
            occupied.push(p);
            e.objective = f.objective;
            e.assign(if s.battle.enabled && base.sea != b.sea {
                Task::Raid
            } else {
                Task::Returning
            });
            false
        });
        if n > f.seats.len() && base.sea != b.sea {
            f.voyages += 1;
            if s.vision.visible(b.land.0, b.land.1) && f.objective == 0 {
                alert(s, b.land.0, b.land.1)
            }
        }
        f.delay = if f.seats.is_empty() { 32. } else { 3. };
        if f.seats.is_empty() && base.sea != b.sea {
            f.go(&s.navy.chart, g, base);
        }
    }
    s.navy.fleets[side] = f;
    cargo::update(s, side, dt);
}
