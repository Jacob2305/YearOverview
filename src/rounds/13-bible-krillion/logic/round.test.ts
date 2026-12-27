import { describe, expect, it } from 'vitest';
import { content } from '../content';
import {
  addTry, alreadyTried, everyoneDone, finalResult, firstPassDone, newerRecord, nextPrompt, playerPoints, playerStatus,
  rulesFor, teamPoints, teamRows, teamScore, triedKeys, type Attempt, type PlayerRecord,
} from './round';

const rules = rulesFor(content, ['q0', 'q1', 'q2']); // 3 questions, pass 200, top 100, 3 tries
const at = (key: string, p: number, k: Attempt['k'] = p === 100 ? 'krillion' : p ? 'rare' : 'miss'): Attempt => ({ key, t: key, k, p });
const SKIP: Attempt = { key: '', t: '', k: 'miss', p: 0 };

/** Plays a list of [question index, attempt] in order. */
function play(...tries: [number, Attempt][]): PlayerRecord | null {
  let rec: PlayerRecord | null = null;
  for (const [i, a] of tries) rec = addTry(rec, 'Amy', rules, i, a) ?? rec;
  return rec;
}

describe('rules', () => {
  it('come from content.ts', () => {
    expect(rules).toEqual({ promptIds: ['q0', 'q1', 'q2'], passPoints: 200, topPoints: 100, maxTries: 3 });
  });
});

describe('tries', () => {
  it('keeps the best points per question and the keys tried', () => {
    const r = play([0, at('Lion', 10, 'plankton')], [1, at('Bear', 60)], [2, SKIP], [0, at('Hyrax', 100)], [1, at('~pizza', 0)])!;
    expect(r.a!.q0).toEqual({ t: 'Hyrax', k: 'krillion', p: 100, n: 2, g: ['Lion', 'Hyrax'] });
    expect(r.a!.q1).toEqual({ t: 'Bear', k: 'rare', p: 60, n: 2, g: ['Bear', '~pizza'] });
    expect(r.a!.q2).toEqual({ t: '', k: 'miss', p: 0, n: 1 }); // a skip uses a try, saves no key
    expect(playerPoints(r)).toBe(160);
    expect(r.l).toBe(1);
  });

  it('refuses repeats, a question at top points, and a 4th try', () => {
    const r = play([0, at('Lion', 10)], [1, at('Hyrax', 100)])!;
    expect(alreadyTried(r, 'q0', 'Lion')).toBe(true);
    expect(addTry(r, 'Amy', rules, 0, at('Lion', 10))).toBeUndefined();
    expect(addTry(r, 'Amy', rules, 1, at('Bear', 60))).toBeUndefined();
    const full = play([0, at('a', 0)], [0, at('b', 0)], [0, at('c', 0)])!;
    expect(full.a!.q0.n).toBe(3);
    expect(addTry(full, 'Amy', rules, 0, at('d', 60))).toBeUndefined();
    expect(addTry(full, 'Amy', rules, 9, at('d', 60))).toBeUndefined(); // no such question
  });

  it('reads tried keys that Firebase handed back as an object', () => {
    expect(triedKeys({ t: 'x', k: 'rare', p: 60, n: 2, g: { 0: 'Lion', 1: 'Bear' } as unknown as string[] })).toEqual(['Lion', 'Bear']);
    expect(triedKeys(undefined)).toEqual([]);
  });

  it('newerRecord prefers the copy with more tries', () => {
    const a = play([0, at('Lion', 10)]);
    const b = play([0, at('Lion', 10)], [1, at('Bear', 60)]);
    expect(newerRecord(a, b)).toBe(b);
    expect(newerRecord(b, a)).toBe(b);
    expect(newerRecord(null, a)).toBe(a);
    expect(newerRecord(a, null)).toBe(a);
  });
});

