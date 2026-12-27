import { describe, expect, it } from 'vitest';
import { content } from '../content';
import {
  everyoneDone, finalResult, isDone, newerRecord, playerPoints, recordKey, stageOf, teamRows, teamScore,
  withAnswer, withFrame, withHint, type PlayerRecord,
} from './progress';

const rules = content;

describe('player progress', () => {
  it('goes question -> bowling -> done', () => {
    let r: PlayerRecord | null = null;
    expect(stageOf(r, rules)).toBe('question');
    expect(withFrame(r, 'Amy', rules, { kind: 'strike', pins: 10 })).toBeUndefined(); // must answer first
    r = withAnswer(r, 'Amy', false)!;
    expect(stageOf(r, rules)).toBe('bowling');
    r = withFrame(r, 'Amy', rules, { kind: 'open', pins: 6 })!;
    expect(stageOf(r, rules)).toBe('bowling');
    r = withFrame(r, 'Amy', rules, { kind: 'spare', pins: 10 })!;
    expect(isDone(r, rules)).toBe(true);
    expect(withFrame(r, 'Amy', rules, { kind: 'strike', pins: 10 })).toBeUndefined(); // no more frames
    expect(r.k).toBe('spare');
  });

  it('is done after maxFrames open frames and keeps the best', () => {
    let r = withAnswer(null, 'Ben', false)!;
    const pins = [4, 8, 6, 9].slice(0, rules.maxFrames);
    for (const p of pins) r = withFrame(r, 'Ben', rules, { kind: 'open', pins: p })!;
    expect(isDone(r, rules)).toBe(true);
    expect(r.p).toBe(Math.max(...pins));
  });

  it('only counts the hint before answering, and never twice', () => {
    const h = withHint(null, 'Cy')!;
    expect(h.h).toBe(true);
    expect(withHint(h, 'Cy')).toBeUndefined();
    const solved = withAnswer(null, 'Cy', false)!;
    expect(withHint(solved, 'Cy')).toBeUndefined();
  });

  it('picks the newer copy by version', () => {
    const a = withAnswer(null, 'Dee', false)!;
    const b = withFrame(a, 'Dee', rules, { kind: 'open', pins: 3 })!;
    expect(newerRecord(a, b)).toBe(b);
    expect(newerRecord(b, a)).toBe(b);
    expect(newerRecord(null, a)).toBe(a);
  });
});

describe('scoring', () => {
  const p = rules.points;
  it('scores the question and the best frame', () => {
    const solved = withAnswer(null, 'A', false)!;
    expect(playerPoints(solved, rules)).toBe(p.answer);
    expect(playerPoints(withAnswer(withHint(null, 'A')!, 'A', false), rules)).toBe(p.answerWithHint);
    expect(playerPoints(withAnswer(null, 'A', true), rules)).toBe(p.answerGivenUp);
    expect(playerPoints(withFrame(solved, 'A', rules, { kind: 'strike', pins: 10 }), rules)).toBe(p.answer + p.strike);
    expect(playerPoints(withFrame(solved, 'A', rules, { kind: 'spare', pins: 10 }), rules)).toBe(p.answer + p.spare);
    expect(playerPoints(withFrame(solved, 'A', rules, { kind: 'open', pins: 7 }), rules)).toBe(p.answer + 7 * p.openPerPin);
    expect(playerPoints(null, rules)).toBe(0);
  });

  it('a perfect player scores 100 and an open frame never beats a spare', () => {
    expect(p.answer + p.strike).toBe(100);
    expect(9 * p.openPerPin).toBeLessThan(p.spare);
  });

  it('team score = average, done when every online player is done', () => {
    const amy = withFrame(withAnswer(null, 'Amy', false)!, 'Amy', rules, { kind: 'strike', pins: 10 })!;
    const ben = withAnswer(null, 'Ben', false)!;
    const mates = [
      { id: 'a', name: 'Amy', connected: true },
      { id: 'b', name: 'Ben', connected: true },
      { id: 'c', name: 'Cy', connected: false }, // offline, never played: not counted
    ];
    let rows = teamRows({ [recordKey('a')]: amy, [recordKey('b')]: ben }, mates, rules);
    expect(teamScore(rows)).toBe(Math.round((100 + p.answer) / 2));
    expect(everyoneDone(rows)).toBe(false);
    const ben2 = withFrame(ben, 'Ben', rules, { kind: 'spare', pins: 10 })!;
    rows = teamRows({ [recordKey('a')]: amy, [recordKey('b')]: ben2 }, mates, rules);
    expect(everyoneDone(rows)).toBe(true);
    const res = finalResult(rows, content);
    expect(res.score).toBe(Math.round((100 + p.answer + p.spare) / 2));
    expect(res.stats).toMatchObject({ strikes: 1, spares: 1, players: 2, done: 2 });
    expect(res.awards?.[0]).toContain('Amy');
    expect(res.detail).toContain('2/2 done');
  });
});
