import type { VehicleKind } from "./driving";

type Horn = { notes: number[]; bright: number; volume: number };
const CAR_HORN: Horn = { notes: [405, 505], bright: 2300, volume: 0.17 };
const HORNS: Partial<Record<VehicleKind, Horn>> = {
  utilitaria: { notes: [435, 545], bright: 2600, volume: 0.16 },
  ape: { notes: [610], bright: 2900, volume: 0.13 },
  furgone: { notes: [345, 430], bright: 2000, volume: 0.18 },
  trattore: { notes: [300], bright: 1700, volume: 0.18 },
  autobus: { notes: [185, 233, 277], bright: 1300, volume: 0.22 },
};

/** Synthesised sounds: no audio assets to download or license. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engine!: OscillatorNode;
  private engineGain!: GainNode;
  private rainGain!: GainNode;
  private trainGain!: GainNode;
  private bladesGain!: GainNode;
  private jetGain!: GainNode;
  private jetTone!: BiquadFilterNode;
  private roarGain!: GainNode;
  private roarTones: BiquadFilterNode[] = [];
  private rain = 0;
  private muted = false;
  private horn: {
    gain: GainNode;
    notes: OscillatorNode[];
    since: number;
  } | null = null;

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
    const blast = this.ctx.createBufferSource();
    blast.buffer = drops.buffer;
    blast.loop = true;
    this.jetTone = this.ctx.createBiquadFilter();
    this.jetTone.type = "bandpass";
    this.jetTone.Q.value = 0.5;
    this.jetGain = this.ctx.createGain();
    this.jetGain.gain.value = 0;
    blast.connect(this.jetTone).connect(this.jetGain).connect(this.master);
    blast.start();
    const roar = this.ctx.createBufferSource();
    roar.buffer = this.noise(3);
    roar.loop = true;
    this.roarTones = [0, 1].map(() => {
      const tone = this.ctx!.createBiquadFilter();
      tone.Q.value = -3;
      return tone;
    });
    this.roarGain = this.ctx.createGain();
    this.roarGain.gain.value = 0;
    const [first, second] = this.roarTones;
    roar.connect(first).connect(second).connect(this.roarGain);
    this.roarGain.connect(this.master);
    roar.start();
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
  /** Muffled roar of somebody else's jets, from 0 to 1; duller from high up. */
  setRoar(volume: number, above = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const cut =
      240 + 460 * Math.exp(-Math.max(0, above) / 250) * (0.4 + 0.6 * volume);
    for (const tone of this.roarTones)
      tone.frequency.setTargetAtTime(cut, now, 0.4);
    // A lower cut leaves less of the noise: partly made up for.
    const gain = volume * 2.4 * Math.sqrt(700 / cut);
    this.roarGain.gain.setTargetAtTime(gain, now, 0.25);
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
  /** Engines of a jet, from 0 to 1; null for silence. Lower when slow. */
  setJet(power: number | null, burning = false, slow = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.jetTone.frequency.setTargetAtTime(
      burning ? 420 : slow ? 190 : 500 + 700 * (power ?? 0),
      now,
      0.3,
    );
    this.jetGain.gain.setTargetAtTime(
      power === null ? 0 : (burning ? 0.75 : slow ? 0.22 : 0.35) * power,
      now,
      0.2,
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
  /** Sounds for as long as it is held, and a moment at least; null lets go. */
  setHorn(kind: VehicleKind | null) {
    if (!this.ctx || !kind === !this.horn) return;
    const { currentTime: now } = this.ctx;
    if (!kind) {
      const { gain, notes, since } = this.horn!;
      const end = Math.max(now, since + 0.16);
      gain.gain.setTargetAtTime(0, end, 0.018);
      for (const note of notes) note.stop(end + 0.15);
      this.horn = null;
      return;
    }
    // Two discs a third apart, driven hard into a flared trumpet.
    const { notes: pitches, bright, volume } = HORNS[kind] ?? CAR_HORN;
    const clip = this.ctx.createWaveShaper(),
      trumpet = this.ctx.createBiquadFilter(),
      dark = this.ctx.createBiquadFilter(),
      thin = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain();
    clip.curve = Float32Array.from({ length: 257 }, (_, i) =>
      Math.tanh((i / 128 - 1) * 3.2),
    );
    trumpet.type = "peaking";
    trumpet.frequency.value = bright;
    trumpet.Q.value = 1.1;
    trumpet.gain.value = 13;
    dark.frequency.value = bright * 2.1;
    thin.type = "highpass";
    thin.frequency.value = pitches[0] * 0.8;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    const notes = pitches.flatMap((pitch) =>
      [-4, 5].map((detune) => {
        const note = this.ctx!.createOscillator(),
          level = this.ctx!.createGain();
        note.type = "sawtooth";
        note.detune.value = detune;
        // The disc takes an instant to reach its pitch.
        note.frequency.setValueAtTime(pitch * 0.93, now);
        note.frequency.exponentialRampToValueAtTime(pitch, now + 0.035);
        level.gain.value = 0.5 / pitches.length;
        note.connect(level).connect(clip);
        note.start(now);
        return note;
      }),
    );
    clip
      .connect(trumpet)
      .connect(dark)
      .connect(thin)
      .connect(gain)
      .connect(this.master);
    this.horn = { gain, notes, since: now };
  }
  boom(volume = 1) {
    this.burst(700, volume);
    this.tone(48, 0, 0.6, "sine", 0.9 * volume);
  }
  shot(volume: number) {
    this.burst(3400, volume, 0.16);
    this.tone(140, 0, 0.09, "triangle", 0.5 * volume);
  }
  /** Tyres touching down: a chirp on asphalt, a rustle on soil. */
  touchdown(paved: boolean) {
    if (!paved) return this.burst(520, 0.7, 0.5);
    if (!this.ctx) return;
    const { currentTime: now } = this.ctx;
    for (const [pitch, volume] of [
      [1250, 1.6],
      [1900, 1],
    ]) {
      const source = this.ctx.createBufferSource(),
        filter = this.ctx.createBiquadFilter(),
        gain = this.ctx.createGain();
      source.buffer = this.noise(0.4);
      filter.type = "bandpass";
      filter.Q.value = 22;
      filter.frequency.setValueAtTime(pitch, now);
      filter.frequency.exponentialRampToValueAtTime(pitch * 0.72, now + 0.38);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.38);
      source.connect(filter).connect(gain).connect(this.master);
      source.start(now);
    }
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
  /** Fuel gurgling into the tank. */
  pump() {
    for (let i = 0; i < 9; i++)
      this.tone(150 + (i % 3) * 22 + i * 9, i * 0.09, 0.1, "sine", 0.3);
  }
  success() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, i * 0.11, 0.3, "triangle", 0.25),
    );
  }
}
