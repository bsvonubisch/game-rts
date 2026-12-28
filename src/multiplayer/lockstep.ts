// Both workers run exactly the same fixed turns, including idle turns.
// Data channels are reliable and ordered. Never skip a missing turn or
// let a connection backlog grow without bound.
export const STEP_MS = 1000 / 30;
const MAX_LEAD = 8;
const HASH_INTERVAL = 90;
const LIMIT = 56_000;
const verbs = new Set(
  "navy board unload dropoff garrison ungarrison attack nearestTask repair launch setRally clearRally train cancelTraining advanceAge demolish relocate move support selectResearch mineUpgrade trade shipping gridPolicy assignWorkplace returnAircraft stop gather build assignBuild".split(
    " ",
  ),
);
const needsIds = new Set(
  "board garrison attack nearestTask repair support returnAircraft stop gather build assignBuild".split(
    " ",
  ),
);
type Order = Record<string, any>;
const id = (v: unknown) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 512;
const number = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 4294967295;
const point = (p: Order) =>
  p && number(p.x) && number(p.z) && Math.abs(p.x) < 512 && Math.abs(p.z) < 512;
function valid(m: Order) {
  if (!m || !verbs.has(m.type)) return false;
  if (needsIds.has(m.type) && !Array.isArray(m.ids)) return false;
  if (
    m.type === "navy" &&
    (!id(m.action) ||
      m.action > 23 ||
      m.action === 11 ||
      m.action === 12 ||
      !point(m) ||
      !Array.isArray(m.ids))
  )
    return false;
  if (m.type === "move" && !Array.isArray(m.orders)) return false;
  // Validate required arguments before WebAssembly can coerce missing
  // numbers to zero and accidentally issue an order to unit or site zero.
  if (
    [
      "relocate",
      "garrison",
      "ungarrison",
      "repair",
      "launch",
      "cancelTraining",
      "advanceAge",
      "demolish",
      "selectResearch",
      "mineUpgrade",
      "trade",
      "shipping",
      "assignWorkplace",
      "assignBuild",
    ].includes(m.type) &&
    !id(m.building)
  )
    return false;
  if (
    ["train", "setRally", "clearRally"].includes(m.type) &&
    !id(m.building) &&
    !Array.isArray(m.buildings)
  )
    return false;
  if (["board", "unload", "dropoff"].includes(m.type) && !id(m.car))
    return false;
  if (
    m.type === "shipping" &&
    (![0, 1, 2].includes(m.mode) ||
      ![m.from, m.to].every((v) => id(v) && v < 8) ||
      m.from === m.to ||
      !Number.isInteger(m.reserve) ||
      m.reserve < 0 ||
      m.reserve > 999999)
  )
    return false;
  if (m.type === "gridPolicy" && ![0, 1, 2, 3, 4].includes(m.mode))
    return false;
  if (m.type === "train" && !id(m.kind)) return false;
  if (m.type === "nearestTask" && !id(m.task)) return false;
  if (
    m.type === "attack" &&
    !(Number.isInteger(m.enemy) && m.enemy >= 0 && m.enemy < 1024)
  )
    return false;
  if (m.type === "gather" && !(Number.isInteger(m.node) && m.node >= 0))
    return false;
  if (
    ["dropoff", "setRally", "relocate", "launch"].includes(m.type) &&
    !point(m)
  )
    return false;
  if (m.type === "build" && !m.line && (!point(m) || !id(m.kind))) return false;
  for (const [k, v] of Object.entries(m)) {
    if (k === "type" || v == null) continue;
    if (k === "orders" || k === "line") {
      if (
        !Array.isArray(v) ||
        v.length > (k === "line" ? 256 : 512) ||
        !v.every(
          (p) =>
            point(p) &&
            (k === "orders"
              ? id(p.id)
              : id(p.kind) &&
                number(p.rotation) &&
                (p.replace == null || number(p.replace))),
        )
      )
        return false;
    } else if (k === "ids" || k === "buildings") {
      if (!Array.isArray(v) || v.length > 512 || !v.every(id)) return false;
    } else if (typeof v !== "boolean" && !number(v)) return false;
  }
  return true;
}

type Hooks = {
  send: (packet: string) => void;
  run: (seat: number, order: Order) => void;
  step: (tick: number) => number;
  hash: () => number;
  finish: (message: string) => void;
};

export class Lockstep {
  private sent = 0;
  private received = 0;
  private checkpoint = 0;
  private local = new Map<number, Order[]>();
  private remote = new Map<number, Order[]>();
  private outgoing: Order[] = [];
  private hashes = new Map<number, number>();
  private next = 0;
  private lead = 1;
  private lastProgress = 0;
  private lastStall = 0;
  private waitingSince = 0;
  private began = false;
  ended = false;
  tick = 0;
  constructor(
    readonly seat: number,
    private hooks: Hooks,
  ) {}

