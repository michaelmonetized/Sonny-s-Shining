/**
 * build-audio.ts — Deterministically synthesize and encode all 42 period 1930s audio assets
 * for Sonny's Shining (12 seamless big-band/jazz/noir loops, 8 distinct boss stingers,
 * 4 multi-formant Lucy giggles, and 18 period Foley SFX).
 *
 * - 100% original compositions & procedural DSP (zero copyrighted melodies, zero third-party samples)
 * - 48 kHz mono, 25 Hz DC-blocking HPF, warm optical-film LPF, soft-limited to -1.8 dBFS headroom
 * - Music loops rendered with 2-pass reverb tail-wrap + 100 ms circular pre/post-roll for zero-gap
 *   cross-browser MP3 looping across Chrome, Firefox, and Safari
 * - Piped directly via stdin to ffmpeg (libmp3lame 64 kbps mono, -write_xing 1 -map_metadata -1
 *   -id3v2_version 0 -bitexact) with zero scratch WAV files
 *
 * Run from web/:  bun run audio:build
 */
import { mkdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ALL_AUDIO_IDS,
  AUDIO_SAMPLE_RATE as SR,
  LOOP_PAD_SEC,
  MUSIC_MANIFEST,
  type AudioId,
  type MusicTrackId,
} from "../game/engine/audioManifest";

const OUT = resolve(import.meta.dir, "..", "public", "game", "audio");
mkdirSync(OUT, { recursive: true });

/* ----------------------------------------------------------- deterministic PRNG */

function seedFor(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1935;
}

class Rng {
  private s: number;
  constructor(id: string) {
    this.s = seedFor(id);
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  signed(): number {
    return this.next() * 2 - 1;
  }
}

/* ----------------------------------------------------------- pitch & DSP helpers */

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

function makeBiquad(kind: "bp" | "lp" | "hp", freq: number, q: number): Biquad {
  const f = Math.max(20, Math.min(SR * 0.45, freq));
  const w0 = (2 * Math.PI * f) / SR;
  const c = Math.cos(w0);
  const s = Math.sin(w0);
  const alpha = s / (2 * Math.max(0.1, q));
  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  const a0 = 1 + alpha;
  const a1 = -2 * c;
  const a2 = 1 - alpha;
  if (kind === "bp") {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  } else if (kind === "lp") {
    b0 = (1 - c) / 2;
    b1 = 1 - c;
    b2 = (1 - c) / 2;
  } else {
    b0 = (1 + c) / 2;
    b1 = -(1 + c);
    b2 = (1 + c) / 2;
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
}

function stepBiquad(f: Biquad, x: number): number {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1;
  f.x1 = x;
  f.y2 = f.y1;
  f.y1 = y;
  return y;
}

function addSample(buf: Float32Array, idx: number, v: number, wrap: boolean) {
  if (wrap) {
    const n = buf.length;
    const i = ((idx % n) + n) % n;
    buf[i] += v;
  } else if (idx >= 0 && idx < buf.length) {
    buf[idx] += v;
  }
}

/* ----------------------------------------------------------- 1930s instruments */

/** Plucked upright double bass: woody fundamental + warm 2nd/3rd harmonics + finger thump. */
function addUprightBass(buf: Float32Array, startSec: number, durSec: number, midi: number, amp: number, wrap: boolean) {
  const f0 = midiToHz(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round((durSec + 0.14) * SR));
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const pitchGlide = 1 + 0.025 * Math.exp(-t * 48);
    ph += (2 * Math.PI * f0 * pitchGlide) / SR;
    const att = Math.min(1, t / 0.008);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 26) : 1;
    const env = att * Math.exp(-t * 3.1) * rel;
    const h2 = 0.38 * Math.exp(-t * 7.5);
    const h3 = 0.16 * Math.exp(-t * 14);
    const thump = 0.35 * Math.sin(2 * Math.PI * 92 * t) * Math.exp(-t * 65);
    const v = (Math.sin(ph) + h2 * Math.sin(ph * 2) + h3 * Math.sin(ph * 3) + thump) * env * amp;
    addSample(buf, start + i, v, wrap);
  }
}

/** 1930s upright honky-tonk / stride piano note: slightly detuned twin strings + felt hammer. */
function addPianoNote(buf: Float32Array, startSec: number, durSec: number, midi: number, amp: number, wrap: boolean, honky = 0.0028) {
  const f0 = midiToHz(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round((durSec + 0.22) * SR));
  const w1 = (2 * Math.PI * f0 * (1 - honky)) / SR;
  const w2 = (2 * Math.PI * f0 * (1 + honky)) / SR;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.004);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 18) : 1;
    const dec = Math.exp(-t * (2.6 + (midi - 48) * 0.06));
    const bright = Math.exp(-t * 12);
    const p1 = w1 * i;
    const p2 = w2 * i;
    const body =
      0.55 * (Math.sin(p1) + Math.sin(p2)) +
      0.26 * (Math.sin(p1 * 2) + Math.sin(p2 * 2)) * (0.45 + 0.55 * bright) +
      0.11 * Math.sin(p1 * 3) * bright +
      0.05 * Math.sin(p1 * 4) * bright;
    addSample(buf, start + i, body * att * dec * rel * amp * 0.6, wrap);
  }
}

function addPianoChord(buf: Float32Array, startSec: number, durSec: number, notes: readonly number[], amp: number, wrap: boolean) {
  const per = amp / Math.sqrt(Math.max(1, notes.length));
  for (let k = 0; k < notes.length; k++) {
    addPianoNote(buf, startSec + k * 0.006, durSec, notes[k], per, wrap);
  }
}

/** Muted 1930s brass (trumpet / trombone / horn section stab): band-limited brass + formant filter. */
function addBrassNote(
  buf: Float32Array,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  wrap: boolean,
  muted = true,
  slideSemis = 0,
) {
  const f0 = midiToHz(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round((durSec + 0.12) * SR));
  const fFormant = makeBiquad("bp", muted ? Math.min(2800, f0 * 3.2) : Math.min(2200, f0 * 2.4), muted ? 2.4 : 1.3);
  const fLp = makeBiquad("lp", muted ? 3400 : 4400, 0.8);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const vibrato = t > 0.09 ? Math.sin(2 * Math.PI * 5.6 * t) * 0.007 * Math.min(1, (t - 0.09) * 6) : 0;
    const scoop = slideSemis !== 0 ? Math.pow(2, (slideSemis * Math.exp(-t * 28)) / 12) : 1;
    const f = f0 * scoop * (1 + vibrato);
    ph += (2 * Math.PI * f) / SR;
    // Additive brass harmonics (richer at attack, mellower on sustain)
    const bite = 0.55 + 0.45 * Math.exp(-t * 10);
    let raw = 0;
    for (let h = 1; h <= 7; h++) {
      if (f * h > SR * 0.4) break;
      raw += (Math.sin(ph * h) / Math.pow(h, 0.85)) * (h > 3 ? bite : 1);
    }
    const filtered = stepBiquad(fLp, raw * 0.42 + stepBiquad(fFormant, raw) * (muted ? 0.95 : 0.45));
    const att = Math.min(1, t / 0.022);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 28) : 1;
    const sustain = 0.78 + 0.22 * Math.exp(-t * 6);
    addSample(buf, start + i, filtered * att * sustain * rel * amp, wrap);
  }
}

/** 1930s swing clarinet (hollow odd harmonics + breathy attack). */
function addClarinetNote(buf: Float32Array, startSec: number, durSec: number, midi: number, amp: number, wrap: boolean, rng: Rng) {
  const f0 = midiToHz(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round((durSec + 0.09) * SR));
  const breathF = makeBiquad("bp", f0 * 2.2, 3.0);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const vib = t > 0.08 ? Math.sin(2 * Math.PI * 5.2 * t) * 0.006 : 0;
    ph += (2 * Math.PI * f0 * (1 + vib)) / SR;
    const sig =
      Math.sin(ph) * 0.72 +
      Math.sin(ph * 3) * 0.34 +
      Math.sin(ph * 5) * 0.14 +
      Math.sin(ph * 7) * 0.05 +
      stepBiquad(breathF, rng.signed()) * 0.07;
    const att = Math.min(1, t / 0.016);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 32) : 1;
    addSample(buf, start + i, sig * att * rel * amp * 0.75, wrap);
  }
}

/** Cabaret bandoneon / accordion chord for Tippi's tango. */
function addBandoneonChord(buf: Float32Array, startSec: number, durSec: number, notes: readonly number[], amp: number, wrap: boolean) {
  const per = amp / Math.sqrt(Math.max(1, notes.length));
  for (const m of notes) {
    const f0 = midiToHz(m);
    const start = Math.round(startSec * SR);
    const len = Math.max(1, Math.round((durSec + 0.1) * SR));
    const lp = makeBiquad("lp", 2600, 0.9);
    const w1 = (2 * Math.PI * f0 * 0.9965) / SR;
    const w2 = (2 * Math.PI * f0 * 1.0035) / SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let raw = 0;
      for (let h = 1; h <= 5; h++) raw += (Math.sin(w1 * i * h) + Math.sin(w2 * i * h)) / (h * 1.35);
      const att = Math.min(1, t / 0.018);
      const rel = t > durSec ? Math.exp(-(t - durSec) * 26) : 1;
      const swell = 0.8 + 0.2 * Math.sin(Math.min(1, t / Math.max(0.05, durSec)) * Math.PI);
      addSample(buf, start + i, stepBiquad(lp, raw) * att * rel * swell * per * 0.42, wrap);
    }
  }
}

/** Warm noir vibraphone note with gentle 4.8 Hz motor tremolo (Ivy / pickups). */
function addVibraphone(buf: Float32Array, startSec: number, durSec: number, midi: number, amp: number, wrap: boolean) {
  const f0 = midiToHz(midi);
  const start = Math.round(startSec * SR);
  const len = Math.max(1, Math.round((durSec + 0.4) * SR));
  const w = (2 * Math.PI * f0) / SR;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.004);
    const dec = Math.exp(-t * 2.4);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 8) : 1;
    const trem = 0.84 + 0.16 * Math.sin(2 * Math.PI * 4.8 * t);
    const sig = Math.sin(w * i) + 0.22 * Math.sin(w * i * 4) * Math.exp(-t * 24);
    addSample(buf, start + i, sig * att * dec * rel * trem * amp, wrap);
  }
}

/* ----------------------------------------------------------- swing percussion */

