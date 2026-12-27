import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { isRightAnswer, normalize, typos } from './answer';

const ok = (g: string) => isRightAnswer(g, content.answers, content.maxTypos);

describe('answer matching', () => {
  it('normalizes case, spaces and punctuation', () => {
    expect(normalize('  DANIEL!! ')).toBe('daniel');
    expect(normalize('Daniel  W.')).toBe('daniel w');
  });

  it('counts typos, swaps count as one', () => {
    expect(typos('daniel', 'daniel')).toBe(0);
    expect(typos('daneil', 'daniel')).toBe(1);
    expect(typos('danial', 'daniel')).toBe(1);
    expect(typos('danie', 'daniel')).toBe(1);
  });

  it('accepts the answer, typos and "Daniel W"', () => {
    for (const g of ['Daniel', 'daniel', ' DANIEL ', 'Daniel W', 'daniel w.', 'Danial', 'Daneil', 'Danniel', 'daniel!']) {
      expect(ok(g), g).toBe(true);
    }
  });

  it('rejects other names and empty guesses', () => {
    for (const g of ['', '   ', 'Dan', 'Isaac', 'Denial', 'Danielle', 'Nathaniel', 'Tim']) {
      expect(ok(g), g).toBe(false);
    }
  });
});
