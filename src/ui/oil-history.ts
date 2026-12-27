// The difference between direct supply and consumption misses tanker arrivals
// and fuel taken at departure. Sample the town's actual reserve in game time.
const ticksPerSecond = 30;
const minute = 60 * ticksPerSecond;
type Sample = { tick: number; oil: number; delivered: number };

export class OilHistory {
  private series: Sample[] = [];
  private dirty = true;

  clear() {
    this.series.length = 0;
    this.dirty = true;
  }
  record(tick: number, oil: number, delivered: number) {
    const s = this.series;
    const prev = s[s.length - 1];
    if (prev) {
      if (tick < prev.tick || delivered < prev.delivered) this.clear();
      else if (
        Math.floor(tick / ticksPerSecond) ===
        Math.floor(prev.tick / ticksPerSecond)
      )
        return;
    }
    while (s.length && tick - s[0].tick > minute) s.shift();
    s.push({ tick, oil, delivered });
    this.dirty = true;
  }

  // Update SVG only once per sample and only while the panel is open.
  chart() {
    if (!this.dirty) return;
    this.dirty = false;
    const s = this.series;
    if (s.length < 2) return null;
    const last = s[s.length - 1];
    const delta = Math.round((last.oil - s[0].oil) * 10) / 10;
    const seconds = Math.round((last.tick - s[0].tick) / ticksPerSecond);
    const values = s.map((p) => p.oil);
    const low = Math.min(...values);
    const scale = 22 / Math.max(12, Math.max(...values) - low);
    let path = "",
      arrivals = "";
    for (let i = 0; i < s.length; i++) {
      const x = 155 - ((last.tick - s[i].tick) * 150) / minute;
      const y = 25 - (s[i].oil - low) * scale;
      const point = x.toFixed(1) + " " + y.toFixed(1);
      path += (i ? "L" : "M") + point;
      if (i && s[i].delivered > s[i - 1].delivered)
        arrivals += "M" + point + "v0.1";
    }
    return { path, arrivals, seconds, delta };
  }
}
