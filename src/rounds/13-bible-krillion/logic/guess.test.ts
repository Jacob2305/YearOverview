import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { bankFor } from './bank';
import { fillGuess, judgeGuess } from './guess';
import {
  addTry, NO_ANSWER, nextPrompt, playerPoints, questionKey, questionLeftMs, rulesFor, type PlayerRecord,
} from './round';

const animal = bankFor(content.prompts.find((p) => p.id === 'animal')!);
const rules = rulesFor(content, ['animal', 'q1']);
const judge = (typed: string, rec: PlayerRecord | null = null, confirmed?: number) => judgeGuess(animal, content.points, rec, typed, confirmed);

describe('guesses', () => {
  it('a listed answer locks in with its tier and points', () => {
    expect(judge('lion')).toEqual({ kind: 'lock', shown: 'lion', attempt: { key: 'Lion', t: 'Lion', k: 'plankton', p: 10 } });
    expect(judge('rock badger')).toMatchObject({ kind: 'lock', attempt: { t: 'Rock Badger', k: 'deepCut', p: 85 } });
  });

  it('a guess not on the list is invalid (no try), empty is empty', () => {
    expect(judge('  Pizza ')).toEqual({ kind: 'invalid', guess: 'Pizza' });
    expect(judge('   ')).toEqual({ kind: 'empty' });
    expect(fillGuess(content.text.invalidGuess, 'Pizza')).toContain('"Pizza"');
  });

  it('a close spelling asks "did you mean", and saying yes locks it in', () => {
    const v = judge('camal');
    expect(v.kind).toBe('didYouMean');
    if (v.kind !== 'didYouMean') return;
    expect(judge('camal', null, v.answerIndex)).toMatchObject({ kind: 'lock', shown: 'Camel', attempt: { key: 'Camel' } });
  });

  it('an answer already given on this question is "used" (no try), also through did-you-mean', () => {
    const lion = judge('lion');
    if (lion.kind !== 'lock') throw new Error('expected lock');
    const rec = addTry(null, 'Amy', rules, 0, lion.attempt)!;
    expect(judge('Lions', rec)).toEqual({ kind: 'used', guess: 'Lions' });
    const idx = animal.answers.findIndex((a) => a.name === 'Lion');
    expect(judge('lino', rec, idx)).toEqual({ kind: 'used', guess: 'Lion' });
    expect(judge('bear', rec).kind).toBe('lock'); // a new answer is fine
  });

  it('invalid and used guesses never change the record (only a lock or time up saves a try)', () => {
    const rec = addTry(null, 'Amy', rules, 0, { key: 'Lion', t: 'Lion', k: 'plankton', p: 10 })!;
    expect(rec.a!.animal.n).toBe(1);
    // The Game only calls addTry for 'lock', skip and time up; nothing else touches the record.
    expect(judge('pizza', rec).kind).toBe('invalid');
    expect(rec.a!.animal.n).toBe(1);
  });
});

describe('the question clock', () => {
  const Q = content.questionMs;

  it('is 30 s in content.ts', () => {
    expect(Q).toBe(30_000);
  });

  it('counts down from the saved start (reload-safe), only for the same question and try', () => {
    const key = questionKey(null, rules, 0);
    expect(key).toBe('animal:0');
    const start = { key, at: 50_000 };
    expect(questionLeftMs(start, key, 50_000, Q)).toBe(30_000);
    expect(questionLeftMs(start, key, 62_500, Q)).toBe(17_500); // a reload 12.5 s later keeps counting
    expect(questionLeftMs(start, key, 90_000, Q)).toBe(0);
    expect(questionLeftMs(start, 'animal:1', 90_000, Q)).toBe(30_000); // a retry gets a fresh clock
    expect(questionLeftMs(null, key, 90_000, Q)).toBe(30_000);
    expect(questionLeftMs(start, key, 40_000, Q)).toBe(30_000); // never more than 30 s
  });

  it('a retry has a new key', () => {
    const rec = addTry(null, 'Amy', rules, 0, NO_ANSWER)!;
    expect(questionKey(rec, rules, 0)).toBe('animal:1');
  });

  it('time up = 0 points and uses a try', () => {
    const rec = addTry(null, 'Amy', rules, 0, NO_ANSWER)!;
    expect(rec.a!.animal).toEqual({ t: '', k: 'miss', p: 0, n: 1 });
    expect(playerPoints(rec)).toBe(0);
    expect(nextPrompt(rec, rules)).toBe(1); // goes on to the next question
    // Three time-ups use every try on that question.
    const out = addTry(addTry(rec, 'Amy', rules, 0, NO_ANSWER)!, 'Amy', rules, 0, NO_ANSWER)!;
    expect(out.a!.animal.n).toBe(3);
    expect(addTry(out, 'Amy', rules, 0, NO_ANSWER)).toBeUndefined();
  });
});