describe('the path through the questions', () => {
  it('first every question in order, then retries after the last one tried, wrapping', () => {
    expect(nextPrompt(null, rules)).toBe(0);
    let r = play([0, at('a', 10)]);
    expect(nextPrompt(r, rules)).toBe(1);
    r = play([0, at('a', 10)], [1, at('b', 100)], [2, at('c', 30)]);
    expect(firstPassDone(r, rules)).toBe(true);
    expect(playerPoints(r)).toBe(140);
    // Last tried = 2, q1 is at top points: wrap round to q0.
    expect(nextPrompt(r, rules)).toBe(0);
    r = addTry(r, 'Amy', rules, 0, at('d', 30))!;
    expect(nextPrompt(r, rules)).toBe(2);
    expect(playerStatus(r, rules)).toBe('playing');
  });

  it('passes at 200 (after the first pass), stops retrying', () => {
    const r = play([0, at('a', 100)], [1, at('b', 100)]);
    expect(playerPoints(r)).toBe(200);
    expect(nextPrompt(r, rules)).toBe(2); // still plays every question once
    const done = addTry(r, 'Amy', rules, 2, at('c', 10));
    expect(nextPrompt(done, rules)).toBeNull();
    expect(playerStatus(done, rules)).toBe('passed');
  });

  it('is out when every question is at top points or out of tries, under 200', () => {
    const r = play(
      [0, at('a', 10)], [1, at('b', 10)], [2, at('c', 10)],
      [0, at('d', 0)], [1, at('e', 0)], [2, at('f', 0)],
      [0, SKIP], [1, SKIP], [2, SKIP],
    );
    expect(playerPoints(r)).toBe(30);
    expect(nextPrompt(r, rules)).toBeNull();
    expect(playerStatus(r, rules)).toBe('out');
  });
});

describe('the team', () => {
  const amyPassed = play([0, at('a', 100)], [1, at('b', 100)], [2, at('c', 30)]);
  const benPlaying = play([0, at('a', 60)]);

  it('rows from shared values (extra keys ignored, left players kept)', () => {
    const shared: Record<string, unknown> = { 'p-amy': amyPassed, 'p-ben': benPlaying, 'p-gone': { n: 'Cal', a: { q0: { t: 'x', k: 'rare', p: 60, n: 1 } } }, other: 5 };
    const rows = teamRows(shared, [
      { id: 'amy', name: 'Amy', connected: true },
      { id: 'ben', name: 'Ben', connected: true },
      { id: 'dee', name: 'Dee', connected: false },
    ], rules);
    expect(rows.map((r) => [r.name, r.points, r.status, r.answered])).toEqual([
      ['Amy', 230, 'passed', 3], ['Ben', 60, 'playing', 1], ['Cal', 60, 'playing', 1], ['Dee', 0, 'playing', 0],
    ]);
    expect(teamPoints(rows)).toBe(350);
    expect(everyoneDone(rows)).toBe(false); // Ben is online and still going
  });

  it('everyone done ignores offline players', () => {
    const rows = teamRows({ 'p-amy': amyPassed, 'p-ben': benPlaying }, [
      { id: 'amy', name: 'Amy', connected: true },
      { id: 'ben', name: 'Ben', connected: false },
    ], rules);
    expect(everyoneDone(rows)).toBe(true);
    expect(everyoneDone(teamRows({}, [], rules))).toBe(false);
  });

  it('score = average share of the pass mark (capped per player); stats and awards have no answers', () => {
    const rows = teamRows({ 'p-amy': amyPassed, 'p-ben': benPlaying }, [
      { id: 'amy', name: 'Amy', connected: true },
      { id: 'ben', name: 'Ben', connected: true },
      { id: 'cy', name: 'Cy', connected: false }, // offline, never answered: not counted
    ], rules);
    // Amy 230 -> 1 (capped), Ben 60 -> 0.3: average 0.65
    expect(teamScore(rows, 200)).toBe(65);
    const r = finalResult(200, rows);
    expect(r).toEqual({
      score: 65,
      detail: '1/2 passed · team 290 pts',
      stats: { teamPoints: 290, avgPoints: 145, players: 2, passed: 1 },
      awards: ['✅ Amy: 230 pts (passed)', '⏳ Ben: 60 pts'],
    });
  });

  it('handles nobody answering and keeps awards to 6 lines of 60 characters', () => {
    expect(finalResult(200, teamRows({}, [{ id: 'a', name: 'A', connected: true }], rules))).toMatchObject({ score: 0, detail: '0/1 passed · team 0 pts', awards: ['⏳ A: 0 pts'] });
    const shared = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`p-${i}`, { n: `Player${i}`.repeat(i === 0 ? 10 : 1), a: { q0: { t: 'x', k: 'rare', p: 60, n: 1 } } }]));
    const r = finalResult(200, teamRows(shared, [], rules));
    expect(r.awards!.length).toBe(6);
    expect(r.awards!.every((a) => a.length <= 60)).toBe(true);
  });
});
