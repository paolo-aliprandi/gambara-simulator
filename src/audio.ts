/** Synthesised sounds: no audio assets to download or license. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engine!: OscillatorNode;
  private engineGain!: GainNode;
  private rainGain!: GainNode;
  private trainGain!: GainNode;
  private bladesGain!: GainNode;
  private rain = 0;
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
    const drops = this.ctx.createBufferSource(),
      soft = this.ctx.createBiquadFilter();
    drops.buffer = this.noise(2);
    drops.loop = true;
    soft.type = "bandpass";
    soft.frequency.value = 2600;
    soft.Q.value = 0.4;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = this.rain * 0.12;
    drops.connect(soft).connect(this.rainGain).connect(this.master);
    drops.start();
    const wheels = this.ctx.createBufferSource(),
      dull = this.ctx.createBiquadFilter();
    wheels.buffer = drops.buffer;
    wheels.loop = true;
    dull.frequency.value = 260;
    this.trainGain = this.ctx.createGain();
    this.trainGain.gain.value = 0;
    wheels.connect(dull).connect(this.trainGain).connect(this.master);
    wheels.start();
    const blades = this.ctx.createOscillator();
    blades.type = "sawtooth";
    blades.frequency.value = 12;
    this.bladesGain = this.ctx.createGain();
    this.bladesGain.gain.value = 0;
    const thud = this.ctx.createBiquadFilter();
    thud.frequency.value = 340;
    blades.connect(thud).connect(this.bladesGain).connect(this.master);
    blades.start();
  }
  private noise(seconds: number) {
    const { sampleRate } = this.ctx!;
    const buffer = this.ctx!.createBuffer(1, sampleRate * seconds, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  /** Patter of the rain, from 0 to 1. */
  setRain(amount: number) {
    this.rain = amount;
    if (this.ctx)
      this.rainGain.gain.setTargetAtTime(
        amount * 0.12,
        this.ctx.currentTime,
        0.4,
      );
  }
  /** Rumble of the train, from 0 to 1. */
  setTrain(volume: number) {
    if (this.ctx)
      this.trainGain.gain.setTargetAtTime(
        volume * 0.9,
        this.ctx.currentTime,
        0.15,
      );
  }
  /** Blades of somebody else's helicopter, from 0 to 1. */
  setBlades(volume: number) {
    if (this.ctx)
      this.bladesGain.gain.setTargetAtTime(
        volume * 0.3,
        this.ctx.currentTime,
        0.15,
      );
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
  /** One stroke on the bell of a level crossing. */
  bell(volume: number) {
    this.tone(1180, 0, 0.5, "sine", 0.22 * volume);
    this.tone(1180 * 2.42, 0, 0.22, "sine", 0.12 * volume);
    this.tone(1180 * 4.1, 0, 0.07, "triangle", 0.08 * volume);
  }
  trainHorn(volume: number) {
    this.tone(311, 0, 1.3, "sawtooth", 0.16 * volume);
    this.tone(370, 0, 1.3, "sawtooth", 0.14 * volume);
  }
  horn() {
    this.tone(390, 0, 0.45, "square", 0.12);
    this.tone(494, 0, 0.45, "square", 0.12);
  }
  boom(volume = 1) {
    this.burst(700, volume);
    this.tone(48, 0, 0.6, "sine", 0.9 * volume);
  }
  shot(volume: number) {
    this.burst(3400, volume, 0.16);
    this.tone(140, 0, 0.09, "triangle", 0.5 * volume);
  }
  splash() {
    this.burst(2600, 0.35);
  }
  /** Noise that dies away. */
  private burst(cutoff: number, volume: number, length = 0.7) {
    if (!this.ctx) return;
    const { currentTime } = this.ctx;
    const noise = this.noise(length);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] *= (1 - i / data.length) ** 3;
    const source = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain();
    source.buffer = noise;
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(currentTime);
  }
  siren(high: boolean, volume: number) {
    this.tone(high ? 660 : 495, 0, 0.58, "square", volume);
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
