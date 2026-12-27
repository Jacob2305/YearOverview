import { describe, expect, it } from 'vitest';
import { content as c } from '../content';
import { createFakeNet } from '../../../ui/fakeNet';
import { isReady, OPEN_KEY, openAt, proposeOpen, readyCount, readyKey, splitTime } from './opening';
import { watchOpening } from '../opening';
import { practiceTap, practiceTool, practiceView, startPractice, type PracticeState } from './practice';
import { TOOLS, type Tool } from './types';

const team = [
  { id: 'A', name: 'Ava', connected: true },
  { id: 'B', name: 'Ben', connected: true },
  { id: 'C', name: 'Cal', connected: false },
];

describe('opening the garden', () => {
  it('the untimed 20 min cap: full 3 min garden, practice until just before it fits', () => {
    const { practiceMs, gardenMs } = splitTime(c, 20 * 60_000);
    expect(gardenMs).toBe(c.gardenMs);
    expect(practiceMs).toBe(20 * 60_000 - c.gardenMs - c.spareMs);
  });

  it('a very short round squeezes the garden but still leaves practice time', () => {
    const { practiceMs, gardenMs } = splitTime(c, 30_000);
    expect(gardenMs).toBeLessThan(30_000);
    expect(practiceMs + gardenMs).toBeLessThanOrEqual(30_000);
  });

  it('ready keys are safe shared keys', () => {
    expect(readyKey('a.b$c/d')).toBe('ready-a_b_c_d');
    expect(isReady({ [readyKey('x:y')]: true }, 'x:y')).toBe(true);
  });

  it('counts only connected teammates', () => {
    expect(readyCount(team, { [readyKey('A')]: true })).toEqual({ ready: 1, total: 2 });
    expect(readyCount(team, { [readyKey('A')]: true, [readyKey('C')]: true })).toEqual({ ready: 1, total: 2 });
  });

  it('proposes an opening only when every online teammate is ready, and only once', () => {
    const both = { [readyKey('A')]: true, [readyKey('B')]: true };
    expect(proposeOpen(team, { [readyKey('A')]: true }, 5000, 100_000, 3000)).toBeNull();
    expect(proposeOpen(team, both, 5000, 100_000, 3000)).toBe(8000);
    expect(proposeOpen(team, { ...both, [OPEN_KEY]: 8000 }, 6000, 100_000, 3000)).toBeNull();
    // Too late: the garden opens by itself sooner anyway.
    expect(proposeOpen(team, both, 99_000, 100_000, 3000)).toBeNull();
  });

  it('opens at the shared time, never later than the end of the practice', () => {
    expect(openAt({}, 50_000)).toBe(50_000);
    expect(openAt({ [OPEN_KEY]: 12_000 }, 50_000)).toBe(12_000);
    expect(openAt({ [OPEN_KEY]: 90_000 }, 50_000)).toBe(50_000);
  });

  it('two phones: the garden opens once both are ready, with the countdown', async () => {
    const fake = createFakeNet({ teams: [{ id: 't', name: 'T', color: '#000', symbol: '●', members: team.slice(0, 2) }] });
    let now = 10_000;
    fake.setClock(() => now);
    const a = watchOpening(fake.netFor('A'), 100_000, 3000);
    const b = watchOpening(fake.netFor('B'), 100_000, 3000);
    const stops = [a.start(), b.start()];
    const flush = () => new Promise((r) => setTimeout(r, 10));
    a.markReady();
    await flush();
    expect(a.openAt()).toBe(100_000);
    expect(readyCount(team, b.shared())).toEqual({ ready: 1, total: 2 });
    now = 20_000;
    b.markReady();
    await flush();
    expect(a.openAt()).toBe(23_000);
    expect(b.openAt()).toBe(23_000);
    expect(a.gardenClock()).toBe(-3000);
    now = 30_000;
    expect(b.gardenClock()).toBe(7000);
    stops.forEach((s) => s());
  });
});

describe('the one-tree practice', () => {
  const later = (s: PracticeState) => s.at + c.practiceGrowMs + 1;

  /** Do the right thing for each step until the tree is done. */
  function walk(wrongFirst = false) {
    let s = startPractice();
    let now = 0;
    const seen: string[] = [];
    for (let guard = 0; guard < 100 && s.step !== 'done'; guard++) {
      now = s.step === 'plant' ? now : later(s);
      const want = practiceTool(s) ?? 'water';
      if (wrongFirst && practiceTool(s)) {
        const bad = TOOLS.find((t) => t !== want) as Tool;
        const r = practiceTap(c, s, bad, now);
        expect(r.code).toBe('wrong');
        expect(r.state).toBe(s); // nothing happens, no harm
      }
      const v = practiceView(c, s, now);
      seen.push(`${s.step}:${v.status}:${v.req?.kind ?? (v.weed ? 'weed' : '-')}`);
      s = practiceTap(c, s, want, now).state;
    }
    return { s, seen };
  }

  it('walks the whole life: plant, water, fly, swarm, weeds, 10 fruits, done', () => {
    const { s, seen } = walk();
    expect(s.step).toBe('done');
    expect(seen.slice(0, 5)).toEqual([
      'plant:empty:-', 'water:growing:water', 'fly:growing:fly', 'swarm:growing:swarm', 'weed:growing:weed',
    ]);
    expect(seen.filter((x) => x.startsWith('fruit:fruiting')).length).toBe(c.fruitPerTree);
    expect(practiceView(c, s, s.at + 1).status).toBe('finished');
  });

  it('wrong tools never move it on or hurt it', () => {
    expect(walk(true).s.step).toBe('done');
  });

  it('grows between steps: no ask (and no taps) while growing, stages go up', () => {
    let s = practiceTap(c, startPractice(), 'seed', 0).state;
    expect(practiceView(c, s, 10).req).toBeNull();
    expect(practiceTap(c, s, 'water', 10).code).toBe('wait');
    s = practiceTap(c, s, 'water', later(s)).state; // -> fly
    s = practiceTap(c, s, 'swat', later(s)).state; // -> swarm
    const before = practiceView(c, s, s.at).growth;
    const after = practiceView(c, s, later(s)).growth;
    expect(after).toBeGreaterThan(before);
    expect(practiceView(c, s, later(s)).stage).toBeGreaterThanOrEqual(2);
  });

  it('the tree never dies: an ask waits forever', () => {
    const s = practiceTap(c, startPractice(), 'seed', 0).state;
    const v = practiceView(c, s, 10 * 60_000);
    expect(v.status).toBe('growing');
    expect(v.req?.kind).toBe('water');
    expect(v.req!.deadline - 10 * 60_000).toBeGreaterThan(c.warnMs);
  });
});
