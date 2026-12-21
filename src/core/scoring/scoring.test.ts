import { describe, expect, it } from 'vitest';
import { clampScore, funTitles, rankTeams, teamTotals } from './scoring';

describe('teamTotals', () => {
  const scores = {
    r1: { t1: { score: 80 }, t2: { score: 50 } },
    r2: { t1: { score: 20 } }, // t2 did not submit
    r3: { t1: { score: 999 }, t2: { score: -5 } }, // bad values get clamped
  };

  it('sums round scores, missing submissions count as 0, values clamped to 0-100', () => {
    expect(teamTotals(['t1', 't2', 't3'], scores)).toEqual({ t1: 200, t2: 50, t3: 0 });
  });

  it('adds manual adjustments (which may be negative)', () => {
    expect(teamTotals(['t1', 't2'], scores, { t2: 15, t1: -10 })).toEqual({ t1: 190, t2: 65 });
  });

  it('only counts listed rounds (disabled rounds are ignored)', () => {
    expect(teamTotals(['t1'], scores, {}, ['r1'])).toEqual({ t1: 80 });
  });
});

describe('clampScore', () => {
  it('rounds and clamps', () => {
    expect(clampScore(55.6)).toBe(56);
    expect(clampScore(NaN)).toBe(0);
    expect(clampScore(101)).toBe(100);
  });
});

describe('rankTeams and funTitles', () => {
  it('ranks with ties', () => {
    const r = rankTeams({ a: 100, b: 300, c: 100, d: 50 });
    expect(r.map((x) => [x.teamId, x.rank])).toEqual([['b', 1], ['a', 2], ['c', 2], ['d', 4]]);
  });

  it('gives every team a title, reusing the last when there are more teams than titles', () => {
    const r = rankTeams({ a: 3, b: 2, c: 1 });
    expect(funTitles(r, ['Gold', 'Silver'])).toEqual({ a: 'Gold', b: 'Silver', c: 'Silver' });
  });
});
