//! A second landing gathers from finite nearby deposits or a well's actual
//! holding tank. A single manifest moves between beach, vessel and depot.
use super::*;
const PRICE: [f32; 2] = [120., 60.];
const OIL: usize = 6;
const RADIUS: f32 = 32.;
const RANGE: f32 = 148.;
#[derive(Clone, Default)]
pub(super) struct Convoy {
    pub(super) boat: Boat,
    pub(super) stop: Beach,
    pub(super) terminal: Point,
    paused: bool,
    manual: bool,
    returning: bool,
    handling: f32,
    wait: f32,
    kind: usize,
    load: f32,
    total: f32,
    rail: f32,
    trips: u32,
    status: u32,
}
fn well(b: &Building) -> bool {
    b.active
        && b.kind == WELL
        && b.progress >= 1.
        && b.hp >= building_health(WELL) * energy::LEAK_THRESHOLD
}
fn yield_at(b: Beach, r: &[Resource], sites: &[Building], age: u32) -> i32 {
    let mut value = 0;
    for res in r {
        if res.remaining > 0.
            && resource_unlocked(res.kind, age)
            && dist((res.x, res.z), b.land) < RADIUS
        {
            value += res.remaining.min(150.) as i32
        }
    }
    if age >= 5
        && sites
            .iter()
            .any(|site| well(site) && dist((site.x, site.z), b.land) < RADIUS)
    {
        value += 5000
    }
    value
}
fn landing(
    c: &Chart,
    g: &Navigation,
    base: Beach,
    choice: Option<Point>,
    origin: Point,
    resources: &[Resource],
    sites: &[Building],
    age: u32,
    occupied: Option<Point>,
) -> Option<(Beach, Point)> {
    let mut options = vec![];
    // Leave the transport a separate berth.
    let pier = c
        .beaches
        .iter()
        .filter(|b| {
            occupied.is_none_or(|p| dist(p, b.sea) > 4.)
                && b.region == base.region
                && dist(base.sea, b.sea) >= 5.
                && usable(g, **b)
        })
        .min_by_key(|b| (dist(base.sea, b.sea) * 10.) as i32)?
        .sea;
    for &b in &c.beaches {
        let d = dist(b.sea, pier);
        if b.region != base.region
            || (base.land.0.abs() > 14.
                && origin.0.abs() > 40.
                && b.land.0 * origin.0.signum() < 7.)
            || d < 20.
            || d > RANGE
            || !usable(g, b)
            || dist(b.land, origin) > RANGE
            || dist(b.land, origin) > dist(base.land, origin) + 58.
            || (base.land.0 - base.sea.0) * (b.land.0 - b.sea.0)
                + (base.land.1 - base.sea.1) * (b.land.1 - b.sea.1)
                < 0.
        {
            continue;
        }
        if choice.is_some_and(|p| dist(p, b.land) > 10.) {
            continue;
        }
        let value = yield_at(b, resources, sites, age);
        if value == 0 {
            continue;
        }
        let score = choice.map_or(value as f32 - d * 5., |p| -dist(p, b.land));
        options.push((score, b))
    }
    options.sort_by(|a, b| b.0.total_cmp(&a.0));
    options
        .into_iter()
        .find(|(_, b)| c.course(g, pier, b.sea).is_some())
        .map(|(_, b)| (b, pier))
}
pub(super) fn order(s: &mut Simulation, action: u32, p: Point) -> i32 {
    if s.age < 2 {
        return -12;
    }
    let origin = home(s);
    let f = &mut s.navy.fleets[0];
    let Some(base) = f.home else { return -1 };
    if matches!(action, 22 | 23) {
        let Some(c) = f.cargo.as_mut() else {
            return -19;
        };
        let destination = if action == 23 { c.terminal } else { p };
        if !c.boat.sail(&s.navy.chart, &s.blocked, destination) {
            return -9;
        }
        c.manual = action == 22;
        c.paused = true;
        c.returning = !c.manual;
        c.handling = 0.;
        c.wait = 0.;
        c.status = if c.manual { 8 } else { 3 };
        return 1;
    }
    if action == 14 {
        let Some(c) = f.cargo.as_mut() else {
            return -12;
        };
        if c.manual {
            // Keep the paid route and any goods taken aboard. A loaded
            // ship must unload at the home terminal before collecting more.
            let destination = if c.load > 0. { c.terminal } else { c.stop.sea };
            if !c.boat.sail(&s.navy.chart, &s.blocked, destination) {
                return -9;
            }
            c.manual = false;
            c.returning = c.load > 0.;
            c.status = if c.returning { 3 } else { 1 };
        }
        c.paused = !c.paused;
        return 1;
    }
    if let Some(c) = &f.cargo {
        if !c.idle() {
            return -14;
        }
    }
    let Some((stop, terminal)) = landing(
        &s.navy.chart,
        &s.blocked,
        base,
        (action == 13).then_some(p),
        origin,
        &s.resources,
        &s.buildings,
        s.age,
        f.escort.as_ref().map(|e| e.berth),
    ) else {
        return -13;
    };
    if f.cargo.is_none() && !charge(&mut s.stock, PRICE) {
        return -15;
    }
    let prev = f.cargo.take().unwrap_or_default();
    let mut boat = Boat::launch(base);
    boat.pos = terminal;
    if prev.boat.hp > 0. {
        boat.hp = prev.boat.hp
    }
    f.cargo = Some(Convoy {
        stop,
        terminal,
        boat,
        total: prev.total,
        rail: prev.rail,
        trips: prev.trips,
        ..Default::default()
    });
    1
}
struct Port<'a> {
    grid: &'a Navigation,
    chart: &'a Chart,
    resources: &'a mut [Resource],
    age: u32,
    sites: &'a mut [Building],
    energy: &'a mut energy::Grid,
    rail: &'a mut rail::Railway,
    stock: &'a mut [f32],
}
impl Convoy {
    pub(super) fn idle(&self) -> bool {
        self.paused && self.load == 0. && self.boat.path.is_empty() && self.status == 0
    }
    fn load(&mut self, port: &mut Port) -> bool {
        let near = |x, z| dist(self.stop.land, (x, z)) < RADIUS;
        let capacity: f32 = [0., 0., 20., 30., 40., 50., 60.][port.age as usize];
        if port.age >= 5 {
            let room =
                (energy::STORAGE_LIMIT - port.energy.oil - port.energy.in_transit).clamp(0., 36.);
            for b in port.sites.iter_mut().filter(|b| well(b) && near(b.x, b.z)) {
                let amount = b.production.oil_tank.min(room);
                if amount >= 3. {
                    b.production.oil_tank -= amount;
                    self.kind = OIL;
                    self.load = amount;
                    return false;
                }
            }
        }
        let Some(r) = port
            .resources
            .iter_mut()
            .filter(|r| r.remaining > 0. && resource_unlocked(r.kind, port.age) && near(r.x, r.z))
            .min_by_key(|r| (r.kind != 0, (dist((r.x, r.z), self.stop.land) * 10.) as i32))
        else {
            return false;
        };
        self.kind = r.kind;
        self.load = capacity.min(r.remaining);
        r.remaining -= self.load;
        if r.remaining < 0.001 {
            r.remaining = 0.;
            r.cleared = r.kind == 0;
            return true;
        }
        false
    }
    fn unload(&mut self, p: &mut Port) {
        if self.load <= 0. {
            return;
        }
        if self.kind == OIL {
            let amount = self
                .load
                .min((energy::STORAGE_LIMIT - p.energy.oil - p.energy.in_transit).max(0.));
            p.energy.oil += amount;
            self.total += amount;
            self.load -= amount;
            if self.load > 0.001 {
                self.status = 6;
                return;
            }
        } else {
            let mut staged = 0.;
            if self.kind == 0 && p.age >= 5 {
                staged = p.rail.stage_timber(p.sites, self.terminal, self.load);
            }
            self.rail += staged;
            p.stock[raw_stock(self.kind)] += self.load - staged;
            self.total += self.load;
        }
        self.load = 0.;
        self.trips += 1;
        self.returning = false;
        self.wait = 3.;
    }
    fn tick(&mut self, p: &mut Port, dt: f32) -> bool {
        if self.boat.hp <= 0. {
            return false;
        }
        let speed = 5.5 + p.age as f32;
        if self.manual {
            if !self.boat.path.is_empty() {
                let arrived = self.boat.advance(p.grid, speed, dt);
                if self.boat.path.is_empty() {
                    self.status = if arrived { 9 } else { 7 };
                }
            }
            return false;
        }
        let at_home = dist(self.terminal, self.boat.pos) < 0.2;
        if self.paused && at_home && self.load == 0. {
            self.status = 0;
            self.boat.path.clear();
            return false;
        }
        if !self.boat.path.is_empty() {
            self.status = if self.returning { 3 } else { 1 };
            if self.boat.advance(p.grid, speed, dt) {
                self.handling = 6.;
            }
            return false;
        }
        if self.wait > 0. {
            self.wait -= dt;
            return false;
        }
        if self.handling > 0. {
            self.status = if at_home { 4 } else { 2 };
            self.handling -= dt
                * if p.age >= 6 {
                    0.6 + p.energy.traction() * 0.9
                } else {
                    1.
                };
            return false;
        }
        if at_home && self.returning {
            self.unload(p);
            return false;
        }
        let mut changed = false;
        if !self.returning && dist(self.stop.sea, self.boat.pos) < 0.2 {
            changed = self.load(p);
            if self.load <= 0. && !self.paused {
                self.status = 5;
                self.wait = 6.;
                return changed;
            }
            self.returning = true;
        }
        let goal = if self.returning {
            self.terminal
        } else {
            self.stop.sea
        };
        if !self.boat.sail(p.chart, p.grid, goal) {
            self.status = 7;
            self.wait = 6.;
        }
        changed
    }
    pub(super) fn row(&self, side: usize, age: u32, out: &mut Vec<f32>, s: &Simulation) {
        let show = side == 0 || s.vision.visible(self.boat.pos.0, self.boat.pos.1);
        let port = side == 0 || s.vision.visible(self.stop.land.0, self.stop.land.1);
        if !show && !port {
            return;
        }
        let pos = if show { self.boat.pos } else { (0., 0.) };
        let b = if port { self.stop } else { Beach::default() };
        out.extend([
            (side + 4) as f32,
            age as f32,
            b.land.0,
            b.land.1,
            b.sea.0,
            b.sea.1,
            pos.0,
            pos.1,
            if show { self.boat.angle } else { 0. },
            if show { self.boat.hp } else { -1. },
            if show { self.load } else { 0. },
            if show { self.kind as f32 } else { 0. },
            if side == 0 { self.status as f32 } else { 0. },
            (show && !self.boat.path.is_empty()) as u8 as f32,
            if side == 0 { self.total } else { 0. },
            (side == 0 && self.paused) as u8 as f32,
            if show { self.trips as f32 } else { 0. },
            if side == 0 { self.rail } else { 0. },
            0.,
            b.region as f32,
        ]);
    }
}
pub(super) fn update(s: &mut Simulation, side: usize, dt: f32) {
    let f = &mut s.navy.fleets[side];
    let Some(base) = f.home else { return };
    if f.age < 2 {
        return;
    }
    let ai = side > 0;
    let t = &mut s.battle.town;
    let (sites, energy, rail, stock) = if ai {
        (
            &mut t.local.buildings,
            &mut t.energy,
            &mut t.local.trains,
            &mut t.stock,
        )
    } else {
        (&mut s.buildings, &mut s.energy, &mut s.rail, &mut s.stock)
    };
    if ai {
        f.trade_timer -= dt;
        if f.trade_timer <= 0. {
            f.trade_timer = 23.;
            if f.cargo.is_none() && stock[0] > 330. && stock[1] > 180. {
                if let Some((stop, terminal)) = landing(
                    &s.navy.chart,
                    &s.blocked,
                    base,
                    None,
                    t.origin,
                    &s.resources,
                    sites,
                    f.age,
                    f.escort.as_ref().map(|e| e.berth),
                ) {
                    if charge(stock, PRICE) {
                        let mut boat = Boat::launch(base);
                        boat.pos = terminal;
                        f.cargo = Some(Convoy {
                            boat,
                            stop,
                            terminal,
                            ..Default::default()
                        });
                    }
                }
            }
            if let Some(c) = &mut f.cargo {
                if c.status == 5 && yield_at(c.stop, &s.resources, sites, f.age) == 0 {
                    c.paused = true
                }
                if c.status == 0 {
                    if let Some((stop, _)) = landing(
                        &s.navy.chart,
                        &s.blocked,
                        base,
                        None,
                        t.origin,
                        &s.resources,
                        sites,
                        f.age,
                        f.escort.as_ref().map(|e| e.berth),
                    ) {
                        c.stop = stop;
                        c.paused = false;
                    }
                }
            }
        }
    }
    let Some(c) = &mut f.cargo else {
        energy.crane = false;
        for b in sites.iter_mut().filter(|b| b.kind == WELL) {
            b.production.harbor = false
        }
        return;
    };
    energy.crane = true;
    for b in sites.iter_mut().filter(|b| b.kind == WELL) {
        b.production.harbor = dist((b.x, b.z), c.stop.land) < RADIUS;
    }
    let changed = c.tick(
        &mut Port {
            grid: &s.blocked,
            chart: &s.navy.chart,
            resources: &mut s.resources,
            age: f.age,
            sites,
            energy,
            rail,
            stock,
        },
        dt,
    );
    if changed {
        rebuild_navigation(s);
        reroute_units(s)
    }
}
