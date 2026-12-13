// Layer a rising two-pulse alarm over a filtered, wind-like roar. Both envelopes
// follow the game clock so slow frames and pause cannot desync them from the art.
export class FlightSound {
  private alarm: OscillatorNode;
  private warning: GainNode;
  private noise: AudioBufferSourceNode;
  private filter: BiquadFilterNode;
  private rumble: GainNode;
  private stereo: StereoPannerNode;
  constructor(
    private ctx: AudioContext,
    bus: GainNode,
    noise: AudioBuffer,
  ) {
    this.alarm = ctx.createOscillator();
    this.alarm.type = "triangle";
    this.warning = ctx.createGain();
    this.warning.gain.value = 0;
    this.alarm.connect(this.warning).connect(bus);
    this.alarm.start();

    this.noise = ctx.createBufferSource();
    this.noise.buffer = noise;
    this.noise.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.Q.value = 2;
    this.rumble = ctx.createGain();
    this.rumble.gain.value = 0;
    this.stereo = ctx.createStereoPanner();
    this.noise
      .connect(this.filter)
      .connect(this.rumble)
      .connect(this.stereo)
      .connect(bus);
    this.noise.start();
  }
  static wind(ctx: AudioContext) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noise;
  }
  update(elapsed: number, volume: number, pan: number) {
    const t = this.ctx.currentTime;
    const pulse =
      elapsed < 1.64 ? Math.sin((Math.PI * (elapsed % 0.82)) / 0.82) : 0;
    this.alarm.frequency.setTargetAtTime(410 + pulse * 370, t, 0.045);
    this.warning.gain.setTargetAtTime(0.19 * Math.min(1, pulse * 2), t, 0.025);
    const lift = Math.min(1, Math.max(0, (elapsed - 0.48) * 4));
    const sweep = Math.min(1, Math.max(0, (elapsed - 4.1) / 1.9));
    this.filter.frequency.setTargetAtTime(
      360 + 260 * Math.exp(-elapsed) + 1450 * sweep * sweep,
      t,
      0.07,
    );
    this.rumble.gain.setTargetAtTime((0.52 + 0.5 * volume) * lift, t, 0.055);
    this.stereo.pan.setTargetAtTime(pan * 0.85, t, 0.09);
  }
  stop() {
    const t = this.ctx.currentTime;
    for (const node of [this.warning, this.rumble])
      node.gain.setTargetAtTime(0, t, 0.012);
    this.alarm.stop(t + 0.07);
    this.noise.stop(t + 0.07);
  }
}
