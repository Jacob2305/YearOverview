// Tilt detection replayed on sample data shaped like real phone recordings
// (60 readings a second, with sensor noise). Swap in real recordings from the
// tilt test page (/dev/round/toronto?tilt=1, "Copy recording") if you like.
import { describe, expect, it } from 'vitest';
import { content } from './content';
import { contentRotation, feedTilt, newTiltState, replayTilt, tiltPhase, type Sample } from './tilt';
import { makeRng } from '../../ui/rng';

const cfg = content.tilt;
const HZ = 60;

/** Readings from a list of [seconds, z] key points, straight lines in between, plus noise. */
function record(points: [number, number][], noise = 0.4, seed = 'r'): Sample[] {
  const rng = makeRng(seed);
  const out: Sample[] = [];
  const end = points[points.length - 1][0];
  for (let i = 0; i <= end * HZ; i++) {
    const s = i / HZ;
    const j = Math.max(0, points.findIndex((p) => p[0] > s) - 1);
    const [s0, z0] = points[j];
    const [s1, z1] = points[Math.min(points.length - 1, j + 1)];
    const z = s1 === s0 ? z0 : z0 + ((z1 - z0) * (s - s0)) / (s1 - s0);
    out.push({ t: s * 1000, z: z + (rng.next() * 2 - 1) * noise });
  }
  return out;
}

// Upright on the forehead (z ~ 0), a quick nod down and back up.
const nodDown = (sign: 1 | -1) => record([[0, 0.5], [1, 0.3], [1.15, 9.6 * sign], [1.5, 9.4 * sign], [1.7, 0.4], [3, 0.2]]);

describe('tilt detection', () => {
  it('a tilt down fires once (positive phones)', () => {
    expect(replayTilt(nodDown(1), cfg).map((x) => x.sign)).toEqual([1]);
  });

  it('a tilt down fires once (negative phones)', () => {
    expect(replayTilt(nodDown(-1), cfg).map((x) => x.sign)).toEqual([-1]);
  });

  it('tilt up gives the other sign, so after calibration it means PASS', () => {
    const downSign = replayTilt(nodDown(-1), cfg)[0].sign; // "Tilt down once to test"
    const up = replayTilt(nodDown(1), cfg)[0].sign;
    expect(up).not.toBe(downSign);
  });

  it('down, back up, then up: two tilts, opposite signs', () => {
    const s = record([[0, 0], [1, 0], [1.1, 9.5], [1.5, 9.5], [1.6, 0], [2.6, 0], [2.7, -9.5], [3.1, -9.5], [3.2, 0], [4, 0]]);
    expect(replayTilt(s, cfg).map((x) => x.sign)).toEqual([1, -1]);
  });

  it('shaking and laughing does not fire', () => {
    const rng = makeRng('shake');
    const s: Sample[] = [];
    for (let i = 0; i < 4 * HZ; i++) {
      const t = (i / HZ) * 1000;
      // 7 Hz wobble of ±6, plus single-reading spikes to ±12
      let z = 6 * Math.sin((2 * Math.PI * 7 * t) / 1000) + (rng.next() * 2 - 1);
      if (i % 23 === 0) z = rng.next() < 0.5 ? 12 : -12;
      s.push({ t, z });
    }
    expect(replayTilt(s, cfg)).toEqual([]);
  });

  it('slow drift (head leaning back a bit) does not fire', () => {
    expect(replayTilt(record([[0, 0], [5, 6], [10, 0], [15, -6], [20, 0]], 0.5, 'drift'), cfg)).toEqual([]);
  });

  it('a phone lying flat never fires until it has been upright once', () => {
    expect(replayTilt(record([[0, 9.8], [5, 9.8]]), cfg)).toEqual([]);
    expect(replayTilt(record([[0, -9.8], [2, -9.8], [2.3, 0], [3, 0], [3.1, -9.8], [4, -9.8]]), cfg).map((x) => x.sign)).toEqual([-1]);
  });

  it('holding it down does not fire again; it must come back upright first', () => {
    const s = record([[0, 0], [1, 0], [1.1, 9.5], [6, 9.5]]);
    expect(replayTilt(s, cfg)).toHaveLength(1);
  });

  it('ignores everything during the cooldown after a tilt', () => {
    // Back upright and down again within 700 ms: the second one is ignored.
    const s = record([[0, 0], [1, 0], [1.05, 9.5], [1.25, 9.5], [1.3, 0], [1.4, 0], [1.45, 9.5], [1.7, 9.5], [1.75, 0], [2.5, 0]], 0.2);
    expect(replayTilt(s, cfg)).toHaveLength(1);
  });

  it('a short flick under 120 ms does not fire', () => {
    expect(replayTilt(record([[0, 0], [1, 0], [1.02, 11], [1.06, 11], [1.08, 0], [2, 0]], 0.2), cfg)).toEqual([]);
  });

  it('reports its phase for the test page', () => {
    let s = newTiltState();
    expect(tiltPhase(s, 0, cfg)).toBe('waiting-upright');
    s = feedTilt(s, { t: 0, z: 0 }, cfg).state;
    expect(tiltPhase(s, 0, cfg)).toBe('ready');
  });

  it('turns the word for a sideways phone with rotation lock', () => {
    expect(contentRotation(9.5, 0.5, true, -1)).toBe(0); // the page already rotated
    expect(contentRotation(9.5, 0.5, false, null)).toBe(0); // not calibrated: leave it
    expect(contentRotation(0.5, 9.5, false, -1)).toBe(0); // upright
    expect(contentRotation(9.5, 0.5, false, -1)).toBe(90);
    expect(contentRotation(9.5, 0.5, false, 1)).toBe(-90);
  });
});