  order(command: Order) {
    if (this.ended || this.outgoing.length >= 64) return;
    // Canonicalize local input through the same encoding as the receiver.
    const wire = JSON.stringify(command);
    if (wire.length >= LIMIT) return;
    const clean = JSON.parse(wire);
    if (valid(clean)) this.outgoing.push(clean);
  }
  private stop(message: string) {
    if (!this.ended) this.hooks.finish(message);
    this.ended = true;
  }
  private check(tick: number, hash: number) {
    const saved = this.hashes.get(tick);
    if (saved === undefined) this.hashes.set(tick, hash);
    else if (saved !== hash)
      this.stop("The game states differ. Match stopped to protect both towns.");
    else this.hashes.delete(tick);
  }
  receive(packet: string, now: number) {
    if (this.ended) return;
    if (typeof packet !== "string" || packet.length > LIMIT + 100)
      return this.stop("Invalid match packet.");
    let frame;
    try {
      frame = JSON.parse(packet);
    } catch {
      return this.stop("Unreadable match packet.");
    }
    if (!Array.isArray(frame)) return this.stop("Invalid match packet.");
    const [seq, orders] = frame;
    if (seq === 0) {
      const t = orders;
      if (
        t !== this.checkpoint ||
        t > this.received ||
        this.received - t > MAX_LEAD ||
        !Number.isInteger(frame[2])
      )
        return this.stop("Invalid match checkpoint.");
      this.checkpoint += HASH_INTERVAL;
      this.check(t, frame[2]);
      return;
    }
    if (
      seq > this.checkpoint + MAX_LEAD ||
      this.checkpoint === 0 ||
      seq !== this.received + 1 ||
      seq > this.tick + MAX_LEAD * 2 + 2 ||
      !Array.isArray(orders) ||
      orders.length > 16 ||
      !orders.every(valid)
    )
      return this.stop("Opponent sent an invalid turn.");
    this.received = seq;
    this.remote.set(seq, orders);
    if (!this.began) {
      this.began = true;
      this.next = now;
      this.lastProgress = now;
      this.lastStall = now;
    }
  }

  private fill() {
    while (this.sent < this.tick + this.lead) {
      const orders: Order[] = [];
      let size = 0;
      while (orders.length < 16 && this.outgoing.length) {
        const n = JSON.stringify(this.outgoing[0]).length + 1;
        if (size + n > LIMIT) break;
        size += n;
        orders.push(this.outgoing.shift()!);
      }
      this.local.set(++this.sent, orders);
      this.hooks.send(JSON.stringify([this.sent, orders]));
    }
  }
  start() {
    const hash = this.hooks.hash();
    this.check(0, hash);
    this.hooks.send(JSON.stringify([0, 0, hash]));
    this.fill();
  }
  advance(now: number) {
    if (this.ended || !this.began) return 0;
    let count = 0;
    while (count < 3 && now >= this.next && !this.ended) {
      const turn = this.tick + 1;
      if (!this.remote.has(turn)) {
        this.waitingSince ||= now;
        if (now - this.lastProgress > 15000)
          this.stop("Connection lost. The match has ended.");
        if (
          now - this.waitingSince > 10 &&
          now - this.lastStall > 300 &&
          this.lead < MAX_LEAD
        ) {
          this.lead++;
          this.lastStall = now;
          this.fill();
        }
        // Catch up brief jitter without fast-forwarding after a long suspension.
        this.next = Math.max(this.next, now - STEP_MS * 2);
        break;
      }
      this.waitingSince = 0;
      this.lastProgress = now;
      const mine = this.local.get(turn)!;
      const theirs = this.remote.get(turn)!;
      for (const side of [0, 1])
        for (const command of side === this.seat ? mine : theirs)
          this.hooks.run(side, command);
      this.tick = turn;
      const losses = this.hooks.step(turn);
      this.local.delete(turn);
      this.remote.delete(turn);
      count++;
      if (this.tick % HASH_INTERVAL === 0) {
        const hash = this.hooks.hash();
        this.check(this.tick, hash);
        this.hooks.send(JSON.stringify([0, this.tick, hash]));
      }
      if (losses)
        this.stop(
          losses === 3
            ? "Draw"
            : losses === 1 << this.seat
              ? "Defeat"
              : "Victory",
        );
      this.next += STEP_MS;
      if (this.lead > 1 && now - this.lastStall > 15000) {
        this.lead--;
        this.lastStall = now;
      }
      if (!this.ended) this.fill();
    }
    return count;
  }
  get delay() {
    return this.lead;
  }
}
