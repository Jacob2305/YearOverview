// Phone tilt: motion permission, reading the sensor and spotting a tilt.
// No game rules in here: it only says "tilted one way" or "the other".
//
// We use accelerationIncludingGravity.z (m/s²). Upright on a forehead, z is
// near 0 (held sideways or upright). Screen to the floor or the ceiling pushes
// z to about +9.8 or -9.8. Phones disagree about which sign is which, so the
// game calibrates: "Tilt down once to test" decides which sign means down.

export interface TiltSettings {
  triggerZ: number;   // |z| above this ...
  triggerMs: number;  // ... for this long = a tilt
  resetZ: number;     // must come back under this before the next tilt
  cooldownMs: number; // ignore everything this long after a tilt
  smoothing: number;  // 0-1, weight of each new reading
}

export type Sign = 1 | -1;
export interface Sample { t: number; x?: number; y?: number; z: number } // t in ms

export interface TiltState {
  smooth: number | null; // smoothed z
  armed: boolean;        // back near upright since the last tilt
  overSince: number | null;
  overSign: Sign | 0;
  lastAt: number;        // time of the last tilt
}

export type TiltPhase = 'waiting-upright' | 'ready' | 'holding' | 'cooldown';

export const newTiltState = (): TiltState => ({ smooth: null, armed: false, overSince: null, overSign: 0, lastAt: -Infinity });

/**
 * Feed one reading. Returns the new state and the sign of z if this reading
 * completed a tilt. Starts disarmed, so a phone lying flat on a table never
 * fires until it has been held upright once.
 */
export function feedTilt(s: TiltState, sample: Sample, cfg: TiltSettings): { state: TiltState; fired: Sign | null } {
  if (!Number.isFinite(sample.z)) return { state: s, fired: null };
  const smooth = s.smooth == null ? sample.z : s.smooth + cfg.smoothing * (sample.z - s.smooth);
  const next: TiltState = { ...s, smooth };
  if (sample.t - s.lastAt < cfg.cooldownMs) return { state: { ...next, overSince: null, overSign: 0 }, fired: null };
  if (!next.armed) {
    if (Math.abs(smooth) < cfg.resetZ) next.armed = true;
    return { state: next, fired: null };
  }
  if (Math.abs(smooth) > cfg.triggerZ) {
    const sign: Sign = smooth > 0 ? 1 : -1;
    if (next.overSince == null || next.overSign !== sign) {
      next.overSince = sample.t;
      next.overSign = sign;
    }
    if (sample.t - next.overSince >= cfg.triggerMs) {
      return { state: { smooth, armed: false, overSince: null, overSign: 0, lastAt: sample.t }, fired: sign };
    }
    return { state: next, fired: null };
  }
  next.overSince = null;
  next.overSign = 0;
  return { state: next, fired: null };
}

/** Replay a list of readings; returns every tilt with its time (for tests and the test page). */
export function replayTilt(samples: readonly Sample[], cfg: TiltSettings): { t: number; sign: Sign }[] {
  let s = newTiltState();
  const out: { t: number; sign: Sign }[] = [];
  for (const x of samples) {
    const r = feedTilt(s, x, cfg);
    s = r.state;
    if (r.fired) out.push({ t: x.t, sign: r.fired });
  }
  return out;
}

export function tiltPhase(s: TiltState, now: number, cfg: TiltSettings): TiltPhase {
  if (now - s.lastAt < cfg.cooldownMs) return 'cooldown';
  if (!s.armed) return 'waiting-upright';
  return s.overSince != null ? 'holding' : 'ready';
}

// ---------------------------------------------------------------- sensor

type MotionCtor = { requestPermission?: () => Promise<'granted' | 'denied' | 'default'> };

export function motionSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
}

/**
 * Ask for motion. Call it straight from a tap handler (before any await):
 * iPhones only allow it from a tap, and only on HTTPS.
 */
export function requestMotion(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!motionSupported()) return Promise.resolve('unsupported');
  if (!window.isSecureContext) return Promise.resolve('unsupported');
  const ctor = window.DeviceMotionEvent as unknown as MotionCtor;
  if (typeof ctor.requestPermission !== 'function') return Promise.resolve('granted'); // Android: no prompt
  try {
    return ctor.requestPermission().then((r) => (r === 'granted' ? 'granted' : 'denied'), () => 'denied' as const);
  } catch {
    return Promise.resolve('denied');
  }
}

/** Listen to the sensor. Returns a function that removes the listener. */
export function listenMotion(cb: (s: Sample) => void): () => void {
  if (!motionSupported()) return () => {};
  const on = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.z == null) return;
    cb({ t: performance.now(), x: g.x ?? 0, y: g.y ?? 0, z: g.z });
  };
  window.addEventListener('devicemotion', on);
  return () => window.removeEventListener('devicemotion', on);
}

/**
 * If the phone is held sideways but the page stayed upright (rotation lock),
 * how far to turn the content so the team can read it: 0, 90 or -90 degrees.
 * `downSign` from calibration tells which way this phone's axes point.
 */
export function contentRotation(x: number, y: number, pageIsLandscape: boolean, downSign: Sign | null): 0 | 90 | -90 {
  if (pageIsLandscape || downSign == null) return 0;
  if (!(Math.abs(x) > 6 && Math.abs(x) > 2 * Math.abs(y))) return 0;
  // Spec-style phones (Android) report +z face up, so face down = -z: downSign -1.
  // Phones that report the other way round (iPhone) flip x as well.
  const xUp = downSign === -1 ? x : -x;
  return xUp > 0 ? 90 : -90;
}

export function vibrate(pattern: number | number[]) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}