function addKick(buf: Float32Array, startSec: number, amp: number, wrap: boolean) {
  const start = Math.round(startSec * SR);
  const len = Math.round(0.18 * SR);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 46 + 76 * Math.exp(-t * 36);
    ph += (2 * Math.PI * f) / SR;
    const env = Math.exp(-t * 16) * Math.min(1, t / 0.003);
    addSample(buf, start + i, Math.sin(ph) * env * amp, wrap);
  }
}

function addBrushSnare(buf: Float32Array, startSec: number, amp: number, wrap: boolean, rng: Rng, crisp = false) {
  const start = Math.round(startSec * SR);
  const dur = crisp ? 0.11 : 0.14;
  const len = Math.round(dur * SR);
  const bp = makeBiquad("bp", crisp ? 3400 : 2800, crisp ? 1.0 : 0.8);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / (crisp ? 0.002 : 0.012)) * Math.exp(-t * (crisp ? 26 : 18));
    const tone = crisp ? Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 45) * 0.4 : 0;
    const s = stepBiquad(bp, rng.signed()) * 1.4 + tone;
    addSample(buf, start + i, s * env * amp, wrap);
  }
}

function addRide(buf: Float32Array, startSec: number, amp: number, wrap: boolean, rng: Rng, accent = false) {
  const start = Math.round(startSec * SR);
  const dur = accent ? 0.24 : 0.13;
  const len = Math.round(dur * SR);
  const hp = makeBiquad("hp", 5200, 0.9);
  const partials = [4120, 5630, 7290, 8810];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.002) * Math.exp(-t * (accent ? 11 : 22));
    let metal = 0;
    for (let k = 0; k < partials.length; k++) metal += Math.sin(2 * Math.PI * partials[k] * t) * 0.18;
    const sh = stepBiquad(hp, rng.signed()) * 0.75 + metal;
    addSample(buf, start + i, sh * env * amp, wrap);
  }
}

function addTom(buf: Float32Array, startSec: number, freq: number, amp: number, wrap: boolean) {
  const start = Math.round(startSec * SR);
  const len = Math.round(0.22 * SR);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = freq * (1 + 0.35 * Math.exp(-t * 28));
    ph += (2 * Math.PI * f) / SR;
    addSample(buf, start + i, Math.sin(ph) * Math.exp(-t * 14) * amp, wrap);
  }
}

function addClaveOrAnvil(buf: Float32Array, startSec: number, amp: number, wrap: boolean, anvil: boolean) {
  const start = Math.round(startSec * SR);
  const len = Math.round((anvil ? 0.24 : 0.055) * SR);
  const freqs = anvil ? [1180, 2110, 3260, 4690] : [2520, 3780];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t * (anvil ? 16 : 68));
    let s = 0;
    for (let k = 0; k < freqs.length; k++) s += Math.sin(2 * Math.PI * freqs[k] * t) / (k + 1);
    addSample(buf, start + i, s * env * amp, wrap);
  }
}

function addCrashCymbal(buf: Float32Array, startSec: number, durSec: number, amp: number, wrap: boolean, rng: Rng) {
  const start = Math.round(startSec * SR);
  const len = Math.round(durSec * SR);
  const hp = makeBiquad("hp", 3600, 0.7);
  const bp = makeBiquad("bp", 6800, 1.2);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * (4.2 / Math.max(0.3, durSec)));
    const n = rng.signed();
    const sig = stepBiquad(hp, n) * 0.65 + stepBiquad(bp, n) * 0.8;
    addSample(buf, start + i, sig * env * amp, wrap);
  }
}

/* ----------------------------------------------------------- reverb & mastering */

/** Warm 1930s parlor room reverb with exact wraparound support for seamless loops. */
function applyRoomReverb(buf: Float32Array, wet: number, wrap: boolean): Float32Array {
  if (wet <= 0) return buf;
  const taps = [
    { d: 1361, g: 0.42 },
    { d: 1997, g: 0.34 },
    { d: 2801, g: 0.26 },
    { d: 3911, g: 0.18 },
    { d: 5279, g: 0.12 },
  ];
  const n = buf.length;
  const rev = new Float32Array(n);
  const passes = wrap ? 2 : 1;
  const state = new Float32Array(n);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < n; i++) {
      let acc = 0;
      for (const tap of taps) {
        const j = wrap ? (i - tap.d + n) % n : i - tap.d;
        if (j >= 0) acc += (buf[j] + state[j] * 0.32) * tap.g;
      }
      state[i] = acc;
      if (p === passes - 1) rev[i] = acc;
    }
  }
  const lp = makeBiquad("lp", 4800, 0.7);
  // Warm up filter on wrapped tail
  if (wrap) {
    for (let i = Math.max(0, n - 1024); i < n; i++) stepBiquad(lp, rev[i]);
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf[i] + stepBiquad(lp, rev[i]) * wet;
  return out;
}

/**
 * Vintage 1935 optical-film master bus:
 * 25 Hz DC-blocking HPF, warm 9.5 kHz LPF, soft tanh saturation, normalized to -1.8 dBFS (~0.81).
 */
