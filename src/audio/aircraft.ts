// Aircraft share the travel bus. A continuous engine follows each airframe,
// with a recorded accent only at the start of takeoff and landing.
type Engine = "jet" | "rotor";
type Accent = "takeoff" | "landing" | "heliLift" | "heliLand";
export type AircraftMix = {
  id: number;
  engine: Engine;
  volume: number;
  pan: number;
  rate: number;
  power: number;
  accent?: Accent;
};

export function aircraftMix(
  id: number,
  details: Float32Array,
  previous: Float32Array,
  volume: number,
  pan: number,
): AircraftMix | undefined {
  const d = id * 5,
    phase = details[d + 1],
    lift = details[d + 3];
  const same = previous[d] === details[d];
  const oldPhase = same ? previous[d + 1] : phase;
  const oldLift = same ? previous[d + 3] : lift;
  return flightMix(id, details[d], phase, lift, oldPhase, oldLift, volume, pan);
}

export function flightMix(
  id: number,
  kind: number,
  phase: number,
  lift: number,
  oldPhase: number,
  oldLift: number,
  volume: number,
  pan: number,
): AircraftMix | undefined {
  if (volume < 0.015) return;
  if (kind === 21) {
    if (lift <= 0) return;
    return {
      id,
      engine: "rotor",
      volume,
      pan,
      power: 0.28 + 0.72 * lift,
      rate: 0.61 + 0.39 * lift,
      accent:
        oldLift === 0
          ? "heliLift"
          : lift < oldLift && (oldLift === 1 || oldPhase !== phase)
            ? "heliLand"
            : undefined,
    };
  }

  // Match the runway activity codes in simulation/airfield/runway.rs.
  const taxi = phase === 29 || phase === 34;
  const takingOff = phase === 30,
    landing = phase === 33;
  if (!taxi && !takingOff && !landing && !lift) return;
  return {
    id,
    engine: "jet",
    volume,
    pan,
    power: taxi ? 0.51 : takingOff ? 0.96 : landing ? 0.58 + lift * 0.32 : 0.85,
    rate: taxi
      ? 0.79
      : takingOff
        ? 1.13 + lift * 0.15
        : landing
          ? 0.79 + lift * 0.29
          : 1,
    accent:
      oldPhase === phase
        ? undefined
        : takingOff
          ? "takeoff"
          : landing
            ? "landing"
            : undefined,
  };
}

export class AircraftVoice {
  private loop: AudioBufferSourceNode;
  private power: GainNode;
  private distance: GainNode;
  private panner: StereoPannerNode;
  private effect?: AudioBufferSourceNode;

  constructor(
    private ctx: AudioContext,
    bus: AudioNode,
    readonly engine: Engine,
    buffer: AudioBuffer,
    mix: AircraftMix,
  ) {
    this.distance = ctx.createGain();
    this.distance.gain.value = 0;
    this.panner = ctx.createStereoPanner();
    this.panner.pan.value = mix.pan;
    this.distance.connect(this.panner).connect(bus);
    this.power = ctx.createGain();
    this.power.gain.value = 0;
    this.loop = ctx.createBufferSource();
    this.loop.buffer = buffer;
    this.loop.loop = true;
    this.loop.playbackRate.value = mix.rate;
    this.loop.connect(this.power).connect(this.distance);
    this.loop.start();
  }

  update(
    mix: AircraftMix,
    engineScale: number,
    accent?: AudioBuffer,
    accentScale = 0,
  ) {
    const t = this.ctx.currentTime;
    this.power.gain.setTargetAtTime(engineScale * mix.power, t, 0.11);
    this.loop.playbackRate.setTargetAtTime(mix.rate, t, 0.14);
    this.distance.gain.setTargetAtTime(mix.volume, t, 0.06);
    this.panner.pan.setTargetAtTime(mix.pan, t, 0.08);
    if (!accent) return;
    const source = this.ctx.createBufferSource(),
      gain = this.ctx.createGain();
    source.buffer = accent;
    gain.gain.value = accentScale;
    source.connect(gain).connect(this.distance);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.effect === source) this.effect = undefined;
    };
    this.effect = source;
    source.start();
  }

  stop(quick = false) {
    const t = this.ctx.currentTime;
    // Leave a short rotor wind-down after the helicopter touches the pad.
    const fade = quick ? 0.015 : this.engine === "rotor" ? 0.23 : 0.1;
    this.distance.gain.setTargetAtTime(0, t, fade);
    this.loop.onended = () => {
      this.loop.disconnect();
      this.power.disconnect();
      this.distance.disconnect();
      this.panner.disconnect();
    };
    this.loop.stop(t + fade * 6);
    this.effect?.stop(t + fade * 6);
  }
}
