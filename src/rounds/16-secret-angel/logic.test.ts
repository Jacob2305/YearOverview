import { describe, expect, it } from 'vitest';
import { content } from './content';
import { doneKey, editDistance, isFinished, judge, namedKey, normalize, progressNote, resultFor, scoreFor, teamStatus } from './logic';
import { createFakeNet } from '../../ui/fakeNet';

const team = [
  { id: 'a', name: 'Amy', connected: true },
  { id: 'b', name: 'Ben', connected: true },
  { id: 'c', name: 'Cy', connected: false },
];

describe('answer matching', () => {
  it('normalizes case, spaces and punctuation', () => {
    expect(normalize('  Unc. ')).toBe('unc');
    expect(normalize("Sam-uel!")).toBe('samuel');
    expect(editDistance('samual', 'samuel')).toBe(1);
  });
  it('accepts Samuel, Sam and Unc in any case, with punctuation', () => {
    for (const g of ['Samuel', 'samuel', ' SAMUEL ', 'Sam', 'sam!', 'Unc', 'unc', 'UNC :)', 'Unc.']) expect(judge(g, content), g).toBe('right');
  });
  it('allows one typo for Samuel only', () => {
    for (const g of ['Samual', 'Samuell', 'Smuel', 'Samiel']) expect(judge(g, content), g).toBe('right');
    for (const g of ['Uncle', 'Un', 'Unk', 'Sma', 'Sammy', 'Sa']) expect(judge(g, content), g).toBe('wrong');
  });
  it('rejects other names and empty input', () => {
    for (const g of ['Daniel', 'Santa', 'Pastor', 'Samsung']) expect(judge(g, content), g).toBe('wrong');
    expect(judge('', content)).toBe('empty');
    expect(judge('  ?! ', content)).toBe('empty');
  });
});

describe('team status, done and score', () => {
  it('starts empty: 0 points, not finished', () => {
    const s = teamStatus({}, team);
    expect(s.named).toBeNull();
    expect(isFinished(s)).toBe(false);
    expect(progressNote(s, content)).toBe('Thinking…');
    expect(resultFor(s, content)).toMatchObject({ score: 0, stats: { named: 0 } });
  });
  it('named = 100 (partial score on time up too), note "Named!"', () => {
    const s = teamStatus({ [namedKey]: { by: 'Amy' } }, team);
    expect(s.named?.by).toBe('Amy');
    expect(progressNote(s, content)).toBe('Named!');
    expect(isFinished(s)).toBe(false);
    expect(resultFor(s, content)).toMatchObject({ score: 100, stats: { named: 1 } });
  });
  it('finishing counts only online players; finished when every online teammate tapped', () => {
    let s = teamStatus({ [namedKey]: { by: 'Amy' }, [doneKey('a')]: true, [doneKey('c')]: true }, team);
    expect(s.doneIds).toEqual(['a']);
    expect(progressNote(s, content)).toBe('Finishing 1/2');
    expect(isFinished(s)).toBe(false);
    s = teamStatus({ [namedKey]: { by: 'Amy' }, [doneKey('a')]: true, [doneKey('b')]: true }, team);
    expect(isFinished(s)).toBe(true);
  });
  it('tapping done without the name never finishes', () => {
    expect(isFinished(teamStatus({ [doneKey('a')]: true, [doneKey('b')]: true }, team))).toBe(false);
  });
  it('nobody online is never "all done"', () => {
    expect(teamStatus({}, [{ id: 'a', name: 'A', connected: false }]).allDone).toBe(false);
  });
  it('score follows the configured points, clamped 0-100', () => {
    const named = teamStatus({ [namedKey]: { by: 'Amy' } }, team);
    expect(scoreFor(named, 80)).toBe(80);
    expect(scoreFor(named, 150)).toBe(100);
    expect(scoreFor(teamStatus({}, team), 100)).toBe(0);
  });
});

describe('shared answer over the (fake) network', () => {
  it('first phone to name the host wins; a teammate sees it', async () => {
    const fake = createFakeNet({ teams: [{ id: 't', name: 'T', color: '#f00', symbol: '1', members: team.slice(0, 2) }] });
    const a = fake.netFor('a'), b = fake.netFor('b');
    let seen: Record<string, unknown> = {};
    b.onShared('t', (s) => { seen = s; });
    expect(await a.setOnce(namedKey, { by: 'Amy' })).toBe(true);
    expect(await b.setOnce(namedKey, { by: 'Ben' })).toBe(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(teamStatus(seen, b.teammates).named?.by).toBe('Amy');
  });
});
