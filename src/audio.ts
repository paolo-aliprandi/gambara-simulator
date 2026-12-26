/** Synthesised sounds: no audio assets to download or license. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engine!: OscillatorNode;
  private engineGain!: GainNode;
  private muted = false;

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) return void this.ctx.resume();
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    const filter = this.ctx.createBiquadFilter();
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine = this.ctx.createOscillator();
    this.engine.type = "sawtooth";
    this.engine.connect(filter).connect(this.engineGain).connect(this.master);
    this.engine.start();
  }
  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx)
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.5,
        this.ctx.currentTime,
        0.02,
      );
  }
  /** Blades beating at the given share of their speed; null for silence. */
  setRotor(power: number | null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(5 + 9 * (power ?? 0), now, 0.1);
    this.engineGain.gain.setTargetAtTime(
      power === null ? 0 : 0.1 + 0.25 * power,
      now,
      0.1,
    );
  }
  /** Pass null when not driving or when the game is paused. */
  setEngine(speed: number | null) {
    if (!this.ctx) return;
    const v = Math.abs(speed ?? 0),
      gear = v % 11;
    this.engine.frequency.setTargetAtTime(
      42 + gear * 6 + v * 1.6,
      this.ctx.currentTime,
      0.06,
    );
    this.engineGain.gain.setTargetAtTime(
      speed === null ? 0 : 0.12,
      this.ctx.currentTime,
      0.08,
    );
  }
  private tone(
    frequency: number,
    at: number,
    length: number,
    type: OscillatorType,
    volume: number,
  ) {
    if (!this.ctx) return;
    const start = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator(),
      gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + length);
  }
  horn() {
    this.tone(390, 0, 0.45, "square", 0.12);
    this.tone(494, 0, 0.45, "square", 0.12);
  }
  thud() {
    this.tone(70, 0, 0.25, "triangle", 0.7);
  }
  success() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, i * 0.11, 0.3, "triangle", 0.25),
    );
  }
}
