import { AircraftVoice, type AircraftMix } from "./aircraft";
import { FlightSound } from "./flight";
// Locally bundled CC0 recordings. See docs/sounds.md for credits.
// Start and length are in seconds. Gain matches the different recording levels.
export const clips = {
  click: [0, 0.09, 0.75],
  knock: [0, 0.21, 0.53],
  paper: [0.55, 0.46, 1.9],
  bag: [0.24, 0.45, 0.25],
  coin: [0.01, 0.31, 0.8],
  bush: [0, 0.54, 0.8],
  step: [0.055, 0.43, 4],
  grass: [0.02, 0.58, 1.2],
  pave: [0.035, 0.52, 2.4],
  boards: [0.4, 0.74, 0.54],
  gallop: [0.27, 1.03, 0.22],
  engine: [0, 0.86, 0.26],
  jet: [0, 6.02, 0.42],
  takeoff: [0, 3.04, 0.76],
  landing: [0, 2.62, 0.88],
  rotor: [0, 5.94, 0.41],
  heliLift: [0, 2.03, 0.55],
  heliLand: [0, 2.05, 0.66],
  cart: [0.17, 1.12, 0.24],
  neigh: [0.4, 1.29, 0.19],
  chop: [0.035, 0.21, 0.21],
  chop2: [0.038, 0.226, 0.21],
  chip: [0.02, 0.28, 0.21],
  gravel: [0, 0.58, 0.24],
  hammer: [0.22, 0.39, 0.87],
  metal: [0.04, 0.6, 0.51],
  glass: [0.23, 0.43, 0.2],
  splash: [0, 0.18, 0.84],
  timber: [0.06, 1.67, 0.68],
  crack: [0.02, 0.76, 0.28],
  rubble: [0.015, 2.62, 0.92],
  musket: [0.705, 0.8, 0.43],
  cannon: [0, 1.47, 0.5],
  bow: [0.062, 0.45, 0.28],
  flight: [0, 0.65, 1.8],
  clash: [0.014, 0.46, 0.39],
  guard: [0, 0.79, 0.24],
  bell: [0.095, 2.49, 0.45],
  horn: [0.14, 2.82, 0.32],
  birds: [0, 38.8, 3.1],
  stream: [0, 10, 2.25],
} as const;
export type Clip = keyof typeof clips;
export const clipFile = (clip: Clip) =>
  clip + (clip === "engine" ? ".wav" : ".mp3");
