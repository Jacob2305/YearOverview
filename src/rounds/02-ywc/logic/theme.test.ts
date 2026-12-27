import { describe, expect, it } from 'vitest';
import { content } from '../content';
import { editDistance, isThemeAnswer, normalize } from './theme';

const ok = (g: string) => isThemeAnswer(g, content.theme.accepted, content.theme.maxTypos);

describe('theme answer', () => {
  it('normalizes case, punctuation and spaces', () => {
    expect(normalize('  Who do YOU say that I am?!  ')).toBe('who do you say that i am');
    expect(normalize('Who’s')).toBe('whos');
  });
  it('edit distance', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('', 'abc')).toBe(3);
  });
  it('accepts the tagline loosely', () => {
    expect(ok('Who do you say that I am?')).toBe(true);
    expect(ok('who do you say that i am')).toBe(true);
    expect(ok('Who do you say I am')).toBe(true);
    expect(ok('who do u say that i am')).toBe(true); // typos
    expect(ok('whodoyousaythatiam')).toBe(true);
    expect(ok('Who do you say that I am? (Matthew 16:15)')).toBe(true);
  });
  it('rejects other answers', () => {
    expect(ok('')).toBe(false);
    expect(ok('who am i')).toBe(false);
    expect(ok('who do you think you are')).toBe(false);
    expect(ok('jesus')).toBe(false);
  });
});
