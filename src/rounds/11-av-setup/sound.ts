// All the noise of the pretend meeting, made in code with WebAudio (no files
// needed). Phones only allow sound after a tap, so `unlock()` is called from
// the "I'm ready!" button (and any later tap). Everything goes through one
// master volume capped by content.sound.maxGain, then a limiter.
//
// The game calls `update(want)` a few times a second with what should be
// playing; this file starts and stops voices to match. `enabled: false`
// (muted, paused, finished) silences everything at once.
import type { AvContent, NoiseKind } from './content';

export interface SoundWant {
  enabled: boolean;
  noises: { id: string; kind: NoiseKind }[]; // noisy participants (loudest first)
  kazoo: number;                             // 0 = off, else 0..1 loudness
  crickets?: boolean;                        // the empty Youth Group meeting: quiet chirps
  trollUrl?: string;                         // the owner's troll sound file, if any
}

interface Voice { stop(): void }

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freqOf = (n: string) => {
  const m = /^([A-G])(#?)(\d)$/.exec(n);
  if (!m) return 0;
  const midi = 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
};

export function createSound(c: AvContent) {
  const cfg = c.sound;
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  const voices = new Map<string, Voice>();
  let kazoo: { voice: Voice; gain: GainNode } | null = null;
  let crickets: Voice | null = null;
  let enabled = false;
  let disposed = false;

  const setup = () => {
    if (ctx || disposed) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 12;
    master.connect(limiter).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };

  const noiseSource = () => {
    const src = ctx!.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    return src;
  };
  const osc = (type: OscillatorType, f: number) => { const o = ctx!.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const gainNode = (v: number) => { const g = ctx!.createGain(); g.gain.value = v; return g; };
  const filter = (type: BiquadFilterType, f: number, q = 1) => { const b = ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  /** Start nodes and give back one stop() for all of them. */
  const run = (out: GainNode, sources: (AudioScheduledSourceNode)[], extra?: () => void): Voice => {
    sources.forEach((s) => s.start());
    return {
      stop() {
        extra?.();
        const t = ctx!.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setTargetAtTime(0, t, 0.03);
        sources.forEach((s) => { try { s.stop(t + 0.2); } catch { /* already stopped */ } });
        setTimeout(() => out.disconnect(), 400);
      },
    };
  };

  // ---- participant noises (simple, not painful)
  const makeNoise = (kind: NoiseKind): Voice => {
    const out = gainNode(cfg.noiseGain);
    out.connect(master!);
    if (kind === 'blender') {
      const n = noiseSource();
      const bp = filter('bandpass', 1600, 1.2);
      const wobble = gainNode(0.6);
      const lfo = osc('sine', 14);
      const depth = gainNode(0.4);
      lfo.connect(depth).connect(wobble.gain);
      n.connect(bp).connect(wobble).connect(out);
      return run(out, [n, lfo]);
    }
    if (kind === 'vacuum') {
      const n = noiseSource();
      const lp = filter('lowpass', 900);
      const hum = osc('sawtooth', 130);
      const humLp = filter('lowpass', 500);
      const humGain = gainNode(0.25);
      n.connect(lp).connect(out);
      hum.connect(humLp).connect(humGain).connect(out);
      return run(out, [n, hum]);
    }
    if (kind === 'call') {
      // "blah blah blah": a buzzy voice, chopped into syllables.
      const v = osc('sawtooth', 150);
      const pitch = osc('sine', 0.7);
      const pitchDepth = gainNode(25);
      pitch.connect(pitchDepth).connect(v.frequency);
      const formant = filter('bandpass', 900, 2);
      const syll = gainNode(0.5);
      const chop = osc('square', 3.3);
      const chopDepth = gainNode(0.5);
      chop.connect(chopDepth).connect(syll.gain);
      v.connect(formant).connect(syll).connect(out);
      return run(out, [v, pitch, chop]);
    }
    // dog: a short "woof" every second or so
    const lp = filter('lowpass', 1400);
    lp.connect(out);
    const bark = () => {
      if (!ctx) return;
      const t = ctx.currentTime + 0.02;
      for (const dt of [0, 0.22]) {
        const o = osc('square', 420);
        const g = gainNode(0);
        o.frequency.setValueAtTime(420, t + dt);
        o.frequency.exponentialRampToValueAtTime(160, t + dt + 0.13);
        g.gain.setValueAtTime(0, t + dt);
        g.gain.linearRampToValueAtTime(0.9, t + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.16);
        o.connect(g).connect(lp);
        o.start(t + dt);
        o.stop(t + dt + 0.2);
      }
    };
    bark();
    const timer = setInterval(bark, 1300);
    return run(out, [], () => clearInterval(timer));
  };

  // ---- the troll's kazoo jingle (or the owner's file)
  const makeKazoo = (url?: string): { voice: Voice; gain: GainNode } => {
    const gain = gainNode(0);
    gain.connect(master!);
    if (url) {
      const el = new Audio(url);
      el.loop = true;
      el.crossOrigin = 'anonymous';
      const src = ctx!.createMediaElementSource(el);
      src.connect(gain);
      el.play().catch(() => {});
      return { gain, voice: { stop() { el.pause(); el.src = ''; gain.disconnect(); } } };
    }
    const tone = osc('sawtooth', 392);
    const vib = osc('sine', 6);
    const vibDepth = gainNode(6);
    vib.connect(vibDepth).connect(tone.frequency);
    const env = gainNode(0);
    const buzz = filter('bandpass', 1100, 1.5);
    const body = filter('peaking', 2500, 2);
    body.gain.value = 6;
    tone.connect(buzz).connect(body).connect(env).connect(gain);
    const beat = 0.25 / Math.max(0.25, cfg.kazooTempo);
    let next = ctx!.currentTime + 0.05;
    let i = 0;
    const schedule = () => {
      if (!ctx) return;
      while (next < ctx.currentTime + 0.4) {
        const [note, beats] = c.kazooTune[i % c.kazooTune.length];
        const len = beats * beat;
        const f = freqOf(note);
        if (f > 0) {
          tone.frequency.setValueAtTime(f, next);
          env.gain.setValueAtTime(0, next);
          env.gain.linearRampToValueAtTime(0.9, next + 0.02);
          env.gain.setValueAtTime(0.9, next + len - 0.05);
          env.gain.linearRampToValueAtTime(0, next + len - 0.01);
        }
        next += len;
        i++;
      }
    };
    schedule();
    const timer = setInterval(schedule, 100);
    return { gain, voice: run(env, [tone, vib], () => { clearInterval(timer); setTimeout(() => gain.disconnect(), 400); }) };
  };

  // ---- crickets: a short "chirp-chirp-chirp" every few seconds, quietly
  const makeCrickets = (): Voice => {
    const out = gainNode(cfg.cricketGain);
    out.connect(master!);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const chirp = () => {
      if (!ctx) return;
      const t = ctx.currentTime + 0.02;
      const pulses = 3 + Math.floor(Math.random() * 2);
      for (let k = 0; k < pulses; k++) {
        const at = t + k * 0.07;
        const o = osc('sine', 4400 + Math.random() * 300);
        const g = gainNode(0);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.8, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
        o.connect(g).connect(out);
        o.start(at);
        o.stop(at + 0.05);
      }
      timer = setTimeout(chirp, cfg.cricketEveryMs * (0.7 + Math.random() * 0.6));
    };
    timer = setTimeout(chirp, 600);
    return run(out, [], () => clearTimeout(timer));
  };

  const stopAll = () => {
    voices.forEach((v) => v.stop());
    voices.clear();
    kazoo?.voice.stop();
    kazoo = null;
    crickets?.stop();
    crickets = null;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
    }
  };

  return {
    /** Call from a tap: makes sound possible on phones. */
    unlock() {
      setup();
      if (ctx && ctx.state !== 'running' && enabled) ctx.resume().catch(() => {});
      // iOS needs a sound started inside the tap; a silent blip does it.
      if (ctx) { const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0; o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.01); }
    },
    get unlocked() { return !!ctx; },
    update(want: SoundWant) {
      if (!ctx || !master || disposed) return;
      if (!want.enabled) {
        if (enabled) { stopAll(); ctx.suspend().catch(() => {}); }
        enabled = false;
        return;
      }
      if (!enabled) { enabled = true; ctx.resume().catch(() => {}); }
      master.gain.setTargetAtTime(Math.min(1, Math.max(0, cfg.maxGain)), ctx.currentTime, 0.05);
      const wanted = new Map(want.noises.slice(0, cfg.maxNoises).map((n) => [n.id, n.kind]));
      for (const [id, v] of voices) if (!wanted.has(id)) { v.stop(); voices.delete(id); }
      for (const [id, kind] of wanted) if (!voices.has(id)) voices.set(id, makeNoise(kind));
      if (want.kazoo > 0) {
        if (!kazoo) kazoo = makeKazoo(want.trollUrl);
        kazoo.gain.gain.setTargetAtTime(Math.min(1, want.kazoo), ctx.currentTime, 0.2);
      } else if (kazoo) { kazoo.voice.stop(); kazoo = null; }
      if (want.crickets && !crickets) crickets = makeCrickets();
      else if (!want.crickets && crickets) { crickets.stop(); crickets = null; }
    },
    stopAll,
    dispose() {
      disposed = true;
      stopAll();
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
