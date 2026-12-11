/**
 * WebAudio synth: SFX for sim events plus a small 1930s stride vamp (full score is Phase 3).
 * Subscribes to events; the sim never calls audio.
 */
import type { GameEvent } from "../core/events";

export class Audio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  private nextNote = 0;
  private step = 0;
  private musicOn = false;
  volume = 0.8;
  muted = false;

  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
    }
    void this.ctx.resume();
    this.apply();
  }

  apply() {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume * 0.7;
  }

  setMusic(on: boolean) {
    this.musicOn = on;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, freq: number, q = 1, when = 0) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + when;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  event(e: GameEvent) {
    if (!this.ctx) return;
    switch (e.t) {
      case "hit":
        this.tone(140 + e.power * 20, 0.12, "square", 0.25, 0.5);
        this.noise(0.08, 0.4, 900, 0.8);
        break;
      case "bossHit":
        this.tone(90, 0.25, "square", 0.35, 0.5);
        this.noise(0.15, 0.5, 600, 0.6);
        break;
      case "hurt":
        this.tone(420, 0.3, "sawtooth", 0.18, 0.4);
        break;
      case "catch":
        if (e.q === "perfect") {
          this.tone(988, 0.12, "triangle", 0.3);
          this.tone(1319, 0.25, "triangle", 0.3, 0, 0.08);
        } else this.tone(784, 0.15, "triangle", 0.25);
        break;
      case "throw":
      case "dodge":
      case "swing":
        this.noise(0.14, 0.18, 1800, 2);
        break;
      case "shatter":
        this.noise(0.25, 0.35, 5000, 1.5);
        this.tone(2400, 0.06, "square", 0.05, 1.3);
        break;
      case "ko":
        this.tone(900, 0.5, "sine", 0.25, 0.25);
        break;
      case "pickup":
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.1, "square", 0.12, 0, i * 0.06));
        break;
      case "telegraph":
        this.tone(1200, 0.05, "square", 0.12);
        this.tone(1200, 0.05, "square", 0.12, 0, 0.12);
        break;
      case "slip":
        this.tone(300, 0.35, "sine", 0.18, 2.5);
        break;
      case "announce":
        [392, 494, 587].forEach((f) => this.tone(f, 0.35, "sawtooth", 0.08));
        break;
      case "finisher":
        [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.3, "square", 0.12, 0, i * 0.12));
        break;
      case "menu":
        this.tone(e.kind === "move" ? 660 : 880, 0.06, "square", 0.08);
        break;
      default:
        break;
    }
  }

  /** Lookahead scheduler for the stride vamp (Bb: I - vi - ii - V, swung). */
  tickMusic() {
    const c = this.ctx;
    if (!c || !this.musicGain || !this.musicOn) return;
    const beat = 60 / 168;
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.05;
    const roots = [116.54, 98.0, 130.81, 87.31];
    const chords = [
      [233.08, 293.66, 349.23],
      [196.0, 233.08, 293.66],
      [261.63, 311.13, 392.0],
      [174.61, 220.0, 261.63, 311.13],
    ];
    while (this.nextNote < c.currentTime + 0.2) {
      const bar = Math.floor(this.step / 4) % 4;
      const b = this.step % 4;
      const when = this.nextNote - c.currentTime;
      const root = roots[bar];
      // stride: bass on 1 & 3, chord stab on 2 & 4
      if (b % 2 === 0) this.tone(b === 0 ? root : root * 1.5, beat * 0.9, "triangle", 0.5, 0, when, this.musicGain);
      else chords[bar].forEach((f) => this.tone(f, beat * 0.45, "square", 0.07, 0, when + beat * 0.08, this.musicGain!));
      this.step++;
      this.nextNote += b % 2 === 0 ? beat * 1.08 : beat * 0.92;
    }
  }
}