function masterAudio(src: Float32Array, isLoop: boolean): Float32Array {
  const n = src.length;
  const hp = makeBiquad("hp", 25, 0.707);
  const lp = makeBiquad("lp", 9400, 0.707);
  if (isLoop) {
    for (let i = Math.max(0, n - 2048); i < n; i++) {
      stepBiquad(lp, stepBiquad(hp, src[i]));
    }
  }
  const filt = new Float32Array(n);
  let peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const v = stepBiquad(lp, stepBiquad(hp, src[i]));
    filt[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  // Drive gently into soft saturation then normalize to -1.8 dBFS (0.812)
  const targetPeak = 0.812;
  const gain = peak > 0.001 ? Math.min(2.2, 0.92 / peak) : 1;
  let postPeak = 1e-6;
  for (let i = 0; i < n; i++) {
    const s = Math.tanh(filt[i] * gain * 1.15);
    filt[i] = s;
    const a = Math.abs(s);
    if (a > postPeak) postPeak = a;
  }
  const finalGain = targetPeak / postPeak;
  for (let i = 0; i < n; i++) filt[i] *= finalGain;

  if (!isLoop) {
    // 4 ms cosine fade-in & fade-out on one-shots to eliminate clicks
    const fade = Math.min(Math.floor(n / 4), Math.round(0.004 * SR));
    for (let i = 0; i < fade; i++) {
      const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
      filt[i] *= w;
      filt[n - 1 - i] *= w;
    }
    return filt;
  }

  // Wrap 100 ms circular pre-roll & post-roll around exact periodic loop L for cross-browser gapless MP3
  const pad = Math.round(LOOP_PAD_SEC * SR);
  const padded = new Float32Array(n + pad * 2);
  for (let i = 0; i < pad; i++) padded[i] = filt[(n - pad + i + n) % n];
  padded.set(filt, pad);
  for (let i = 0; i < pad; i++) padded[pad + n + i] = filt[i % n];
  return padded;
}

/* ----------------------------------------------------------- 12 period music loops */

interface LoopSpec {
  id: MusicTrackId;
  style: "stride" | "bigband" | "alley" | "latin" | "tango" | "ballroom" | "chase" | "industrial" | "noir" | "finale" | "labyrinth" | "dawn";
  swing: number; // 0 = straight, 0.16 = classic swing 8th offset
  chords: readonly { root: number; walk: readonly number[]; notes: readonly number[] }[];
  melody: readonly { beat: number; midi: number; dur: number }[];
  hornHits?: readonly { beat: number; notes: readonly number[]; dur: number }[];
  wet: number;
}

const LOOP_SPECS: Record<MusicTrackId, LoopSpec> = {
  "music-title.mp3": {
    id: "music-title.mp3",
    style: "stride",
    swing: 0.15,
    wet: 0.24,
    // Warm F major / D7 / Gm7 / C9 1935 speakeasy lounge stride (8 bars)
    chords: [
      { root: 41, walk: [41, 45, 48, 46], notes: [60, 65, 69, 74] }, // F6
      { root: 38, walk: [38, 42, 45, 44], notes: [60, 62, 66, 69] }, // D7
      { root: 43, walk: [43, 46, 50, 48], notes: [58, 62, 65, 67] }, // Gm7
      { root: 36, walk: [36, 40, 43, 46], notes: [58, 62, 64, 67] }, // C9
      { root: 41, walk: [41, 45, 48, 50], notes: [60, 65, 69, 72] }, // Fmaj7
      { root: 46, walk: [46, 50, 53, 52], notes: [62, 65, 68, 70] }, // Bb7
      { root: 41, walk: [41, 44, 43, 42], notes: [60, 65, 69, 74] }, // F6 -> D7
      { root: 43, walk: [43, 46, 36, 40], notes: [58, 62, 64, 67] }, // Gm7 -> C7
    ],
    melody: [
      { beat: 0, midi: 77, dur: 0.7 }, { beat: 1.5, midi: 74, dur: 0.45 }, { beat: 2, midi: 72, dur: 0.9 },
      { beat: 4, midi: 74, dur: 0.6 }, { beat: 5, midi: 72, dur: 0.45 }, { beat: 6, midi: 69, dur: 1.1 },
      { beat: 8.5, midi: 70, dur: 0.5 }, { beat: 9.5, midi: 74, dur: 0.5 }, { beat: 10.5, midi: 77, dur: 0.9 },
      { beat: 12, midi: 76, dur: 0.6 }, { beat: 13.5, midi: 74, dur: 0.5 }, { beat: 14, midi: 72, dur: 1.4 },
      { beat: 16, midi: 77, dur: 0.6 }, { beat: 17, midi: 81, dur: 0.8 }, { beat: 18.5, midi: 79, dur: 0.6 },
      { beat: 20, midi: 77, dur: 0.7 }, { beat: 21.5, midi: 74, dur: 0.5 }, { beat: 22, midi: 70, dur: 1.2 },
      { beat: 24.5, midi: 72, dur: 0.5 }, { beat: 25.5, midi: 74, dur: 0.5 }, { beat: 26.5, midi: 77, dur: 0.8 },
      { beat: 28, midi: 74, dur: 0.6 }, { beat: 29.5, midi: 72, dur: 0.5 }, { beat: 30, midi: 69, dur: 1.2 },
    ],
  },
  "music-bertie.mp3": {
    id: "music-bertie.mp3",
    style: "bigband",
    swing: 0.16,
    wet: 0.22,
    // Bustling Bb major big-band swing (8 bars)
    chords: [
      { root: 46, walk: [46, 50, 53, 55], notes: [62, 65, 67, 70] }, // Bb6
      { root: 43, walk: [43, 46, 50, 49], notes: [62, 65, 67, 70] }, // Gm7
      { root: 48, walk: [48, 51, 55, 54], notes: [63, 67, 70, 72] }, // Cm7
      { root: 41, walk: [41, 45, 48, 47], notes: [63, 65, 69, 72] }, // F7
      { root: 46, walk: [46, 50, 53, 56], notes: [62, 65, 68, 70] }, // Bb7
      { root: 39, walk: [39, 43, 46, 48], notes: [63, 67, 70, 72] }, // Eb6
      { root: 46, walk: [46, 43, 48, 41], notes: [62, 65, 69, 70] }, // Bb -> F7
      { root: 41, walk: [41, 45, 48, 45], notes: [63, 67, 69, 72] }, // F9 turnaround
    ],
    melody: [
      { beat: 0, midi: 74, dur: 0.45 }, { beat: 1, midi: 77, dur: 0.45 }, { beat: 2, midi: 82, dur: 0.8 }, { beat: 3.5, midi: 79, dur: 0.4 },
      { beat: 4, midi: 77, dur: 0.6 }, { beat: 5.5, midi: 74, dur: 0.45 }, { beat: 6, midi: 70, dur: 1.0 },
      { beat: 8, midi: 72, dur: 0.45 }, { beat: 9, midi: 75, dur: 0.45 }, { beat: 10, midi: 79, dur: 0.7 }, { beat: 11.5, midi: 77, dur: 0.4 },
      { beat: 12, midi: 75, dur: 0.5 }, { beat: 13, midi: 74, dur: 0.45 }, { beat: 14, midi: 72, dur: 1.2 },
      { beat: 16, midi: 74, dur: 0.45 }, { beat: 17, midi: 77, dur: 0.45 }, { beat: 18, midi: 80, dur: 0.75 }, { beat: 19.5, midi: 79, dur: 0.4 },
      { beat: 20, midi: 79, dur: 0.7 }, { beat: 21.5, midi: 75, dur: 0.45 }, { beat: 22, midi: 70, dur: 1.0 },
      { beat: 24.5, midi: 74, dur: 0.45 }, { beat: 25.5, midi: 77, dur: 0.45 }, { beat: 26.5, midi: 79, dur: 0.7 },
      { beat: 28, midi: 77, dur: 0.5 }, { beat: 29.5, midi: 74, dur: 0.45 }, { beat: 30, midi: 70, dur: 1.3 },
    ],
    hornHits: [
      { beat: 2.5, notes: [62, 67, 70], dur: 0.35 },
      { beat: 6.5, notes: [62, 65, 70], dur: 0.35 },
      { beat: 14.5, notes: [63, 69, 72], dur: 0.45 },
      { beat: 22.5, notes: [63, 67, 70], dur: 0.35 },
      { beat: 30.5, notes: [63, 69, 74], dur: 0.5 },
    ],
  },
  "music-charlie.mp3": {
    id: "music-charlie.mp3",
    style: "alley",
    swing: 0.17,
    wet: 0.2,
    // Mischievous G minor alley-cat swing (8 bars)
    chords: [
      { root: 43, walk: [43, 46, 50, 52], notes: [58, 62, 64, 67] }, // Gm6
      { root: 43, walk: [43, 50, 49, 48], notes: [58, 62, 65, 67] }, // Gm7
      { root: 48, walk: [48, 51, 55, 54], notes: [60, 63, 67, 70] }, // Cm7
      { root: 38, walk: [38, 42, 45, 48], notes: [60, 63, 66, 69] }, // D7b9
      { root: 43, walk: [43, 46, 50, 51], notes: [58, 62, 64, 67] }, // Gm6
      { root: 44, walk: [44, 48, 51, 50], notes: [60, 63, 66, 68] }, // Ab7 (tritone sub)
      { root: 48, walk: [48, 51, 38, 42], notes: [60, 63, 67, 70] }, // Cm7 -> D7
      { root: 38, walk: [38, 45, 44, 42], notes: [60, 63, 66, 70] }, // D7alt
    ],
    melody: [
      { beat: 0, midi: 74, dur: 0.4 }, { beat: 0.5, midi: 75, dur: 0.4 }, { beat: 1, midi: 74, dur: 0.4 }, { beat: 2, midi: 70, dur: 0.7 },
      { beat: 4, midi: 67, dur: 0.5 }, { beat: 5, midi: 70, dur: 0.5 }, { beat: 6, midi: 73, dur: 0.6 }, { beat: 7, midi: 74, dur: 0.6 },
      { beat: 8, midi: 79, dur: 0.6 }, { beat: 9.5, midi: 75, dur: 0.45 }, { beat: 10.5, midi: 72, dur: 0.8 },
      { beat: 12, midi: 75, dur: 0.5 }, { beat: 13.5, midi: 74, dur: 0.45 }, { beat: 14, midi: 72, dur: 0.9 },
      { beat: 16, midi: 74, dur: 0.4 }, { beat: 17, midi: 77, dur: 0.5 }, { beat: 18, midi: 79, dur: 0.7 },
      { beat: 20, midi: 78, dur: 0.6 }, { beat: 21.5, midi: 75, dur: 0.45 }, { beat: 22, midi: 72, dur: 0.9 },
      { beat: 24.5, midi: 75, dur: 0.45 }, { beat: 25.5, midi: 74, dur: 0.45 }, { beat: 26.5, midi: 70, dur: 0.7 },
      { beat: 28, midi: 69, dur: 0.45 }, { beat: 29, midi: 70, dur: 0.45 }, { beat: 30, midi: 66, dur: 1.1 },
    ],
  },
  "music-desi.mp3": {
    id: "music-desi.mp3",
    style: "latin",
    swing: 0.02,
    wet: 0.21,
    // Uptempo C minor 1930s Latin-jazz rooftop mambo-swing (8 bars)
    chords: [
      { root: 48, walk: [48, 48, 55, 51], notes: [60, 63, 67, 69] }, // Cm6
      { root: 41, walk: [41, 41, 48, 44], notes: [60, 63, 65, 68] }, // Fm7
      { root: 43, walk: [43, 43, 50, 47], notes: [59, 62, 65, 68] }, // G7b9
      { root: 48, walk: [48, 51, 55, 53], notes: [60, 63, 67, 69] }, // Cm6
      { root: 44, walk: [44, 44, 51, 48], notes: [60, 63, 66, 68] }, // Ab7
      { root: 43, walk: [43, 43, 50, 47], notes: [59, 62, 65, 67] }, // G7
      { root: 48, walk: [48, 50, 51, 53], notes: [60, 63, 67, 70] }, // Cm7
      { root: 43, walk: [43, 47, 50, 53], notes: [59, 62, 65, 68] }, // G7b9
    ],
    melody: [
      { beat: 0, midi: 72, dur: 0.4 }, { beat: 1, midi: 75, dur: 0.4 }, { beat: 1.5, midi: 79, dur: 0.8 }, { beat: 3, midi: 77, dur: 0.4 },
      { beat: 4, midi: 75, dur: 0.4 }, { beat: 5, midi: 72, dur: 0.4 }, { beat: 5.5, midi: 68, dur: 0.9 },
      { beat: 8, midi: 71, dur: 0.4 }, { beat: 9, midi: 74, dur: 0.4 }, { beat: 9.5, midi: 77, dur: 0.8 }, { beat: 11, midi: 75, dur: 0.4 },
      { beat: 12, midi: 72, dur: 1.1 }, { beat: 14, midi: 79, dur: 0.45 }, { beat: 15, midi: 77, dur: 0.45 },
      { beat: 16, midi: 75, dur: 0.6 }, { beat: 17.5, midi: 72, dur: 0.6 }, { beat: 19, midi: 75, dur: 0.45 },
      { beat: 20, midi: 74, dur: 0.8 }, { beat: 21.5, midi: 71, dur: 0.8 },
      { beat: 24, midi: 72, dur: 0.4 }, { beat: 25, midi: 75, dur: 0.4 }, { beat: 26, midi: 79, dur: 0.6 }, { beat: 27, midi: 80, dur: 0.6 },
      { beat: 28, midi: 79, dur: 0.4 }, { beat: 29, midi: 77, dur: 0.4 }, { beat: 30, midi: 74, dur: 1.1 },
    ],
  },
  "music-tippi.mp3": {
    id: "music-tippi.mp3",
    style: "tango",
    swing: 0.03,
    wet: 0.25,
    // Sultry A minor 1930s cabaret tango (8 bars)
    chords: [
      { root: 45, walk: [45, 45, 52, 48], notes: [57, 60, 64, 69] }, // Am
      { root: 44, walk: [44, 44, 52, 47], notes: [56, 59, 64, 68] }, // E7/G#
      { root: 43, walk: [43, 43, 50, 47], notes: [57, 60, 64, 67] }, // Am/G
      { root: 42, walk: [42, 42, 49, 45], notes: [57, 60, 63, 66] }, // F#dim7
      { root: 41, walk: [41, 41, 48, 45], notes: [57, 60, 64, 65] }, // Fmaj7
      { root: 38, walk: [38, 38, 45, 41], notes: [57, 60, 62, 65] }, // Dm7
      { root: 40, walk: [40, 44, 47, 50], notes: [56, 59, 62, 64] }, // E7
      { root: 40, walk: [40, 47, 44, 40], notes: [56, 60, 62, 68] }, // E7b9
    ],
    melody: [
      { beat: 0, midi: 76, dur: 1.2 }, { beat: 1.5, midi: 77, dur: 0.4 }, { beat: 2, midi: 76, dur: 0.4 }, { beat: 2.5, midi: 72, dur: 0.9 },
      { beat: 4, midi: 71, dur: 1.3 }, { beat: 6, midi: 74, dur: 0.7 }, { beat: 7, midi: 71, dur: 0.7 },
      { beat: 8, midi: 72, dur: 1.2 }, { beat: 9.5, midi: 74, dur: 0.4 }, { beat: 10, midi: 72, dur: 0.4 }, { beat: 10.5, midi: 69, dur: 0.9 },
      { beat: 12, midi: 68, dur: 1.4 }, { beat: 14.5, midi: 71, dur: 0.6 }, { beat: 15.5, midi: 76, dur: 0.5 },
      { beat: 16, midi: 81, dur: 1.2 }, { beat: 17.5, midi: 79, dur: 0.4 }, { beat: 18, midi: 77, dur: 0.4 }, { beat: 18.5, midi: 76, dur: 1.0 },
      { beat: 20, midi: 74, dur: 1.2 }, { beat: 22, midi: 77, dur: 0.8 }, { beat: 23, midi: 74, dur: 0.7 },
      { beat: 24, midi: 76, dur: 0.9 }, { beat: 25.5, midi: 74, dur: 0.4 }, { beat: 26, midi: 72, dur: 0.4 }, { beat: 26.5, midi: 71, dur: 1.0 },
      { beat: 28, midi: 68, dur: 0.8 }, { beat: 29.5, midi: 71, dur: 0.5 }, { beat: 30.5, midi: 76, dur: 1.0 },
    ],
  },
  "music-bessie.mp3": {
    id: "music-bessie.mp3",
    style: "ballroom",
    swing: 0.14,
    wet: 0.24,
    // Heavy F minor Art Deco ballroom jump-swing (8 bars)
    chords: [
      { root: 41, walk: [41, 44, 48, 50], notes: [56, 60, 62, 65] }, // Fm6
      { root: 41, walk: [41, 44, 48, 46], notes: [56, 60, 63, 65] }, // Fm7
      { root: 46, walk: [46, 49, 53, 52], notes: [58, 61, 65, 68] }, // Bbm7
      { root: 48, walk: [48, 52, 55, 53], notes: [58, 61, 64, 67] }, // C7b9
      { root: 41, walk: [41, 44, 48, 51], notes: [56, 60, 62, 65] }, // Fm6
      { root: 49, walk: [49, 53, 56, 55], notes: [61, 65, 68, 71] }, // Db7
      { root: 48, walk: [48, 52, 55, 58], notes: [58, 64, 67, 70] }, // C7
      { root: 48, walk: [48, 46, 44, 43], notes: [58, 61, 64, 67] }, // C7alt
    ],
    melody: [
      { beat: 0, midi: 72, dur: 0.5 }, { beat: 1, midi: 75, dur: 0.45 }, { beat: 2, midi: 77, dur: 0.9 },
      { beat: 4.5, midi: 75, dur: 0.45 }, { beat: 5.5, midi: 72, dur: 0.45 }, { beat: 6.5, midi: 68, dur: 0.9 },
      { beat: 8, midi: 70, dur: 0.5 }, { beat: 9, midi: 73, dur: 0.45 }, { beat: 10, midi: 77, dur: 0.9 },
      { beat: 12, midi: 76, dur: 0.6 }, { beat: 13.5, midi: 73, dur: 0.45 }, { beat: 14, midi: 70, dur: 1.0 },
      { beat: 16, midi: 72, dur: 0.5 }, { beat: 17, midi: 77, dur: 0.5 }, { beat: 18, midi: 80, dur: 0.8 },
      { beat: 20, midi: 79, dur: 0.5 }, { beat: 21, midi: 77, dur: 0.5 }, { beat: 22, midi: 75, dur: 1.0 },
      { beat: 24.5, midi: 76, dur: 0.5 }, { beat: 25.5, midi: 79, dur: 0.5 }, { beat: 26.5, midi: 82, dur: 0.8 },
      { beat: 28, midi: 79, dur: 0.5 }, { beat: 29.5, midi: 76, dur: 0.45 }, { beat: 30, midi: 72, dur: 1.2 },
    ],
    hornHits: [
      { beat: 0, notes: [56, 60, 65], dur: 0.3 },
      { beat: 3.5, notes: [56, 60, 65], dur: 0.35 },
      { beat: 11.5, notes: [58, 64, 67], dur: 0.4 },
      { beat: 20, notes: [61, 65, 68], dur: 0.4 },
      { beat: 28.5, notes: [58, 64, 70], dur: 0.45 },
    ],
  },
  "music-chase.mp3": {
    id: "music-chase.mp3",
    style: "chase",
    swing: 0.12,
    wet: 0.18,
    // Blistering 192 BPM D minor hot-jazz chase (8 bars)
    chords: [
      { root: 38, walk: [38, 41, 45, 48], notes: [62, 65, 69, 72] }, // Dm7
      { root: 38, walk: [38, 45, 44, 43], notes: [62, 65, 69, 71] }, // Dm6
      { root: 43, walk: [43, 46, 50, 48], notes: [62, 65, 67, 70] }, // Gm7
      { root: 45, walk: [45, 49, 52, 55], notes: [61, 64, 67, 70] }, // A7b9
      { root: 38, walk: [38, 41, 45, 47], notes: [62, 65, 69, 72] }, // Dm7
      { root: 46, walk: [46, 50, 53, 52], notes: [62, 65, 68, 70] }, // Bb7
      { root: 45, walk: [45, 49, 52, 50], notes: [61, 64, 67, 69] }, // A7
      { root: 45, walk: [45, 43, 41, 40], notes: [61, 64, 67, 70] }, // A7alt
    ],
    melody: [
      { beat: 0, midi: 74, dur: 0.35 }, { beat: 0.5, midi: 77, dur: 0.35 }, { beat: 1, midi: 81, dur: 0.35 }, { beat: 1.5, midi: 80, dur: 0.35 }, { beat: 2, midi: 81, dur: 0.6 }, { beat: 3, midi: 77, dur: 0.4 },
      { beat: 4, midi: 74, dur: 0.4 }, { beat: 5, midi: 76, dur: 0.4 }, { beat: 6, midi: 77, dur: 0.4 }, { beat: 7, midi: 79, dur: 0.5 },
      { beat: 8, midi: 82, dur: 0.45 }, { beat: 9, midi: 81, dur: 0.4 }, { beat: 10, midi: 79, dur: 0.45 }, { beat: 11, midi: 77, dur: 0.4 },
      { beat: 12, midi: 76, dur: 0.45 }, { beat: 13, midi: 73, dur: 0.45 }, { beat: 14, midi: 76, dur: 0.8 },
      { beat: 16, midi: 74, dur: 0.35 }, { beat: 16.5, midi: 77, dur: 0.35 }, { beat: 17, midi: 81, dur: 0.4 }, { beat: 18, midi: 86, dur: 0.7 }, { beat: 19.5, midi: 84, dur: 0.4 },
      { beat: 20, midi: 82, dur: 0.5 }, { beat: 21, midi: 80, dur: 0.5 }, { beat: 22, midi: 77, dur: 0.8 },
      { beat: 24, midi: 76, dur: 0.4 }, { beat: 25, midi: 79, dur: 0.4 }, { beat: 26, midi: 82, dur: 0.6 }, { beat: 27, midi: 81, dur: 0.4 },
      { beat: 28, midi: 79, dur: 0.4 }, { beat: 29, midi: 76, dur: 0.4 }, { beat: 30, midi: 73, dur: 0.9 },
    ],
    hornHits: [
      { beat: 0, notes: [62, 65, 69], dur: 0.28 },
      { beat: 4, notes: [62, 65, 69], dur: 0.28 },
      { beat: 12, notes: [61, 64, 67], dur: 0.32 },
      { beat: 18, notes: [62, 65, 74], dur: 0.35 },
      { beat: 28, notes: [61, 67, 70], dur: 0.4 },
    ],
  },
  "music-harry.mp3": {
    id: "music-harry.mp3",
    style: "industrial",
    swing: 0.06,
    wet: 0.2,
    // Gritty E minor industrial stomp-swing with metallic anvil beats 2 & 4 (8 bars)
    chords: [
      { root: 40, walk: [40, 43, 47, 46], notes: [55, 59, 62, 64] }, // Em7
      { root: 40, walk: [40, 47, 45, 43], notes: [55, 59, 61, 64] }, // Em6
      { root: 45, walk: [45, 48, 52, 50], notes: [57, 60, 64, 67] }, // Am7
      { root: 47, walk: [47, 51, 54, 52], notes: [57, 60, 63, 66] }, // B7b9
      { root: 40, walk: [40, 43, 47, 48], notes: [55, 59, 62, 64] }, // Em7
      { root: 48, walk: [48, 52, 55, 54], notes: [58, 60, 64, 67] }, // C7
      { root: 47, walk: [47, 51, 54, 57], notes: [57, 63, 66, 69] }, // B7
      { root: 40, walk: [40, 47, 46, 45], notes: [55, 59, 62, 64] }, // Em turnaround
    ],
    melody: [
      { beat: 0, midi: 64, dur: 0.5 }, { beat: 1, midi: 67, dur: 0.4 }, { beat: 2, midi: 70, dur: 0.6 }, { beat: 3, midi: 71, dur: 0.6 },
      { beat: 4.5, midi: 70, dur: 0.45 }, { beat: 5.5, midi: 67, dur: 0.45 }, { beat: 6.5, midi: 64, dur: 0.9 },
      { beat: 8, midi: 69, dur: 0.5 }, { beat: 9, midi: 72, dur: 0.5 }, { beat: 10, midi: 75, dur: 0.7 },
      { beat: 12, midi: 74, dur: 0.5 }, { beat: 13.5, midi: 71, dur: 0.45 }, { beat: 14, midi: 69, dur: 0.9 },
      { beat: 16, midi: 71, dur: 0.5 }, { beat: 17, midi: 74, dur: 0.5 }, { beat: 18, midi: 76, dur: 0.8 },
      { beat: 20, midi: 75, dur: 0.6 }, { beat: 21.5, midi: 72, dur: 0.5 }, { beat: 22, midi: 70, dur: 0.9 },
      { beat: 24, midi: 71, dur: 0.6 }, { beat: 25.5, midi: 69, dur: 0.5 }, { beat: 26.5, midi: 66, dur: 0.8 },
      { beat: 28, midi: 67, dur: 0.5 }, { beat: 29, midi: 66, dur: 0.5 }, { beat: 30, midi: 64, dur: 1.1 },
    ],
  },
  "music-ivy.mp3": {
    id: "music-ivy.mp3",
    style: "noir",
    swing: 0.14,
    wet: 0.32,
    // Smokey G# minor noir harbor ballad (4 bars @ 116 BPM)
    chords: [
      { root: 44, walk: [44, 47, 51, 50], notes: [59, 63, 66, 70] }, // G#m9
      { root: 49, walk: [49, 52, 56, 54], notes: [61, 64, 68, 71] }, // C#m7
      { root: 45, walk: [45, 49, 52, 51], notes: [61, 64, 67, 69] }, // A7 (tritone sub)
      { root: 39, walk: [39, 43, 46, 49], notes: [58, 61, 63, 67] }, // D#7b9
    ],
    melody: [
      { beat: 0.5, midi: 75, dur: 1.2 }, { beat: 2, midi: 73, dur: 0.5 }, { beat: 2.5, midi: 71, dur: 1.1 },
      { beat: 4.5, midi: 73, dur: 1.0 }, { beat: 6, midi: 71, dur: 0.5 }, { beat: 6.5, midi: 68, dur: 1.2 },
      { beat: 8.5, midi: 71, dur: 0.8 }, { beat: 9.5, midi: 73, dur: 0.6 }, { beat: 10.5, midi: 75, dur: 1.1 },
      { beat: 12.5, midi: 73, dur: 0.7 }, { beat: 13.5, midi: 70, dur: 0.6 }, { beat: 14.5, midi: 67, dur: 1.2 },
    ],
  },
  "music-kewpie.mp3": {
    id: "music-kewpie.mp3",
    style: "finale",
    swing: 0.14,
    wet: 0.24,
    // Grand B minor theatrical big-band finale (8 bars)
    chords: [
      { root: 47, walk: [47, 50, 54, 57], notes: [62, 66, 69, 71] }, // Bm7
      { root: 47, walk: [47, 54, 53, 52], notes: [62, 66, 68, 71] }, // Bm6
      { root: 40, walk: [40, 43, 47, 50], notes: [62, 64, 67, 71] }, // Em7
      { root: 42, walk: [42, 46, 49, 52], notes: [61, 64, 66, 70] }, // F#7
      { root: 43, walk: [43, 47, 50, 53], notes: [62, 65, 67, 71] }, // G7
      { root: 42, walk: [42, 46, 49, 51], notes: [61, 64, 67, 70] }, // F#7b9
      { root: 47, walk: [47, 50, 40, 43], notes: [62, 66, 69, 71] }, // Bm -> Em
      { root: 42, walk: [42, 49, 46, 42], notes: [61, 64, 67, 70] }, // F#7alt
    ],
    melody: [
      { beat: 0, midi: 74, dur: 0.45 }, { beat: 1, midi: 78, dur: 0.45 }, { beat: 2, midi: 83, dur: 0.9 }, { beat: 3.5, midi: 81, dur: 0.4 },
      { beat: 4, midi: 78, dur: 0.5 }, { beat: 5, midi: 76, dur: 0.45 }, { beat: 6, midi: 74, dur: 1.0 },
      { beat: 8, midi: 76, dur: 0.45 }, { beat: 9, midi: 79, dur: 0.45 }, { beat: 10, midi: 83, dur: 0.8 },
      { beat: 12, midi: 82, dur: 0.5 }, { beat: 13.5, midi: 78, dur: 0.45 }, { beat: 14, midi: 76, dur: 1.1 },
      { beat: 16, midi: 79, dur: 0.5 }, { beat: 17, midi: 83, dur: 0.5 }, { beat: 18, midi: 86, dur: 0.8 },
      { beat: 20, midi: 85, dur: 0.5 }, { beat: 21, midi: 82, dur: 0.5 }, { beat: 22, midi: 78, dur: 1.0 },
      { beat: 24, midi: 74, dur: 0.45 }, { beat: 25, midi: 76, dur: 0.45 }, { beat: 26, midi: 79, dur: 0.6 }, { beat: 27, midi: 78, dur: 0.45 },
      { beat: 28, midi: 76, dur: 0.45 }, { beat: 29.5, midi: 73, dur: 0.45 }, { beat: 30, midi: 70, dur: 1.2 },
    ],
    hornHits: [
      { beat: 0, notes: [62, 66, 71], dur: 0.35 },
      { beat: 6.5, notes: [62, 66, 69], dur: 0.35 },
      { beat: 12, notes: [61, 66, 70], dur: 0.4 },
      { beat: 18, notes: [62, 67, 74], dur: 0.45 },
      { beat: 28, notes: [61, 67, 70], dur: 0.5 },
    ],
  },
  "music-labyrinth.mp3": {
    id: "music-labyrinth.mp3",
    style: "labyrinth",
    swing: 0,
    wet: 0.42,
    // Quiet below-deck ocean swell + distant muffled chords + soft foghorn (4 bars @ 84 BPM)
    chords: [
      { root: 36, walk: [36, 36, 36, 36], notes: [55, 60, 63] }, // Cm
      { root: 35, walk: [35, 35, 35, 35], notes: [55, 59, 62] }, // G/B
      { root: 34, walk: [34, 34, 34, 34], notes: [53, 58, 62] }, // Bb
      { root: 33, walk: [33, 33, 33, 33], notes: [53, 57, 60] }, // F/A
    ],
    melody: [
      { beat: 1, midi: 72, dur: 1.8 }, { beat: 5, midi: 71, dur: 1.8 },
      { beat: 9, midi: 70, dur: 1.8 }, { beat: 13, midi: 69, dur: 2.0 },
    ],
  },
  "music-ending.mp3": {
    id: "music-ending.mp3",
    style: "dawn",
    swing: 0.08,
    wet: 0.34,
    // Bittersweet warm F major-7th solo dawn stride piano + gentle harbor waves (4 bars @ 96 BPM)
    chords: [
      { root: 41, walk: [41, 48, 45, 48], notes: [60, 64, 69, 72] }, // Fmaj7
      { root: 38, walk: [38, 45, 41, 45], notes: [60, 64, 65, 69] }, // Dm9
      { root: 46, walk: [46, 53, 50, 53], notes: [62, 65, 69, 72] }, // Bbmaj9
      { root: 36, walk: [36, 43, 40, 43], notes: [60, 62, 64, 67] }, // C6/9
    ],
    melody: [
      { beat: 0, midi: 76, dur: 1.4 }, { beat: 2, midi: 74, dur: 0.7 }, { beat: 3, midi: 72, dur: 0.9 },
      { beat: 4, midi: 76, dur: 1.4 }, { beat: 6, midi: 74, dur: 0.8 }, { beat: 7, midi: 69, dur: 1.0 },
      { beat: 8, midi: 74, dur: 1.2 }, { beat: 10, midi: 72, dur: 0.7 }, { beat: 11, midi: 69, dur: 0.9 },
      { beat: 12, midi: 72, dur: 1.6 }, { beat: 14.5, midi: 69, dur: 1.3 },
    ],
  },
};

function renderMusicLoop(id: MusicTrackId): Float32Array {
  const meta = MUSIC_MANIFEST[id];
  const spec = LOOP_SPECS[id];
  const rng = new Rng(id);
  const beatSec = 60 / meta.bpm;
  const totalSamples = Math.round(meta.loopDuration * SR);
  const buf = new Float32Array(totalSamples);
  const swingTime = (beat: number) => {
    const whole = Math.floor(beat);
    const frac = beat - whole;
    if (frac >= 0.45 && frac <= 0.55) return (whole + 0.5 + spec.swing) * beatSec;
    return beat * beatSec;
  };

  // Ambient ocean/harbor wash for Labyrinth & Dawn Ending
  if (spec.style === "labyrinth" || spec.style === "dawn") {
    const lp = makeBiquad("lp", spec.style === "labyrinth" ? 520 : 880, 0.7);
    const vol = spec.style === "labyrinth" ? 0.14 : 0.06;
    for (let i = 0; i < totalSamples; i++) {
      const cyc = (i / totalSamples) * Math.PI * 2;
      const swell = 0.55 + 0.45 * Math.sin(cyc * 2);
      buf[i] += stepBiquad(lp, rng.signed()) * swell * vol;
    }
    if (spec.style === "labyrinth") {
      // Distant soft harbor foghorn on bar 1
      addBrassNote(buf, 0.3, 2.2, 36, 0.22, true, false);
      addBrassNote(buf, 0.3, 2.2, 43, 0.12, true, false);
    }
  }

  for (let bar = 0; bar < meta.bars; bar++) {
    const ch = spec.chords[bar % spec.chords.length];
    const barBeat = bar * 4;

    if (spec.style === "labyrinth") {
      // Distant muted ballroom piano echo on beat 1 of each bar
      addPianoChord(buf, barBeat * beatSec, beatSec * 3.4, ch.notes, 0.18, true);
      continue;
    }

    if (spec.style === "dawn") {
      // Gentle arpeggiated solo stride piano
      addPianoNote(buf, barBeat * beatSec, beatSec * 1.8, ch.root, 0.28, true, 0.0012);
      addPianoChord(buf, (barBeat + 1) * beatSec, beatSec * 1.1, ch.notes, 0.2, true);
      addPianoNote(buf, (barBeat + 2) * beatSec, beatSec * 1.8, ch.walk[2], 0.24, true, 0.0012);
      addPianoChord(buf, (barBeat + 3) * beatSec, beatSec * 1.0, ch.notes, 0.18, true);
      continue;
    }

    // 1. Walking upright double bass (beats 0, 1, 2, 3)
    for (let b = 0; b < 4; b++) {
      const t = (barBeat + b) * beatSec;
      const note = ch.walk[b % ch.walk.length];
      const dur = spec.style === "tango" ? beatSec * 0.55 : beatSec * 0.88;
      addUprightBass(buf, t, dur, note, spec.style === "ballroom" || spec.style === "finale" ? 0.36 : 0.3, true);
    }

    // 2. Comping (stride piano / bandoneon / vibraphone)
    if (spec.style === "tango") {
      addBandoneonChord(buf, barBeat * beatSec, beatSec * 0.65, ch.notes, 0.32, true);
      addBandoneonChord(buf, (barBeat + 1.5) * beatSec, beatSec * 0.4, ch.notes, 0.24, true);
      addBandoneonChord(buf, (barBeat + 2) * beatSec, beatSec * 0.5, ch.notes, 0.26, true);
      addBandoneonChord(buf, (barBeat + 3) * beatSec, beatSec * 0.35, ch.notes, 0.22, true);
    } else if (spec.style === "noir") {
      addVibraphone(buf, barBeat * beatSec, beatSec * 2.2, ch.notes[0], 0.18, true);
      addVibraphone(buf, (barBeat + 0.12) * beatSec, beatSec * 2.1, ch.notes[1], 0.16, true);
      addVibraphone(buf, (barBeat + 0.24) * beatSec, beatSec * 2.0, ch.notes[2], 0.16, true);
      addPianoChord(buf, swingTime(barBeat + 2.5), beatSec * 0.9, ch.notes, 0.18, true);
    } else if (spec.style === "latin") {
      // Syncopated montuno piano
      addPianoChord(buf, barBeat * beatSec, beatSec * 0.4, ch.notes, 0.24, true);
      addPianoChord(buf, (barBeat + 1.5) * beatSec, beatSec * 0.45, ch.notes, 0.22, true);
      addPianoChord(buf, (barBeat + 2.5) * beatSec, beatSec * 0.45, ch.notes, 0.22, true);
      addPianoChord(buf, (barBeat + 3.5) * beatSec, beatSec * 0.35, ch.notes, 0.18, true);
    } else {
      // Classic 1930s stride oom-pah comping on beats 2 & 4 + subtle pickup
      addPianoNote(buf, barBeat * beatSec, beatSec * 0.6, ch.root + 12, 0.16, true);
      addPianoChord(buf, (barBeat + 1) * beatSec, beatSec * 0.42, ch.notes, 0.22, true);
      addPianoNote(buf, (barBeat + 2) * beatSec, beatSec * 0.6, ch.walk[2] + 12, 0.14, true);
      addPianoChord(buf, (barBeat + 3) * beatSec, beatSec * 0.42, ch.notes, 0.22, true);
    }

    // 3. Period percussion kit
    if (spec.style === "chase") {
      // Driving hot-jazz jungle toms + snare + fast ride
      addKick(buf, barBeat * beatSec, 0.32, true);
      addKick(buf, (barBeat + 2) * beatSec, 0.28, true);
      addTom(buf, (barBeat + 0.5) * beatSec, 118, 0.22, true);
      addTom(buf, (barBeat + 1.5) * beatSec, 146, 0.2, true);
      addTom(buf, (barBeat + 2.5) * beatSec, 118, 0.22, true);
      addTom(buf, (barBeat + 3.5) * beatSec, 98, 0.24, true);
      addBrushSnare(buf, (barBeat + 1) * beatSec, 0.22, true, rng, true);
      addBrushSnare(buf, (barBeat + 3) * beatSec, 0.24, true, rng, true);
      for (let b = 0; b < 4; b++) addRide(buf, (barBeat + b) * beatSec, 0.14, true, rng, b % 2 === 0);
    } else if (spec.style === "latin") {
      // 3-2 clave + kick + brushed snare
      addKick(buf, barBeat * beatSec, 0.26, true);
      addKick(buf, (barBeat + 2.5) * beatSec, 0.22, true);
      addClaveOrAnvil(buf, barBeat * beatSec, 0.18, true, false);
      addClaveOrAnvil(buf, (barBeat + 1.5) * beatSec, 0.16, true, false);
      addClaveOrAnvil(buf, (barBeat + 3) * beatSec, 0.16, true, false);
      addRide(buf, (barBeat + 1) * beatSec, 0.11, true, rng);
      addRide(buf, (barBeat + 3) * beatSec, 0.11, true, rng);
    } else if (spec.style === "industrial") {
      // Heavy stomp kick + metallic anvil on beats 2 & 4
      addKick(buf, barBeat * beatSec, 0.34, true);
      addKick(buf, (barBeat + 2) * beatSec, 0.3, true);
      addClaveOrAnvil(buf, (barBeat + 1) * beatSec, 0.22, true, true);
      addClaveOrAnvil(buf, (barBeat + 3) * beatSec, 0.24, true, true);
      addBrushSnare(buf, (barBeat + 1) * beatSec, 0.18, true, rng, true);
      addBrushSnare(buf, (barBeat + 3) * beatSec, 0.2, true, rng, true);
    } else if (spec.style === "tango") {
      addKick(buf, barBeat * beatSec, 0.26, true);
      addKick(buf, (barBeat + 2) * beatSec, 0.22, true);
      addBrushSnare(buf, (barBeat + 3.5) * beatSec, 0.14, true, rng, true);
    } else {
      // Classic swing ride pattern (1, 2, 2-and, 3, 4, 4-and) + brushed snare 2 & 4 + soft kick
      addKick(buf, barBeat * beatSec, spec.style === "noir" ? 0.16 : 0.24, true);
      addKick(buf, (barBeat + 2) * beatSec, spec.style === "noir" ? 0.12 : 0.2, true);
      addBrushSnare(buf, (barBeat + 1) * beatSec, spec.style === "noir" ? 0.12 : 0.18, true, rng, spec.style === "finale");
      addBrushSnare(buf, (barBeat + 3) * beatSec, spec.style === "noir" ? 0.13 : 0.2, true, rng, spec.style === "finale");
      addRide(buf, barBeat * beatSec, 0.13, true, rng, true);
      addRide(buf, (barBeat + 1) * beatSec, 0.12, true, rng, false);
      addRide(buf, swingTime(barBeat + 1.5), 0.09, true, rng, false);
      addRide(buf, (barBeat + 2) * beatSec, 0.13, true, rng, true);
      addRide(buf, (barBeat + 3) * beatSec, 0.12, true, rng, false);
      addRide(buf, swingTime(barBeat + 3.5), 0.09, true, rng, false);
      if (spec.style === "alley" && bar % 2 === 1) {
        addClaveOrAnvil(buf, (barBeat + 2.5) * beatSec, 0.14, true, false);
      }
    }
  }

  // 4. Lead instrument melody
  for (const n of spec.melody) {
    const t = swingTime(n.beat);
    const d = n.dur * beatSec;
    if (spec.style === "stride" || spec.style === "dawn") {
      addPianoNote(buf, t, d, n.midi, 0.26, true, spec.style === "dawn" ? 0.0012 : 0.0025);
    } else if (spec.style === "alley" || spec.style === "chase") {
      addClarinetNote(buf, t, d, n.midi, 0.26, true, rng);
    } else if (spec.style === "tango") {
      addClarinetNote(buf, t, d, n.midi, 0.24, true, rng);
    } else if (spec.style === "noir") {
      addBrassNote(buf, t, d, n.midi, 0.26, true, true, -1.2);
    } else if (spec.style === "labyrinth") {
      addVibraphone(buf, t, d, n.midi, 0.14, true);
    } else {
      // Muted/open big-band brass lead
      const muted = spec.style === "latin" || spec.style === "industrial";
      addBrassNote(buf, t, d, n.midi, 0.24, true, muted, spec.style === "bigband" ? -0.8 : 0);
    }
  }

  // 5. Big-band brass section punctuation stabs
  for (const hit of spec.hornHits ?? []) {
    const t = swingTime(hit.beat);
    const d = hit.dur * beatSec;
    for (const m of hit.notes) addBrassNote(buf, t, d, m, 0.14, true, false);
  }

  const reverbed = applyRoomReverb(buf, spec.wet, true);
  return masterAudio(reverbed, true);
}

/* ----------------------------------------------------------- 8 distinct boss stingers */

function renderBossStinger(id: AudioId): Float32Array {
  const rng = new Rng(id);
  const dur = 2.3;
  const buf = new Float32Array(Math.round(dur * SR));

  switch (id) {
    case "stinger-bertie.mp3":
      // Classic Bb big-band curtain-raiser brass climb + swing crash
      [62, 65, 67, 70].forEach((m, i) => addBrassNote(buf, i * 0.13, 0.16, m, 0.26, false, false));
      [58, 62, 65, 70, 74].forEach((m) => addBrassNote(buf, 0.56, 1.3, m, 0.22, false, false));
      addUprightBass(buf, 0.56, 1.3, 46, 0.42, false);
      addCrashCymbal(buf, 0.56, 1.5, 0.28, false, rng);
      break;
    case "stinger-charlie.mp3":
      // Skillet clanks + frantic Gm clarinet trill + brass snap
      addClaveOrAnvil(buf, 0.02, 0.34, false, true);
      addClaveOrAnvil(buf, 0.16, 0.3, false, false);
      [74, 75, 74, 70, 67].forEach((m, i) => addClarinetNote(buf, 0.24 + i * 0.08, 0.12, m, 0.28, false, rng));
      [55, 58, 62, 67, 70].forEach((m) => addBrassNote(buf, 0.68, 1.25, m, 0.22, false, true));
      addKick(buf, 0.68, 0.45, false);
      addCrashCymbal(buf, 0.68, 1.3, 0.24, false, rng);
      break;
    case "stinger-desi.mp3":
      // Clave call + theatrical C minor Latin brass fanfare!
      addClaveOrAnvil(buf, 0.02, 0.28, false, false);
      addClaveOrAnvil(buf, 0.18, 0.28, false, false);
      [72, 75, 79].forEach((m, i) => addBrassNote(buf, 0.32 + i * 0.11, 0.15, m, 0.28, false, true));
      [60, 63, 67, 72, 75].forEach((m) => addBrassNote(buf, 0.72, 1.25, m, 0.22, false, false, -1));
      addTom(buf, 0.66, 140, 0.35, false);
      addCrashCymbal(buf, 0.72, 1.3, 0.25, false, rng);
      break;
    case "stinger-tippi.mp3":
      // Dramatic cabaret tango bandoneon chord slam + sultry descending clarinet flourish
      addBandoneonChord(buf, 0.04, 0.42, [57, 60, 64, 69], 0.42, false);
      addKick(buf, 0.04, 0.4, false);
      [81, 79, 77, 76, 74, 72, 71].forEach((m, i) => addClarinetNote(buf, 0.42 + i * 0.075, 0.12, m, 0.25, false, rng));
      addBandoneonChord(buf, 1.0, 1.0, [56, 59, 64, 68, 76], 0.4, false);
      addUprightBass(buf, 1.0, 1.0, 40, 0.4, false);
      break;
    case "stinger-bessie.mp3":
      // Booming ballroom bass drop + punchy Fm9 big-band chord + vibraphone sparkle
      addKick(buf, 0.04, 0.55, false);
      addUprightBass(buf, 0.04, 0.5, 41, 0.48, false);
      [56, 60, 63, 67, 72].forEach((m) => addBrassNote(buf, 0.28, 0.25, m, 0.22, false, false));
      [56, 60, 63, 67, 72, 77].forEach((m) => addBrassNote(buf, 0.62, 1.3, m, 0.22, false, false));
      [72, 75, 77, 80].forEach((m, i) => addVibraphone(buf, 0.68 + i * 0.08, 0.9, m, 0.2, false));
      addCrashCymbal(buf, 0.62, 1.4, 0.26, false, rng);
      break;
    case "stinger-harry.mp3":
      // Double metallic anvil strike + growling low Em brass stomp
      addClaveOrAnvil(buf, 0.04, 0.42, false, true);
      addKick(buf, 0.04, 0.48, false);
      addClaveOrAnvil(buf, 0.34, 0.45, false, true);
      addKick(buf, 0.34, 0.5, false);
      [40, 47, 52, 55, 59].forEach((m) => addBrassNote(buf, 0.62, 1.35, m, 0.24, false, false, -1.5));
      addCrashCymbal(buf, 0.62, 1.3, 0.22, false, rng);
      break;
    case "stinger-ivy.mp3":
      // Noir vibraphone mystery arpeggio + haunting muted wah-trumpet swell
      [68, 71, 75, 78, 82].forEach((m, i) => addVibraphone(buf, 0.04 + i * 0.1, 1.4, m, 0.24, false));
      addBrassNote(buf, 0.52, 1.45, 75, 0.34, false, true, -2.0);
      addUprightBass(buf, 0.52, 1.4, 44, 0.38, false);
      break;
    default:
      // Kewpie: grand menacing B minor kingpin fanfare + timpani roll + brass climax
      for (let k = 0; k < 6; k++) addTom(buf, 0.04 + k * 0.07, 82 + k * 5, 0.24 + k * 0.03, false);
      [59, 62, 66, 71].forEach((m, i) => addBrassNote(buf, 0.46 + i * 0.09, 0.2, m, 0.26, false, false));
      [47, 54, 59, 62, 66, 71, 74].forEach((m) => addBrassNote(buf, 0.86, 1.25, m, 0.2, false, false));
      addCrashCymbal(buf, 0.86, 1.35, 0.34, false, rng);
      break;
  }

  return masterAudio(applyRoomReverb(buf, 0.28, false), false);
}

/* ----------------------------------------------------------- 4 Lucy giggles */

/**
 * Multi-formant vocal tract synthesis for Lucy's playful 1930s fox giggle:
 * glottal pulse + soft breath noise filtered through 3 parallel feminine vowel formants (F1/F2/F3).
 */
function renderLucyGiggle(variant: 1 | 2 | 3 | 4): Float32Array {
  const rng = new Rng(`lucy-giggle-${variant}`);
  const patterns: Record<1 | 2 | 3 | 4, readonly { start: number; dur: number; f0Start: number; f0End: number; f1: number; f2: number }[]> = {
    1: [
      { start: 0.02, dur: 0.11, f0Start: 470, f0End: 540, f1: 480, f2: 2250 },
      { start: 0.16, dur: 0.11, f0Start: 520, f0End: 610, f1: 460, f2: 2350 },
      { start: 0.30, dur: 0.11, f0Start: 560, f0End: 660, f1: 440, f2: 2420 },
      { start: 0.45, dur: 0.19, f0Start: 620, f0End: 510, f1: 520, f2: 2150 },
    ],
    2: [
      { start: 0.02, dur: 0.09, f0Start: 610, f0End: 660, f1: 450, f2: 2400 },
      { start: 0.13, dur: 0.09, f0Start: 560, f0End: 600, f1: 490, f2: 2300 },
      { start: 0.25, dur: 0.09, f0Start: 510, f0End: 560, f1: 520, f2: 2200 },
      { start: 0.37, dur: 0.10, f0Start: 470, f0End: 540, f1: 540, f2: 2120 },
      { start: 0.50, dur: 0.22, f0Start: 530, f0End: 640, f1: 460, f2: 2360 },
    ],
    3: [
      { start: 0.02, dur: 0.13, f0Start: 430, f0End: 500, f1: 560, f2: 1980 },
      { start: 0.19, dur: 0.13, f0Start: 480, f0End: 570, f1: 520, f2: 2140 },
      { start: 0.36, dur: 0.26, f0Start: 550, f0End: 460, f1: 580, f2: 1920 },
    ],
    4: [
      { start: 0.02, dur: 0.085, f0Start: 520, f0End: 620, f1: 450, f2: 2380 },
      { start: 0.12, dur: 0.085, f0Start: 580, f0End: 670, f1: 440, f2: 2440 },
      { start: 0.23, dur: 0.085, f0Start: 620, f0End: 710, f1: 430, f2: 2480 },
      { start: 0.35, dur: 0.10, f0Start: 660, f0End: 590, f1: 470, f2: 2320 },
      { start: 0.48, dur: 0.21, f0Start: 600, f0End: 690, f1: 440, f2: 2420 },
    ],
  };

  const syls = patterns[variant];
  const totalDur = syls[syls.length - 1].start + syls[syls.length - 1].dur + 0.18;
  const buf = new Float32Array(Math.round(totalDur * SR));

  for (const sy of syls) {
    const st = Math.round(sy.start * SR);
    const len = Math.round(sy.dur * SR);
    const f1 = makeBiquad("bp", sy.f1, 4.5);
    const f2 = makeBiquad("bp", sy.f2, 6.5);
    const f3 = makeBiquad("bp", 3150, 7.5);
    const breathF = makeBiquad("bp", 2200, 1.8);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const t = i / SR;
      const f0 = sy.f0Start + (sy.f0End - sy.f0Start) * u + Math.sin(2 * Math.PI * 6.5 * t) * 9;
      ph = (ph + f0 / SR) % 1;
      // Soft glottal pulse (rounded sawtooth + breath aspiration)
      const glottal = (2 * ph - 1) * 0.5 + Math.sin(2 * Math.PI * ph) * 0.55;
      const asp = stepBiquad(breathF, rng.signed()) * (u < 0.25 ? 0.55 : 0.16);
      const src = glottal + asp;
      const voice = stepBiquad(f1, src) * 1.15 + stepBiquad(f2, src) * 0.95 + stepBiquad(f3, src) * 0.45;
      const env = Math.sin(Math.min(1, u / 0.18) * (Math.PI / 2)) * Math.pow(1 - Math.max(0, (u - 0.55) / 0.45), 1.4);
      addSample(buf, st + i, voice * env * 0.65, false);
    }
  }

  return masterAudio(applyRoomReverb(buf, 0.22, false), false);
}

