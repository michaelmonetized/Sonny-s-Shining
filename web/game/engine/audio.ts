/**
 * WebAudio synth: SFX for all sim events plus 10 per-stage period jazz/noir vamps (full studio score is Phase 3).
 * Subscribes to events; the sim never calls audio.
 */
import type { GameEvent } from "../core/events";
import type { StageId } from "../data/types";

interface StageGroove {
  bpm: number;
  swing: number; // 0 = straight, 0.08 = swung stride
  roots: readonly number[];
  chords: readonly (readonly number[])[];
  bassWave: OscillatorType;
  chordWave: OscillatorType;
  chordVol: number;
}

const GROOVES: Record<StageId, StageGroove> = {
  bertie: {
    bpm: 168,
    swing: 0.08,
    roots: [116.54, 98.0, 130.81, 87.31], // Bb stride
    chords: [
      [233.08, 293.66, 349.23],
      [196.0, 233.08, 293.66],
      [261.63, 311.13, 392.0],
      [174.61, 220.0, 261.63, 311.13],
    ],
    bassWave: "triangle",
    chordWave: "square",
    chordVol: 0.07,
  },
  charlie: {
    bpm: 146,
    swing: 0.1,
    roots: [98.0, 116.54, 130.81, 123.47], // Gm alley prowler
    chords: [
      [196.0, 233.08, 293.66],
      [233.08, 293.66, 349.23],
      [261.63, 311.13, 392.0],
      [246.94, 293.66, 369.99],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.055,
  },
  desi: {
    bpm: 176,
    swing: 0.02,
    roots: [130.81, 146.83, 155.56, 146.83], // Cm Latin/rooftop vamp
    chords: [
      [261.63, 311.13, 392.0],
      [293.66, 349.23, 440.0],
      [311.13, 392.0, 466.16],
      [293.66, 369.99, 440.0],
    ],
    bassWave: "triangle",
    chordWave: "square",
    chordVol: 0.065,
  },
  tippi: {
    bpm: 132,
    swing: 0.04,
    roots: [110.0, 103.83, 98.0, 82.41], // Am smoky tango
    chords: [
      [220.0, 261.63, 329.63],
      [207.65, 261.63, 329.63],
      [196.0, 246.94, 293.66],
      [164.81, 207.65, 246.94, 293.66],
    ],
    bassWave: "sine",
    chordWave: "triangle",
    chordVol: 0.09,
  },
  bessie: {
    bpm: 160,
    swing: 0.06,
    roots: [87.31, 87.31, 103.83, 116.54], // F minor heavy club bass
    chords: [
      [174.61, 207.65, 261.63],
      [174.61, 207.65, 261.63, 311.13],
      [207.65, 261.63, 311.13],
      [233.08, 293.66, 349.23],
    ],
    bassWave: "sawtooth",
    chordWave: "square",
    chordVol: 0.06,
  },
  chase: {
    bpm: 196,
    swing: 0.03,
    roots: [146.83, 130.81, 116.54, 110.0], // Dm uptempo horn chase
    chords: [
      [293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0],
      [233.08, 293.66, 349.23],
      [220.0, 277.18, 329.63],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.065,
  },
  harry: {
    bpm: 152,
    swing: 0.0,
    roots: [82.41, 98.0, 110.0, 92.5], // Em industrial anvil stomp
    chords: [
      [164.81, 196.0, 246.94],
      [196.0, 246.94, 293.66],
      [220.0, 261.63, 329.63],
      [185.0, 220.0, 277.18],
    ],
    bassWave: "sawtooth",
    chordWave: "square",
    chordVol: 0.05,
  },
  ivy: {
    bpm: 118,
    swing: 0.07,
    roots: [103.83, 98.0, 92.5, 82.41], // Noir wharf piano
    chords: [
      [207.65, 246.94, 311.13],
      [196.0, 233.08, 293.66],
      [185.0, 220.0, 277.18],
      [164.81, 207.65, 246.94],
    ],
    bassWave: "sine",
    chordWave: "triangle",
    chordVol: 0.085,
  },
  kewpie: {
    bpm: 182,
    swing: 0.05,
    roots: [123.47, 130.81, 146.83, 110.0], // Bm dramatic finale
    chords: [
      [246.94, 293.66, 369.99],
      [261.63, 329.63, 392.0],
      [293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63, 392.0],
    ],
    bassWave: "triangle",
    chordWave: "sawtooth",
    chordVol: 0.065,
  },
  labyrinth: {
    bpm: 78,
    swing: 0.0,
    roots: [65.41, 61.74, 58.27, 55.0], // Quiet ocean drone / foghorn
    chords: [
      [196.0, 246.94],
      [185.0, 233.08],
      [174.61, 220.0],
      [164.81, 207.65],
    ],
    bassWave: "sine",
    chordWave: "sine",
    chordVol: 0.06,
  },
};

export class Audio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicGain: GainNode | null = null;
  private nextNote = 0;
  private step = 0;
  private musicOn = false;
  private stageId: StageId = "bertie";
  volume = 0.8;
  muted = false;

  resume() {
    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(this.master);
      } catch {
        this.ctx = null;
        this.master = null;
        this.musicGain = null;
        return;
      }
    }
    void this.ctx.resume().catch(() => undefined);
    this.apply();
  }

  close() {
    const c = this.ctx;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.nextNote = 0;
    this.musicOn = false;
    if (c) void c.close().catch(() => undefined);
  }

  apply() {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume * 0.7;
  }

  setStage(stageId: StageId) {
    if (this.stageId !== stageId) {
      this.stageId = stageId;
      this.step = 0;
      this.nextNote = 0;
    }
  }

  setMusic(on: boolean) {
    if (!on && this.musicOn) {
      this.nextNote = 0;
    }
    this.musicOn = on;
  }

  private running(): boolean {
    return !!this.ctx && this.ctx.state === "running" && !!this.master;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, when = 0, dest?: AudioNode) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.master) return;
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
    if (!c || c.state !== "running" || !this.master) return;
    const t = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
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
    if (!this.running()) return;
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
      case "launcher":
        this.tone(120, 0.28, "sawtooth", 0.32, 0.35);
        this.noise(0.22, 0.45, 500, 0.7);
        break;
      case "launcherReady":
        [587, 784, 1046].forEach((f, i) => this.tone(f, 0.12, "triangle", 0.2, 0, i * 0.055));
        break;
      case "transform":
        this.tone(160, 0.55, "sawtooth", 0.22, 2.2);
        this.noise(0.35, 0.35, 1200, 0.9, 0.1);
        break;
      case "crow":
        this.tone(840, 0.16, "sawtooth", 0.14, 0.65);
        this.tone(740, 0.14, "sawtooth", 0.12, 0.7, 0.18);
        break;
      case "crash":
        this.noise(0.45, 0.55, 700, 0.6);
        this.tone(110, 0.4, "square", 0.32, 0.35);
        break;
      case "steam":
        this.noise(0.32, 0.24, 3400, 1.2);
        break;
      case "giggle":
        [920, 1120, 980, 1240].forEach((f, i) => this.tone(f, 0.07, "sine", 0.12, 1.05, i * 0.065));
        break;
      case "unlock":
        [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.2, 0, i * 0.09));
        break;
      case "menu":
        this.tone(e.kind === "move" ? 660 : e.kind === "back" ? 440 : 880, 0.06, "square", 0.08);
        break;
      default:
        break;
    }
  }

  /** Lookahead scheduler for the active stage's groove. */
  tickMusic() {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.musicGain || !this.musicOn) {
      this.nextNote = 0;
      return;
    }
    const g = GROOVES[this.stageId] ?? GROOVES.bertie;
    const beat = 60 / g.bpm;
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.05;
    while (this.nextNote < c.currentTime + 0.2) {
      const bar = Math.floor(this.step / 4) % g.roots.length;
      const b = this.step % 4;
      const when = this.nextNote - c.currentTime;
      const root = g.roots[bar];
      const chord = g.chords[bar];
      if (b % 2 === 0) {
        this.tone(b === 0 ? root : root * 1.5, beat * 0.9, g.bassWave, 0.45, 0, when, this.musicGain);
      } else {
        chord.forEach((f) =>
          this.tone(f, beat * 0.45, g.chordWave, g.chordVol, 0, when + beat * g.swing, this.musicGain!),
        );
      }
      this.step++;
      this.nextNote += b % 2 === 0 ? beat * (1 + g.swing) : beat * (1 - g.swing);
    }
  }
}
