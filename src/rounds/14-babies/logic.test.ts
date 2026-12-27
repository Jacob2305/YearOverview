import { describe, expect, it } from 'vitest';
import { content } from './content';
import { clearKey, editDistance, isMatch, judge, normalize, progressNote, resultFor, scoreFor, solvedKey, teamStatus } from './logic';
import { createFakeNet } from '../../ui/fakeNet';

const [cedar, elliot] = content.babies;
const team = [
  { id: 'a', name: 'Amy', connected: true },
  { id: 'b', name: 'Ben', connected: true },
  { id: 'c', name: 'Cy', connected: false },
];

describe('answer matching', () => {
  it('normalizes case, spaces and punctuation', () => {
    expect(normalize('  Elliott! ')).toBe('elliott');
    expect(normalize('')).toBe('');
  });
  it('counts edits', () => {
    expect(editDistance('cedar', 'cedar')).toBe(0);
    expect(editDistance('ceder', 'cedar')).toBe(1);
    expect(editDistance('cedars', 'cedar')).toBe(1);
    expect(editDistance('elijah', 'eliot')).toBeGreaterThan(1);
  });
  it('accepts the configured spellings and one typo', () => {
    for (const g of ['Cedar', 'cedar', ' CEDAR ', 'Ceder', 'Cedr']) expect(isMatch(g, cedar, content.typoMinLength), g).toBe(true);
    for (const g of ['Elliot', 'Elliott', 'eliot', 'Eliott', 'Elliot.']) expect(isMatch(g, elliot, content.typoMinLength), g).toBe(true);
  });
  it('rejects other names', () => {
    for (const g of ['', 'Cedric', 'Oliver', 'Eli', 'Elijah', 'Baby']) {
      expect(isMatch(g, cedar, content.typoMinLength), g).toBe(false);
      expect(isMatch(g, elliot, content.typoMinLength), g).toBe(false);
    }
  });
  it('no typo allowed on short spellings', () => {
    expect(isMatch('Ab', { ...cedar, accept: ['Al'] }, 4)).toBe(false);
    expect(isMatch('Al', { ...cedar, accept: ['Al'] }, 4)).toBe(true);
  });
  it('judges a box: right, wrong, empty, or the other baby', () => {
    expect(judge('Cedar', 'cedar', content)).toBe('right');
    expect(judge('Elliot', 'cedar', content)).toBe('otherBox');
    expect(judge('Cedar', 'elliot', content)).toBe('otherBox');
    expect(judge('Bob', 'elliot', content)).toBe('wrong');
    expect(judge('  ', 'elliot', content)).toBe('empty');
  });
});

describe('team status and score', () => {
  it('starts empty', () => {
    const s = teamStatus({}, team, content.babies);
    expect(s.solvedCount).toBe(0);
    expect(s.allSolved).toBe(false);
    expect(s.allCleared).toBe(false);
    expect(progressNote(s, 2, content)).toBe('0/2 babies');
    expect(resultFor(s, content).score).toBe(0);
  });
  it('one baby = 50, partial score on time up', () => {
    const s = teamStatus({ [solvedKey('cedar')]: { by: 'Amy' } }, team, content.babies);
    expect(s.solved.cedar.by).toBe('Amy');
    expect(progressNote(s, 2, content)).toBe('1/2 babies');
    expect(resultFor(s, content)).toMatchObject({ score: 50, stats: { named: 1 } });
  });
  it('both named: clearing counts only online players; done when all online cleared', () => {
    const both = { [solvedKey('cedar')]: { by: 'Amy' }, [solvedKey('elliot')]: { by: 'Ben' } };
    let s = teamStatus({ ...both, [clearKey('a')]: true, [clearKey('c')]: true }, team, content.babies);
    expect(s.allSolved).toBe(true);
    expect(s.clearedIds).toEqual(['a']);
    expect(s.allCleared).toBe(false);
    expect(progressNote(s, 2, content)).toBe('Clearing 1/2');
    s = teamStatus({ ...both, [clearKey('a')]: true, [clearKey('b')]: true }, team, content.babies);
    expect(s.allCleared).toBe(true);
    expect(resultFor(s, content).score).toBe(100);
  });
  it('nobody online is never "all cleared"', () => {
    expect(teamStatus({}, [{ id: 'a', name: 'A', connected: false }], content.babies).allCleared).toBe(false);
  });
  it('score is capped at 100', () => {
    expect(scoreFor(3, 50)).toBe(100);
    expect(scoreFor(1, 50)).toBe(50);
  });
});

describe('shared answers over the (fake) network', () => {
  it('first phone to name a baby wins; a teammate sees it', async () => {
    const fake = createFakeNet({ teams: [{ id: 't', name: 'T', color: '#f00', symbol: '1', members: team.slice(0, 2) }] });
    const a = fake.netFor('a'), b = fake.netFor('b');
    let seen: Record<string, unknown> = {};
    b.onShared('t', (s) => { seen = s; });
    expect(await a.setOnce(solvedKey('cedar'), { by: 'Amy' })).toBe(true);
    expect(await b.setOnce(solvedKey('cedar'), { by: 'Ben' })).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(teamStatus(seen, b.teammates, content.babies).solved.cedar.by).toBe('Amy');
  });
});