/* ----------------------------------------------------------- 18 period Foley SFX */

function renderSfx(id: AudioId): Float32Array {
  const rng = new Rng(id);
  const mk = (sec: number) => new Float32Array(Math.round(sec * SR));

  switch (id) {
    case "sfx-punch-light.mp3": {
      // Woody Fleischer slap + punchy chest thump
      const buf = mk(0.2);
      const bp = makeBiquad("bp", 1350, 1.3);
      let ph = 0;
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        ph += (2 * Math.PI * (195 * Math.exp(-t * 28) + 65)) / SR;
        const thump = Math.sin(ph) * Math.exp(-t * 26) * 0.72;
        const slap = stepBiquad(bp, rng.signed()) * Math.exp(-t * 44) * 1.35;
        buf[i] = thump + slap;
      }
      return masterAudio(buf, false);
    }
    case "sfx-punch-heavy.mp3": {
      // Heavy cartoon bowling-swing thwack + low comic wallop
      const buf = mk(0.32);
      const bp = makeBiquad("bp", 920, 1.0);
      const crack = makeBiquad("bp", 2600, 1.8);
      let ph = 0;
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        ph += (2 * Math.PI * (160 * Math.exp(-t * 20) + 48)) / SR;
        buf[i] =
          Math.sin(ph) * Math.exp(-t * 16) * 0.85 +
          stepBiquad(bp, rng.signed()) * Math.exp(-t * 26) * 1.1 +
          stepBiquad(crack, rng.signed()) * Math.exp(-t * 58) * 1.0;
      }
      return masterAudio(buf, false);
    }
    case "sfx-towel-snap.mp3": {
      // Crisp cloth whoosh + sudden whip crack!
      const buf = mk(0.24);
      const whoosh = makeBiquad("bp", 1100, 1.6);
      const snap = makeBiquad("bp", 3800, 1.2);
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        const wEnv = Math.sin(Math.min(1, t / 0.14) * Math.PI) * 0.55;
        const sEnv = t > 0.055 ? Math.exp(-(t - 0.055) * 85) * 1.5 : 0;
        const n = rng.signed();
        buf[i] = stepBiquad(whoosh, n) * wEnv + stepBiquad(snap, n) * sEnv;
      }
      return masterAudio(buf, false);
    }
    case "sfx-catch-perfect.mp3": {
      // Crisp towel snap + radiant vibraphone triad shimmer!
      const buf = mk(0.55);
      const snap = makeBiquad("bp", 3200, 1.5);
      for (let i = 0; i < Math.round(0.08 * SR); i++) {
        const t = i / SR;
        buf[i] += stepBiquad(snap, rng.signed()) * Math.exp(-t * 65) * 0.8;
      }
      addVibraphone(buf, 0.015, 0.36, 83, 0.35, false); // B5
      addVibraphone(buf, 0.065, 0.42, 88, 0.38, false); // E6
      addVibraphone(buf, 0.115, 0.42, 95, 0.32, false); // B6
      return masterAudio(applyRoomReverb(buf, 0.25, false), false);
    }
    case "sfx-catch-good.mp3": {
      const buf = mk(0.28);
      const snap = makeBiquad("bp", 2600, 1.4);
      for (let i = 0; i < Math.round(0.07 * SR); i++) {
        const t = i / SR;
        buf[i] += stepBiquad(snap, rng.signed()) * Math.exp(-t * 60) * 0.65;
      }
      addVibraphone(buf, 0.02, 0.22, 79, 0.36, false);
      return masterAudio(buf, false);
    }
    case "sfx-glass-shatter.mp3": {
      // Multi-shard resonant glass crash + high-frequency tinkles
      const buf = mk(0.45);
      const hp = makeBiquad("hp", 3400, 0.8);
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        buf[i] += stepBiquad(hp, rng.signed()) * Math.exp(-t * 18) * 0.55;
      }
      for (let s = 0; s < 14; s++) {
        const st = Math.round((s * 0.014 + rng.next() * 0.04) * SR);
        const f = 2600 + rng.next() * 5200;
        const len = Math.round((0.05 + rng.next() * 0.12) * SR);
        const a = 0.24 * (1 - s / 18);
        for (let i = 0; i < len && st + i < buf.length; i++) {
          const t = i / SR;
          buf[st + i] += (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * f * 1.47 * t)) * Math.exp(-t * 36) * a;
        }
      }
      return masterAudio(buf, false);
    }
    case "sfx-bowling-fire.mp3": {
      // Launcher cannon thump + wooden lane rumble + bowling pin clatter!
      const buf = mk(0.55);
      addKick(buf, 0.0, 0.72, false);
      const rumbleF = makeBiquad("bp", 240, 1.5);
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        buf[i] += stepBiquad(rumbleF, rng.signed()) * Math.exp(-t * 6.5) * 0.6;
      }
      for (let p = 0; p < 5; p++) {
        const st = Math.round((0.12 + p * 0.032) * SR);
        const f = 980 + p * 230 + rng.next() * 140;
        for (let i = 0; i < Math.round(0.08 * SR) && st + i < buf.length; i++) {
          const t = i / SR;
          buf[st + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 48) * 0.28;
        }
      }
      return masterAudio(buf, false);
    }
    case "sfx-boss-hit.mp3": {
      // Big theatrical brass + timpani punch impact
      const buf = mk(0.42);
      addKick(buf, 0.0, 0.7, false);
      addTom(buf, 0.01, 95, 0.45, false);
      addBrassNote(buf, 0.01, 0.24, 46, 0.34, false, false, -2);
      addBrushSnare(buf, 0.0, 0.42, false, rng, true);
      return masterAudio(buf, false);
    }
    case "sfx-hurt.mp3": {
      // Classic descending muted-trombone cartoon "wah-waah"
      const buf = mk(0.42);
      addBrassNote(buf, 0.0, 0.16, 62, 0.36, false, true, 1.2);
      addBrassNote(buf, 0.15, 0.24, 58, 0.38, false, true, 2.2);
      return masterAudio(buf, false);
    }
    case "sfx-ko.mp3": {
      // Classic rubber-hose slide whistle fall + splash cymbal
      const buf = mk(0.62);
      let ph = 0;
      for (let i = 0; i < Math.round(0.44 * SR); i++) {
        const t = i / SR;
        const f = 1480 * Math.pow(0.22, t / 0.44);
        ph += (2 * Math.PI * f) / SR;
        const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.5);
        buf[i] += (Math.sin(ph) + 0.14 * Math.sin(ph * 3)) * env * 0.45;
      }
      addKick(buf, 0.34, 0.45, false);
      addCrashCymbal(buf, 0.34, 0.28, 0.24, false, rng);
      return masterAudio(buf, false);
    }
    case "sfx-pickup.mp3": {
      // Warm ascending vibraphone chime
      const buf = mk(0.42);
      addVibraphone(buf, 0.0, 0.2, 72, 0.34, false);
      addVibraphone(buf, 0.065, 0.22, 76, 0.36, false);
      addVibraphone(buf, 0.13, 0.28, 79, 0.4, false);
      return masterAudio(buf, false);
    }
    case "sfx-slip.mp3": {
      // Cartoon rubber-hose slide whistle up-then-down zip!
      const buf = mk(0.38);
      let ph = 0;
      for (let i = 0; i < buf.length; i++) {
        const u = i / buf.length;
        const f = u < 0.55 ? 360 * Math.pow(3.6, u / 0.55) : 1296 * Math.pow(0.42, (u - 0.55) / 0.45);
        ph += (2 * Math.PI * f) / SR;
        buf[i] = (Math.sin(ph) + 0.12 * Math.sin(ph * 3)) * Math.sin(u * Math.PI) * 0.55;
      }
      return masterAudio(buf, false);
    }
    case "sfx-crash.mp3": {
      // 1930s jalopy klaxon honk + tire screech + metallic fender crunch
      const buf = mk(0.75);
      addBrassNote(buf, 0.0, 0.18, 57, 0.35, false, true);
      addBrassNote(buf, 0.0, 0.18, 61, 0.3, false, true);
      const screechF = makeBiquad("bp", 2400, 6.0);
      const crunchF = makeBiquad("bp", 750, 0.7);
      for (let i = 0; i < buf.length; i++) {
        const t = i / SR;
        const n = rng.signed();
        if (t < 0.26) buf[i] += stepBiquad(screechF, n) * Math.sin((t / 0.26) * Math.PI) * 0.5;
        if (t > 0.14) {
          const dt = t - 0.14;
          buf[i] += stepBiquad(crunchF, n) * Math.exp(-dt * 7.5) * 1.25;
        }
      }
      addKick(buf, 0.14, 0.75, false);
      addClaveOrAnvil(buf, 0.16, 0.38, false, true);
      addCrashCymbal(buf, 0.15, 0.55, 0.36, false, rng);
      return masterAudio(buf, false);
    }
    case "sfx-steam.mp3": {
      // Pressurized alley steam pipe hiss
      const buf = mk(0.42);
      const bp = makeBiquad("bp", 3600, 1.2);
      const hp = makeBiquad("hp", 2200, 0.7);
      for (let i = 0; i < buf.length; i++) {
        const u = i / buf.length;
        const env = Math.min(1, u / 0.12) * Math.pow(1 - u, 1.3);
        const n = rng.signed();
        buf[i] = (stepBiquad(bp, n) * 0.8 + stepBiquad(hp, n) * 0.45) * env;
      }
      return masterAudio(buf, false);
    }
    case "sfx-transform.mp3": {
      // Tuxedo rip + dramatic rising timpani & brass crescendo
      const buf = mk(1.1);
      const rip = makeBiquad("bp", 1900, 1.2);
      for (let i = 0; i < Math.round(0.32 * SR); i++) {
        const t = i / SR;
        buf[i] += stepBiquad(rip, rng.signed()) * (0.5 + 0.5 * Math.sin(t * 95)) * Math.exp(-t * 5) * 0.9;
      }
      for (let k = 0; k < 6; k++) addTom(buf, 0.22 + k * 0.08, 86 + k * 9, 0.28 + k * 0.04, false);
      [59, 62, 66, 71, 74].forEach((m) => addBrassNote(buf, 0.52, 0.52, m, 0.22, false, false, -3));
      addCrashCymbal(buf, 0.54, 0.55, 0.28, false, rng);
      return masterAudio(applyRoomReverb(buf, 0.25, false), false);
    }
    case "sfx-finisher.mp3": {
      // Triumphant 1930s big-band fatality fanfare!
      const buf = mk(1.35);
      [62, 65, 69, 74].forEach((m, i) => addBrassNote(buf, i * 0.11, 0.14, m, 0.28, false, false));
      [58, 62, 65, 70, 74, 77].forEach((m) => addBrassNote(buf, 0.46, 0.82, m, 0.22, false, false));
      addUprightBass(buf, 0.46, 0.8, 46, 0.45, false);
      addCrashCymbal(buf, 0.46, 0.85, 0.32, false, rng);
      return masterAudio(applyRoomReverb(buf, 0.26, false), false);
    }
    case "sfx-crow.mp3": {
      // Raspy cartoon crow/raven caw (Desi/Tippi)
      const buf = mk(0.45);
      const f1 = makeBiquad("bp", 1150, 3.2);
      const f2 = makeBiquad("bp", 2300, 4.0);
      for (const stSec of [0.02, 0.22]) {
        const st = Math.round(stSec * SR);
        const len = Math.round(0.16 * SR);
        let ph = 0;
        for (let i = 0; i < len && st + i < buf.length; i++) {
          const u = i / len;
          const f = (stSec < 0.1 ? 390 : 350) * (1 - 0.28 * u);
          ph = (ph + f / SR) % 1;
          const saw = (2 * ph - 1) + rng.signed() * 0.22;
          const env = Math.sin(u * Math.PI);
          buf[st + i] += (stepBiquad(f1, saw) * 0.9 + stepBiquad(f2, saw) * 0.65) * env * 0.55;
        }
      }
      return masterAudio(buf, false);
    }
    default: {
      // sfx-unlock.mp3: sparkling vibraphone + triumphant brass unlock flourish
      const buf = mk(0.95);
      [69, 73, 76, 81].forEach((m, i) => addVibraphone(buf, i * 0.08, 0.65, m, 0.28, false));
      [57, 61, 64, 69].forEach((m) => addBrassNote(buf, 0.26, 0.6, m, 0.2, false, false));
      return masterAudio(applyRoomReverb(buf, 0.26, false), false);
    }
  }
}