export type Channel = "village" | "combat" | "commands" | "nature";
export const defaults = {
  master: 70,
  village: 73,
  combat: 76,
  commands: 78,
  nature: 52,
  muted: false,
};
export type Levels = typeof defaults;
export type Cue = {
  clip: Clip;
  channel: Channel;
  volume?: number;
  pan?: number;
  rate?: number;
  short?: boolean;
};
type Bed = "birds" | "stream";
const buses: Channel[] = ["commands", "nature", "village", "combat"];
export class Mixer {
  private context?: AudioContext;
  private output?: GainNode;
  private buses = new Map<Channel, GainNode>();
  private clips = new Map<Clip, Promise<AudioBuffer | null>>();
  private beds = new Map<Bed, { gain: GainNode; panner: StereoPannerNode }>();
  private voices = new Set<AudioBufferSourceNode>();
  private paused = false;
  private decoded = new Map<Clip, AudioBuffer>();
  private aircraftVoices = new Map<number, AircraftVoice>();
  private aircraftEvents = 0;
  private lastAircraft?: AircraftMix["accent"];
  private failed = 0;
  private played = 0;
  private last?: Clip;
  private generation = 0;
  private motor?: {
    source: AudioBufferSourceNode;
    gain: GainNode;
    panner: StereoPannerNode;
  };
  private wind?: AudioBuffer;
  private flights = new Map<number, FlightSound>();
  flight(side: number, left: number, volume: number, pan: number) {
    const ctx = this.context;
    let sound = this.flights.get(side);
    if (!ctx || this.quiet || !this.levels.combat || left <= 0) {
      sound?.stop();
      this.flights.delete(side);
      return;
    }
    if (!sound) {
      this.wind ??= FlightSound.wind(ctx);
      sound = new FlightSound(ctx, this.buses.get("combat")!, this.wind);
      this.flights.set(side, sound);
    }
    sound.update(6 - left, volume, pan);
  }
  private engineLevel = 0;
  private nearWater = 0;
  private riverPan = 0;
  constructor(private levels: Levels) {
    document.addEventListener("visibilitychange", () => this.sync());
    for (const name of ["pointerdown", "keydown"])
      window.addEventListener(name, () => this.unlock(), { capture: true });
  }
  private get quiet() {
    return (
      this.paused ||
      document.hidden ||
      this.levels.muted ||
      this.levels.master === 0
    );
  }
  private load(clip: Clip) {
    const ctx = this.context!;
    if (!this.clips.has(clip)) {
      const pending = fetch("./audio/" + clipFile(clip))
        .then((r) => {
          if (!r.ok) throw Error(String(r.status));
          return r.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          this.decoded.set(clip, buffer);
          return buffer;
        })
        .catch(() => {
          this.failed++;
          return null;
        });
      this.clips.set(clip, pending);
    }
    return this.clips.get(clip)!;
  }
  unlock() {
    if (this.quiet || typeof AudioContext === "undefined") return;
    if (!this.context) {
      let ctx: AudioContext;
      try {
        ctx = new AudioContext();
      } catch {
        return;
      }
      this.context = ctx;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 5;
      compressor.connect(ctx.destination);
      this.output = ctx.createGain();
      this.output.connect(compressor);
      for (const name of buses) {
        const bus = ctx.createGain();
        bus.connect(this.output);
        this.buses.set(name, bus);
      }
      this.sync();
      for (const name of ["click", "knock", "step", "bag", "clash"] as const)
        void this.load(name);
      void this.ambience("birds");
      void this.ambience("stream");
      void this.prepareMotor();
      // Limit concurrent fetch/decode while the player starts issuing orders.
      const remaining = Object.keys(clips) as Clip[];
      const fill = async () => {
        while (remaining.length) await this.load(remaining.shift()!);
      };
      void fill();
      void fill();
    }
    if (this.context.state === "suspended")
      void this.context.resume().catch(() => {});
  }
  // A single, seamless loop represents traffic near the camera. It shares the
  // village mixer and is independent of the short sound effect voice limit.
  private async prepareMotor() {
    const ctx = this.context!,
      buffer = await this.load("engine");
    if (!buffer) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      panner = ctx.createStereoPanner();
    gain.gain.value = 0;
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(panner).connect(this.buses.get("village")!);
    this.motor = { source, gain, panner };
    source.start();
  }
  engine(volume: number, pan: number, rate: number) {
    const motor = this.motor;
    if (!motor || (!volume && !this.engineLevel)) return;
    const t = this.context!.currentTime;
    this.engineLevel = volume;
    motor.gain.gain.setTargetAtTime(
      volume * clips.engine[2],
      t,
      volume ? 0.08 : 0.115,
    );
    motor.panner.pan.setTargetAtTime(pan, t, 0.105);
    motor.source.playbackRate.setTargetAtTime(volume ? rate : 0.73, t, 0.19);
  }
  aircraft(mixes: AircraftMix[]) {
    const ctx = this.context;
    if (!ctx || this.quiet || !this.levels.village) return;
    for (const [id, voice] of this.aircraftVoices) {
      if (!mixes.some((m) => m.id === id && m.engine === voice.engine)) {
        voice.stop();
        this.aircraftVoices.delete(id);
      }
    }
    for (const m of mixes) {
      let voice = this.aircraftVoices.get(m.id);
      if (!voice) {
        const buffer = this.decoded.get(m.engine);
        if (!buffer) continue;
        voice = new AircraftVoice(
          ctx,
          this.buses.get("village")!,
          m.engine,
          buffer,
          m,
        );
        this.aircraftVoices.set(m.id, voice);
      }
      const accent = m.accent && this.decoded.get(m.accent);
      voice.update(
        m,
        clips[m.engine][2],
        accent,
        m.accent ? clips[m.accent][2] : 0,
      );
      if (accent) {
        this.lastAircraft = m.accent;
        this.aircraftEvents++;
      }
    }
  }
  private async ambience(clip: Bed) {
    const ctx = this.context!,
      buffer = await this.load(clip);
    if (!buffer) return;
    // Ease the seam of non-looping field recordings.
    const fade = Math.min(
      Math.round(buffer.sampleRate * 0.15),
      Math.floor(buffer.length / 2),
    );
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < fade; i++) {
        data[i] *= i / fade;
        data[data.length - 1 - i] *= i / fade;
      }
    }
    const src = ctx.createBufferSource(),
      gain = ctx.createGain(),
      panner = ctx.createStereoPanner();
    gain.gain.value = 0;
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain).connect(panner).connect(this.buses.get("nature")!);
    this.beds.set(clip, { gain, panner });
    this.mixNature();
    src.start();
  }
  water(near: number, pan: number) {
    if (Math.abs(this.nearWater - near) + Math.abs(this.riverPan - pan) < 0.015)
      return;
    this.nearWater = near;
    this.riverPan = pan;
    this.mixNature();
  }
  private mixNature() {
    const time = this.context?.currentTime ?? 0;
    for (const [name, bed] of this.beds) {
      const water = name === "stream";
      bed.gain.gain.setTargetAtTime(
        clips[name][2] * (water ? this.nearWater : 1 - this.nearWater * 0.35),
        time,
        0.45,
      );
      if (water) bed.panner.pan.setTargetAtTime(this.riverPan, time, 0.24);
    }
  }
  pause(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.sync();
  }
  sync() {
    const ctx = this.context;
    if (!ctx) return;
    const time = ctx.currentTime;
    for (const [k, b] of this.buses)
      b.gain.setTargetAtTime(this.levels[k] / 100, time, 0.025);
    this.output!.gain.setTargetAtTime(
      this.quiet ? 0 : (this.levels.master / 100) * 1.65,
      time,
      0.015,
    );
    if (this.quiet || !this.levels.village) {
      for (const voice of this.aircraftVoices.values()) voice.stop(true);
      this.aircraftVoices.clear();
    }
    if (this.quiet || !this.levels.combat) {
      for (const sound of this.flights.values()) sound.stop();
      this.flights.clear();
    }
    if (this.quiet) {
      this.engine(0, 0, 1);
      this.generation++;
      for (const src of this.voices) src.stop(time + 0.05);
      if (document.hidden) void ctx.suspend().catch(() => {});
    } else if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  }
  play({ clip, channel, volume = 1, rate = 1, pan = 0, short = false }: Cue) {
    const ctx = this.context;
    if (!ctx || this.quiet || !this.levels[channel] || volume < 0.025) return;
    const started = performance.now(),
      generation = this.generation;
    void this.load(clip).then((buffer) => {
      if (
        !buffer ||
        this.quiet ||
        generation !== this.generation ||
        performance.now() - started > 600
      )
        return;
      const important = channel === "commands" || clip === "horn";
      if (this.voices.size >= (important ? 18 : 14)) return;
      const [offset, length, scale] = clips[clip];
      const duration =
        Math.min(buffer.duration - offset, short ? 0.195 : length) / rate;
      if (duration <= 0) return;
      const now = ctx.currentTime,
        src = ctx.createBufferSource(),
        gain = ctx.createGain(),
        panner = ctx.createStereoPanner();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      panner.pan.value = pan;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume * scale, now + 0.004);
      gain.gain.setValueAtTime(
        volume * scale,
        now + duration - Math.min(0.12, duration * 0.28),
      );
      gain.gain.linearRampToValueAtTime(0, now + duration);
      src.connect(gain).connect(panner).connect(this.buses.get(channel)!);
      this.voices.add(src);
      src.onended = () => {
        this.voices.delete(src);
        src.disconnect();
        gain.disconnect();
        panner.disconnect();
      };
      src.start(now, offset);
      src.stop(now + duration);
      this.played++;
      this.last = clip;
    });
  }
  inspect() {
    return {
      started: !!this.context,
      loaded: this.decoded.size,
      total: Object.keys(clips).length,
      aircraft: this.aircraftVoices.size,
      aircraftEvents: this.aircraftEvents,
      lastAircraft: this.lastAircraft,
      failed: this.failed,
      playing: this.voices.size,
      played: this.played,
      last: this.last,
      water: this.nearWater,
      beds: this.beds.size,
      engine: this.engineLevel,
      flights: this.flights.size,
      quiet: this.quiet,
      levels: { ...this.levels },
    };
  }
}
