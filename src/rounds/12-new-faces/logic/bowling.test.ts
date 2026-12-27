import { describe, expect, it } from 'vitest';
import { content } from '../content';
import {
  ALL_PINS, betterFrame, frameResult, knockedIds, pinSpot, simulateRoll, standingIds, startRoll, step,
  throwFromDrag, type FrameResult,
} from './bowling';
import { makeRng } from '../../../ui/rng';

const lane = content.lane;
const deg = (d: number) => (d * Math.PI) / 180;

/** One player-like frame: random drag angle within ±cone degrees, random power 30-100%. */
function playFrame(rand: () => number, coneDeg: number): FrameResult {
  const rolls: number[] = [];
  let standing = [...ALL_PINS];
  for (;;) {
    const th = throwFromDrag(lane, deg((rand() * 2 - 1) * coneDeg), 0.3 + rand() * 0.7);
    const r = simulateRoll(lane, standing, th);
    rolls.push(knockedIds(r).length);
    standing = standingIds(r);
    const f = frameResult(rolls, content.ballsPerFrame);
    if (f) return f;
  }
}

/** Share of players (random throws) who get a spare or strike within `frames` frames, and strike share. */
export function easiness(coneDeg: number, frames: number, players = 400, seed = 'easy') {
  const rng = makeRng(seed);
  const rand = () => rng.next();
  let cleared = 0, strikes = 0;
  for (let i = 0; i < players; i++) {
    let best: FrameResult | null = null;
    for (let f = 0; f < frames; f++) {
      best = betterFrame(best, playFrame(rand, coneDeg));
      if (best && best.kind !== 'open') break;
    }
    if (best?.kind !== 'open') cleared++;
    if (best?.kind === 'strike') strikes++;
  }
  return { cleared: cleared / players, strikes: strikes / players };
}

describe('bowling physics', () => {
  it('lays out the 10 pins in a triangle, head pin in front', () => {
    expect(pinSpot(lane, 1)).toEqual({ x: 0, y: lane.headY });
    expect(pinSpot(lane, 7).x).toBeLessThan(pinSpot(lane, 10).x);
    expect(pinSpot(lane, 7).y).toBeGreaterThan(pinSpot(lane, 1).y);
    expect(pinSpot(lane, 5).x).toBeCloseTo(0);
  });

  it('a straight roll down the middle knocks down most pins', () => {
    const r = simulateRoll(lane, ALL_PINS, { angle: 0, speed: 280 });
    expect(knockedIds(r).length).toBeGreaterThanOrEqual(7);
  });

  it('a gutter ball knocks down nothing', () => {
    const r = simulateRoll({ ...lane, curve: 0 }, ALL_PINS, { angle: 0.3, speed: 250 });
    expect(r.ball.gutter).toBe(true);
    expect(knockedIds(r)).toEqual([]);
  });

  it('is deterministic', () => {
    const a = simulateRoll(lane, ALL_PINS, { angle: 0.04, speed: 240 });
    const b = simulateRoll(lane, ALL_PINS, { angle: 0.04, speed: 240 });
    expect(knockedIds(a)).toEqual(knockedIds(b));
  });

  it('the second ball only sees the pins still standing', () => {
    const r = startRoll(lane, [7, 10], { angle: 0, speed: 250 });
    expect(r.pins.map((p) => p.id)).toEqual([7, 10]);
    for (let i = 0; i < 5; i++) step(lane, r);
    expect(r.done).toBe(false);
  });

  it('turns a drag into a throw within the limits', () => {
    expect(throwFromDrag(lane, deg(80), 2).angle).toBeCloseTo(lane.maxAngle);
    expect(throwFromDrag(lane, 0, 0).speed).toBe(lane.minSpeed);
    expect(throwFromDrag(lane, 0, 1).speed).toBe(lane.maxSpeed);
  });
});

describe('frames', () => {
  it('detects strikes, spares and open frames', () => {
    expect(frameResult([10])).toEqual({ kind: 'strike', pins: 10 });
    expect(frameResult([7])).toBeNull();
    expect(frameResult([7, 3])).toEqual({ kind: 'spare', pins: 10 });
    expect(frameResult([7, 2])).toEqual({ kind: 'open', pins: 9 });
    expect(frameResult([0, 0])).toEqual({ kind: 'open', pins: 0 });
    expect(frameResult([])).toBeNull();
  });

  it('keeps the best frame', () => {
    expect(betterFrame(null, { kind: 'open', pins: 3 })).toEqual({ kind: 'open', pins: 3 });
    expect(betterFrame({ kind: 'open', pins: 9 }, { kind: 'spare', pins: 10 })?.kind).toBe('spare');
    expect(betterFrame({ kind: 'strike', pins: 10 }, { kind: 'spare', pins: 10 })?.kind).toBe('strike');
    expect(betterFrame({ kind: 'open', pins: 8 }, { kind: 'open', pins: 5 })?.pins).toBe(8);
  });
});

describe('easy tuning', () => {
  it('most players aiming roughly straight get a spare or strike within 2 frames', () => {
    const two = easiness(25, 2);
    const one = easiness(25, 1);
    const three = easiness(25, 3);
    console.log(`[new-faces bowling] ±25° drag: 1 frame ${(one.cleared * 100).toFixed(0)}% (strikes ${(one.strikes * 100).toFixed(0)}%), ` +
      `2 frames ${(two.cleared * 100).toFixed(0)}%, 3 frames ${(three.cleared * 100).toFixed(0)}%`);
    const wide = easiness(45, 2);
    console.log(`[new-faces bowling] ±45° drag (sloppy): 2 frames ${(wide.cleared * 100).toFixed(0)}%`);
    expect(two.cleared).toBeGreaterThan(0.6);
    expect(one.cleared).toBeLessThan(0.97); // still a game, not automatic
  });
});