/* ----------------------------------------------------------- ffmpeg stdin pipe */

async function encodeMp3(samples: Float32Array, outPath: string) {
  const pcm = Buffer.allocUnsafe(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    pcm.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const proc = Bun.spawn(
    [
      "ffmpeg",
      "-y",
      "-loglevel",
      "error",
      "-f",
      "s16le",
      "-ar",
      String(SR),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "64k",
      "-write_xing",
      "1",
      "-map_metadata",
      "-1",
      "-id3v2_version",
      "0",
      "-bitexact",
      outPath,
    ],
    { stdin: pcm, stdout: "pipe", stderr: "pipe" },
  );
  const code = await proc.exited;
  if (code !== 0) {
    const err = await new Response(proc.stderr).text();
    throw new Error(`ffmpeg failed (${code}) for ${outPath}: ${err}`);
  }
}

// Fail fast if ffmpeg is missing
const checkFfmpeg = Bun.spawnSync(["ffmpeg", "-version"], { stdout: "ignore", stderr: "ignore" });
if (checkFfmpeg.exitCode !== 0) {
  throw new Error("ffmpeg is required to build audio assets (`brew install ffmpeg`)");
}

const only = process.argv[2];
let totalBytes = 0;
let built = 0;

for (const id of ALL_AUDIO_IDS) {
  if (only && !id.startsWith(only)) continue;
  let samples: Float32Array;
  if (id.startsWith("music-")) {
    samples = renderMusicLoop(id as MusicTrackId);
  } else if (id.startsWith("stinger-")) {
    samples = renderBossStinger(id);
  } else if (id.startsWith("lucy-giggle-")) {
    const v = Number(id.replace("lucy-giggle-", "").replace(".mp3", "")) as 1 | 2 | 3 | 4;
    samples = renderLucyGiggle(v);
  } else {
    samples = renderSfx(id);
  }
  const outPath = join(OUT, id);
  await encodeMp3(samples, outPath);
  const sz = statSync(outPath).size;
  totalBytes += sz;
  built++;
  console.log(`ok   ${id.padEnd(24)} ${(samples.length / SR).toFixed(2)}s  ${(sz / 1024).toFixed(1)} KB`);
}

console.log(`done ${built} audio assets, total ${(totalBytes / 1024).toFixed(1)} KB (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
